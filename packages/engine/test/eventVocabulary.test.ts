/**
 * ADR-007 — the four interim mappings, retired.
 *
 * The ADR's deciding argument was Charter pillar 3: the engine was emitting a
 * stream that under-described what it simulated. A step-up reported as HOLD, a
 * scramble-drill receiver reported as DEVELOPING, a movement check labelled
 * `hold_decision`, and a rusher's time of arrival stated nowhere at all — every
 * one true, every one silent about the mechanic that actually fired.
 *
 * These tests assert the branch taken is now IN the stream, and (for RUSH_THREAT)
 * that the number in the stream is the ADJUSTED one, so no consumer has to
 * recompute engine logic to see it.
 */
import { describe, expect, it, vi } from "vitest";

/**
 * ADR-089 step 7, 2.15 (the feel-checks stage): a test device, off in every test but the second half's forced words. On,
 * the hemmed-in pick's ranking answers THROWAWAY for every option and the in-pocket rule's next reading, the pick's own
 * (`sim/passPlay.ts`, the THROWAWAY branch of the pick's response), answers "no route at its break", so a wrong throwaway
 * is drawn and the grounding call's words with it. Off, both are the engine's own.
 */
const D = vi.hoisted(() => ({ on: false, armed: false }));
vi.mock("../src/sim/hemmed.js", async (importOriginal) => {
  const real = await importOriginal<typeof import("../src/sim/hemmed.js")>();
  return {
    ...real,
    hemmedRanking: (...a: Parameters<typeof real.hemmedRanking>) => {
      const ranked = real.hemmedRanking(...a);
      if (!D.on) return ranked;
      D.armed = true;
      return ranked.map((x) => ({ ...x, response: "THROWAWAY" as const }));
    },
  };
});
vi.mock("../src/sim/outs.js", async (importOriginal) => {
  const real = await importOriginal<typeof import("../src/sim/outs.js")>();
  return {
    ...real,
    throwawayLegalInPocket: (...a: Parameters<typeof real.throwawayLegalInPocket>) => {
      if (!D.armed) return real.throwawayLegalInPocket(...a);
      D.armed = false;
      return false;
    },
  };
});

import type { CheckKind, MatchEventEnvelope } from "@ff/contracts";
import { createRng, playerId } from "@ff/contracts";
import { checkPayload } from "../src/events.js";
import type { BeatTickEmission, CheckEmission, PresnapEmission } from "../src/events.js";
import { simulateGame, simulatePassPlay } from "../src/index.js";
import { isGameScoped } from "../src/game/events.js";
import { TUNABLES } from "../src/tunables.js";
import { buildGameFixture } from "./gameFixtures.js";
import type { Tunables } from "../src/tunables.js";
import { PASS_FIXTURES, RULE_SETS, STEP1_RULE_SET_NAMES, isShapeS, isStep3 } from "./pocketTunables.js";
import { callsUnder, withPicture } from "./snapFixtures.js";
import { S4C_TUNABLES, S4M_TUNABLES, S4S_TUNABLES, T_TUNABLES } from "./step4Fixtures.js";
import { S5L_TUNABLES, S5S_TUNABLES, S5_TUNABLES, onCleanBench, tickOfEvent } from "./step5Fixtures.js";
import { OUTS_FILED, outsParts, playS6, withOuts } from "./step6Fixtures.js";
import {
  FEEL_FILED,
  J0_TUNABLES,
  J10_H0_TUNABLES,
  J10_TUNABLES,
  JF_TUNABLES,
  ONE_ROLL_FILED,
  OUTS_UNSEEN,
  S7W_TUNABLES,
  S7_TUNABLES,
  SIGHT_FILED,
  SIGHT_J10,
  playS7,
  withDeclaredAlignments,
  withStep7,
} from "./step7Fixtures.js";
import {
  buildMixedCoverageScenario,
  buildScenario,
  buildScramblerScenario,
  buildStalledPocketScenario,
  buildZoneScenario,
} from "./fixtures.js";

type Threat = Extract<MatchEventEnvelope["event"], { type: "RUSH_THREAT" }>;

function threats(events: readonly MatchEventEnvelope[]): Threat[] {
  return events.flatMap(({ event }) => (event.type === "RUSH_THREAT" ? [event] : []));
}

function sweep(
  build: typeof buildScenario,
  n: number,
  prefix: string,
  tunables?: Tunables,
): MatchEventEnvelope[][] {
  const out: MatchEventEnvelope[][] = [];
  for (let i = 0; i < n; i++) {
    const { state, calls } = build();
    out.push([
      ...(tunables === undefined
        ? simulatePassPlay(state, calls, `${prefix}-${i}`)
        : simulatePassPlay(state, callsUnder(tunables, state, calls), `${prefix}-${i}`, tunables)
      ).events,
    ]);
  }
  return out;
}

describe("ADR-007 #1 — QB_DECISION.choice gains STEP_UP", () => {
  it("a climb is reported as a climb, not as a hold", () => {
    let stepUps = 0;
    let movementChecks = 0;
    for (const events of sweep(buildScramblerScenario, 400, "stepup")) {
      for (const { event } of events) {
        if (event.type === "QB_DECISION" && event.payload.choice === "STEP_UP") stepUps += 1;
        if (event.type === "CHECK" && event.payload.checkKind === "pocket_movement") movementChecks += 1;
      }
    }
    expect(movementChecks).toBeGreaterThan(0);
    expect(stepUps).toBeGreaterThan(0);
  });

  it("STEP_UP carries no tier: no §8.5 decision-quality roll ran (ADR-005)", () => {
    for (const events of sweep(buildScramblerScenario, 200, "stepup-tier")) {
      for (const { event } of events) {
        if (event.type !== "QB_DECISION" || event.payload.choice !== "STEP_UP") continue;
        expect(event.payload.tier).toBeUndefined();
      }
    }
  });
});

describe("ADR-007 #2 — CheckKind gains pocket_movement", () => {
  it("§7.2's movement check no longer masquerades as §8.7's hold decision", () => {
    let movement = 0;
    for (const events of sweep(buildScramblerScenario, 200, "kind")) {
      for (const { event } of events) {
        if (event.type !== "CHECK") continue;
        expect(event.payload.checkKind).not.toBe("hold_decision");
        if (event.payload.checkKind === "pocket_movement") {
          movement += 1;
          // Its own attributes, per the ADR: poise + awareness, not patience.
          expect(event.payload.testsAttrs.map(String)).toEqual(["poise", "awareness"]);
        }
      }
    }
    expect(movement).toBeGreaterThan(0);
  });
});

describe("ADR-007 #3 — ROUTE_STATUS.phase gains SCRAMBLE_DRILL", () => {
  it("a receiver working back to grass is not reported as DEVELOPING", () => {
    let drills = 0;
    for (const events of sweep(buildScramblerScenario, 400, "drill")) {
      const escaped = events.some(
        (e) => e.event.type === "QB_DECISION" && e.event.payload.choice === "SCRAMBLE",
      );
      const phases = events.flatMap(({ event }) =>
        event.type === "ROUTE_STATUS" ? [event.payload.phase] : [],
      );
      if (!escaped) {
        expect(phases).not.toContain("SCRAMBLE_DRILL");
        continue;
      }
      if (phases.includes("SCRAMBLE_DRILL")) drills += 1;
    }
    expect(drills).toBeGreaterThan(0);
  });
});

describe("ADR-007 #4 — RUSH_THREAT", () => {
  it("every won rep publishes a travelling threat with an ETA", () => {
    let published = 0;
    for (const events of sweep(buildScenario, 200, "threat")) {
      const wonReps = events.filter(
        (e) => e.event.type === "CHECK" && e.event.payload.checkKind === "pass_rush_tick" && e.event.payload.margin >= 15,
      );
      const travelling = threats(events).filter((t) => t.payload.state === "TRAVELLING");
      published += travelling.length;
      // A threat is published only where a rep justified one; and a rep that
      // wins while a SOONER threat is already live does not re-publish.
      expect(travelling.length).toBeLessThanOrEqual(wonReps.length);
    }
    expect(published).toBeGreaterThan(0);
  });

  /**
   * ADR-089 step 1 (plan §16.2): the join names the tick under `legacy` and shape L, and the
   * `pass_rush_beat` under shape S, whose own `rollRef` names the rep (tick → beat → rep).
   */
  for (const { name, tunables } of RULE_SETS) {
    const joinKind = isShapeS(name) ? "pass_rush_beat" : "pass_rush_tick";
    it(`rollRef names a ${joinKind} roll that is already in the stream (ADR-004) (${name})`, () => {
      let joined = 0;
      for (const events of sweep(buildScenario, 200, "ref", tunables)) {
        const rushLabels = new Map<string, { seq: number; rollRef: string | undefined }>();
        const reps = new Map<string, number>();
        const dieless: { seq: number; rollRef: string | undefined }[] = [];
        for (const { seq, event } of events) {
          if (event.type !== "CHECK") continue;
          if (event.payload.checkKind === "pass_rush_rep") reps.set(event.payload.roll.rngLabel, seq);
          if (event.payload.checkKind === joinKind) {
            const kind: string = event.payload.checkKind;
            if (event.payload.roll === undefined) {
              if (kind !== "pass_rush_tick") throw new Error(`a ${kind} CHECK without a roll`);
              continue;
            }
            rushLabels.set(event.payload.roll.rngLabel, { seq, rollRef: event.payload.rollRef });
          }
          if (event.payload.checkKind === "pass_rush_tick" && event.payload.roll === undefined) {
            dieless.push({ seq, rollRef: event.payload.rollRef });
          }
        }
        for (const { seq, event } of events) {
          if (event.type !== "RUSH_THREAT") continue;
          joined += 1;
          const at = rushLabels.get(event.payload.rollRef);
          expect(at).toBeDefined();
          // The reference always points backwards...
          expect(at?.seq ?? Infinity).toBeLessThan(seq);
          // ...and the CHECK it names points backwards at the rep.
          expect(reps.get(at?.rollRef ?? "") ?? Infinity).toBeLessThan(at?.seq ?? -Infinity);
        }
        // Shape S's dieless ticks name the beat, which is already in the stream; nothing else has one.
        if (isShapeS(name)) {
          for (const d of dieless) expect(rushLabels.get(d.rollRef ?? "")?.seq ?? Infinity).toBeLessThan(d.seq);
        } else {
          expect(dieless).toEqual([]);
        }
      }
      expect(joined).toBeGreaterThan(0);
    });
  }

  it("carries no RollDetail and no tier — no die produces an ETA (ADR-005)", () => {
    for (const events of sweep(buildScenario, 100, "notier")) {
      for (const t of threats(events)) {
        const keys = Object.keys(t.payload).sort();
        expect(keys).toEqual(["alignment", "etaTick", "origin", "rollRef", "rusher", "state"]);
      }
    }
  });

  /**
   * ADR-089 P4 and §9 (S4): under `pocket-1` every threat also says how he got there, as its last
   * key, and every pass play's PLAY_START names its rules as ITS last key. The legacy key set
   * above stays exact; this is the ON case beside it.
   */
  for (const { name, tunables } of RULE_SETS) {
    if (name === "legacy") continue;
    it(`under ${name}: RUSH_THREAT gains approach and PLAY_START gains rules, each as the last key`, () => {
      let published = 0;
      for (const build of [buildScenario, buildScramblerScenario, buildStalledPocketScenario]) {
        for (const events of sweep(build, 60, `on-${name}`, tunables)) {
          const start = events[0]?.event;
          if (start?.type !== "PLAY_START") throw new Error("no PLAY_START");
          const keys = Object.keys(start.payload as object);
          // ADR-090 S2: calls that carry the snap picture put it on PLAY_START after `rules`; an s3
          // set's pass play always carries one (plan §2.3), every other set's plays here none.
          expect(keys).toEqual(["kind", "offense", "defense", "situation", "rules", ...(isStep3(name) ? ["snap"] : [])]);
          const rules = (start.payload as { rules: { name: string; overlayDigest: string } }).rules;
          expect(rules).toEqual(tunables.engineRules);
          expect(Object.keys(rules)).toEqual(["name", "overlayDigest"]);
          for (const t of threats(events)) {
            published += 1;
            // ADR-089 P5 (E6b): an s3 set with the free-run block publishes the threat's distance
            // and closing speed after `approach`, both or neither; every other set neither.
            const pair = isStep3(name) && "distanceYards" in t.payload ? ["distanceYards", "closingSpeed"] : [];
            expect(Object.keys(t.payload)).toEqual(["rusher", "alignment", "origin", "rollRef", "etaTick", "state", "approach", ...pair]);
            expect(["FREE", "ARC", "THROUGH", "PUSH"]).toContain(t.payload.approach);
          }
        }
      }
      expect(published).toBeGreaterThan(0);
    });
  }

  it("in a game under pocket-1, rules is on every pass play's PLAY_START and on no other (O20)", () => {
    const sw = RULE_SETS.find((r) => r.name === "SW");
    if (sw === undefined) throw new Error("no SW");
    const fixture = buildGameFixture({ seed: "rules-on-pass-plays" });
    const { events } = simulateGame(fixture.state, fixture.inputs, fixture.seed, sw.tunables);
    const kinds = new Map<string, number>();
    for (const { event } of events) {
      if (event.type !== "PLAY_START") continue;
      const p = event.payload as { kind: string; rules?: unknown };
      kinds.set(p.kind, (kinds.get(p.kind) ?? 0) + 1);
      if (p.kind === "PASS_PLAY_V1") {
        expect(Object.keys(p).at(-1)).toBe("rules");
        expect(p.rules).toEqual(sw.tunables.engineRules);
      } else {
        expect("rules" in p).toBe(false);
      }
    }
    expect(kinds.get("PASS_PLAY_V1") ?? 0).toBeGreaterThan(10);
    expect(kinds.size).toBeGreaterThan(1);
  });

  it("under legacy: PLAY_START keeps today's keys and no threat carries approach", () => {
    for (const build of [buildScenario, buildScramblerScenario, buildStalledPocketScenario]) {
      for (const events of sweep(build, 60, "off")) {
        const start = events[0]?.event;
        if (start?.type !== "PLAY_START") throw new Error("no PLAY_START");
        expect(Object.keys(start.payload as object)).toEqual(["kind", "offense", "defense", "situation"]);
        for (const t of threats(events)) {
          expect(Object.keys(t.payload)).toEqual(["rusher", "alignment", "origin", "rollRef", "etaTick", "state"]);
        }
      }
    }
  });

  it("a step-up publishes the ADJUSTED arrival — this is why 'projected' is gone", () => {
    let delayedByClimb = 0;
    for (const events of sweep(buildScramblerScenario, 400, "adjust")) {
      for (let i = 0; i < events.length; i++) {
        const envelope = events[i];
        if (envelope === undefined || envelope.event.type !== "QB_DECISION") continue;
        if (envelope.event.payload.choice !== "STEP_UP") continue;
        // The climb's effect on every live EDGE threat is stated immediately
        // after the decision, not left for the consumer to derive.
        const next = events[i + 1];
        if (next?.event.type !== "RUSH_THREAT") continue;
        expect(next.event.payload.state).toBe("DELAYED");
        expect(next.event.payload.alignment).toBe("EDGE");
        delayedByClimb += 1;
      }
    }
    expect(delayedByClimb).toBeGreaterThan(0);
  });

  it("a threat never just stops being mentioned: it ARRIVES or it RESETS", () => {
    for (const events of sweep(buildScenario, 300, "lifecycle")) {
      const byRusher = new Map<string, Threat[]>();
      for (const t of threats(events)) {
        const key = String(t.payload.rusher);
        byRusher.set(key, [...(byRusher.get(key) ?? []), t]);
      }
      for (const list of byRusher.values()) {
        const first = list[0];
        expect(first?.payload.state).toBe("TRAVELLING");
        // ARRIVED is only ever published on or after the ETA it was published
        // against; DELAYED always pushes the arrival later, never earlier.
        let eta = first?.payload.etaTick ?? 0;
        for (const t of list) {
          if (t.payload.state === "DELAYED") {
            expect(t.payload.etaTick).toBeGreaterThan(eta);
            eta = t.payload.etaTick;
          } else if (t.payload.state === "ARRIVED") {
            expect(t.tick ?? 0).toBeGreaterThanOrEqual(t.payload.etaTick);
          } else if (t.payload.state === "TRAVELLING") {
            eta = t.payload.etaTick;
          }
        }
      }
    }
  });

  it("the pursuit clock of a scrambling QB is never published as a rush threat", () => {
    for (const events of sweep(buildScramblerScenario, 300, "pursuit")) {
      let escapedAt: number | undefined;
      for (const { event } of events) {
        if (event.type === "QB_DECISION" && event.payload.choice === "SCRAMBLE") {
          escapedAt = event.tick;
        }
        if (event.type !== "RUSH_THREAT" || escapedAt === undefined) continue;
        // After the escape the only RUSH_THREAT permitted is the RESET that
        // ends the threats the protection was carrying.
        if ((event.tick ?? 0) >= escapedAt) expect(event.payload.state).toBe("RESET");
      }
    }
  });
});

/**
 * ADR-089 P7: `QB_HIT`, from `pocket-1.s4`: a SHED or a SACK names, by `rollRef`, the
 * `arrival_contest` CHECK right before it (cause before effect, ADR-004), with the same rusher; an
 * ARRIVAL or THROWING hit names no roll and stands before its THROW. No other rule set writes one.
 */
describe("ADR-089 P7: QB_HIT", () => {
  it("SHED and SACK name the arrival_contest CHECK right before them; ARRIVAL and THROWING name none and precede their THROW", () => {
    const seen = new Set<string>();
    for (const t of [S4S_TUNABLES, S4C_TUNABLES, S4M_TUNABLES, T_TUNABLES]) {
      for (const [, build] of PASS_FIXTURES) {
        for (let i = 0; i < 30; i++) {
          const { state, calls } = build();
          const events = simulatePassPlay(state, calls, `vocab-qbhit-${i}`, t).events;
          events.forEach(({ event }, n) => {
            if (event.type !== "QB_HIT") return;
            const h = event.payload;
            seen.add(h.phase);
            expect(Object.keys(h)).toEqual(["qb", "rusher", "phase", "contactSeconds", ...(h.rollRef === undefined ? [] : ["rollRef"]), "approach", "from", "seen"]);
            if (h.phase === "SHED" || h.phase === "SACK") {
              const before = events[n - 1]?.event;
              expect(before?.type).toBe("CHECK");
              if (before?.type !== "CHECK") return;
              expect(before.payload.checkKind).toBe("arrival_contest");
              expect(before.payload.roll?.rngLabel).toBe(h.rollRef);
              expect(before.payload.actors[0]).toBe(h.rusher);
              expect(before.payload.band).toBe(h.phase === "SACK" ? "RUSHER_SACKS" : "QB_SHEDS");
            } else {
              expect(h.rollRef).toBeUndefined();
              expect(events.slice(n + 1).some((e) => e.event.type === "THROW")).toBe(true);
            }
          });
        }
      }
    }
    expect([...seen].sort()).toEqual(["ARRIVAL", "SACK", "SHED", "THROWING"]);
  });

  it("no rule set of steps 1 to 3, nor legacy, writes a QB_HIT, an arrival_contest or releaseSeconds", () => {
    for (const { name, tunables } of RULE_SETS) {
      for (const [, build] of PASS_FIXTURES) {
        for (let i = 0; i < 10; i++) {
          const { state, calls } = build();
          for (const { event } of simulatePassPlay(state, callsUnder(tunables, state, calls), `vocab-none-${i}`, tunables).events) {
            expect(event.type, name).not.toBe("QB_HIT");
            if (event.type === "CHECK") expect(event.payload.checkKind, name).not.toBe("arrival_contest");
            if (event.type === "THROW") expect(Object.keys(event.payload), name).not.toContain("releaseSeconds");
          }
        }
      }
    }
  });
});

/**
 * ADR-054 — the pursuit clock gets its own publisher, `QB_PURSUIT`, rather
 * than a `RUSH_THREAT` wearing a fabricated `rusher`/`alignment`. It is a
 * PUBLICATION of values already computed at `resolveScramble`'s call site —
 * `sinceTick`, `deadlineTick` (`pursuitDeadline(tunables, tick)`) and
 * `rollRef` (the §8.8 escape CHECK's `rngLabel`) — so these tests check shape
 * and joins, never a new derivation.
 */
describe("ADR-054 — QB_PURSUIT", () => {
  type Pursuit = Extract<MatchEventEnvelope["event"], { type: "QB_PURSUIT" }>;

  function pursuits(events: readonly MatchEventEnvelope[]): Pursuit[] {
    return events.flatMap(({ event }) => (event.type === "QB_PURSUIT" ? [event] : []));
  }

  it("carries exactly sinceTick, deadlineTick and rollRef — no rusher, no alignment, no origin", () => {
    let seen = 0;
    for (const events of sweep(buildScramblerScenario, 300, "pursuit-shape")) {
      for (const p of pursuits(events)) {
        seen += 1;
        expect(Object.keys(p.payload).sort()).toEqual(["deadlineTick", "rollRef", "sinceTick"]);
      }
    }
    expect(seen).toBeGreaterThan(0);
  });

  it("at most one publication per play, and at least one play has exactly one (a successful escape)", () => {
    let escapes = 0;
    for (const events of sweep(buildScramblerScenario, 400, "pursuit-count")) {
      const list = pursuits(events);
      // No `DELAYED`/`RESET`/`ARRIVED` lifecycle to mirror (ADR-054 §3): the
      // deadline never moves once set, so a play carries this event zero or
      // one times, never more.
      expect(list.length).toBeLessThanOrEqual(1);
      if (list.length === 1) escapes += 1;
    }
    expect(escapes).toBeGreaterThan(0);
  });

  it("a play with no successful §8.8 escape publishes no QB_PURSUIT", () => {
    let checked = 0;
    for (const events of sweep(buildScenario, 300, "pursuit-none")) {
      const escaped = events.some(
        (e) => e.event.type === "QB_DECISION" && e.event.payload.choice === "SCRAMBLE",
      );
      if (escaped) continue;
      checked += 1;
      expect(pursuits(events).length).toBe(0);
    }
    expect(checked).toBeGreaterThan(0);
  });

  it("rollRef names the §8.8 escape CHECK already in the stream, and points backwards (ADR-004)", () => {
    let joined = 0;
    for (const events of sweep(buildScramblerScenario, 300, "pursuit-ref")) {
      const scrambleChecks = new Map<string, number>();
      for (const { seq, event } of events) {
        if (event.type === "CHECK" && event.payload.checkKind === "scramble") {
          scrambleChecks.set(event.payload.roll.rngLabel, seq);
        }
      }
      for (const { seq, event } of events) {
        if (event.type !== "QB_PURSUIT") continue;
        joined += 1;
        const at = scrambleChecks.get(event.payload.rollRef);
        expect(at).toBeDefined();
        expect(at ?? Infinity).toBeLessThan(seq);
      }
    }
    expect(joined).toBeGreaterThan(0);
  });

  it("sinceTick is the tick it was emitted on, and deadlineTick is fixed at sinceTick + pursuitSeconds", () => {
    let seen = 0;
    for (const events of sweep(buildScramblerScenario, 300, "pursuit-numbers")) {
      for (const p of pursuits(events)) {
        seen += 1;
        expect(p.tick).toBe(p.payload.sinceTick);
        expect(p.payload.deadlineTick).toBe(
          Number((p.payload.sinceTick + TUNABLES.scramble.pursuitSeconds).toFixed(1)),
        );
      }
    }
    expect(seen).toBeGreaterThan(0);
  });

  it("immediately follows the scramble CHECK it references — one publication, no lifecycle", () => {
    let seen = 0;
    for (const events of sweep(buildScramblerScenario, 300, "pursuit-adjacency")) {
      for (let i = 0; i < events.length; i++) {
        const e = events[i];
        if (e === undefined || e.event.type !== "QB_PURSUIT") continue;
        seen += 1;
        const prev = events[i - 1];
        expect(prev?.event.type).toBe("CHECK");
        if (prev?.event.type === "CHECK") expect(prev.event.payload.checkKind).toBe("scramble");
      }
    }
    expect(seen).toBeGreaterThan(0);
  });
});

/**
 * ADR-009 — the three interim mappings the engine shipped while the amendment
 * was pending, retired. Each test asserts the thing the interim could NOT say.
 */
describe("ADR-009 #1 — TIPPED_BALL references its rolls", () => {
  it("the payload carries strings, not RollDetail-shaped stubs", () => {
    // Covered mechanically by rollAccounting.test.ts; this pins the SHAPE, so a
    // regression to a stub is a type error and a test failure rather than a
    // silently double-counted roll.
    for (const events of sweep(buildScenario, 60, "tip-shape")) {
      for (const { event } of events) {
        if (event.type !== "TIPPED_BALL") continue;
        expect(typeof event.payload.rollRef).toBe("string");
        for (const attempt of event.payload.attempts) {
          expect(typeof attempt.rollRef).toBe("string");
          expect(attempt.rollRef.startsWith("ref:")).toBe(false);
        }
      }
    }
  });
});

describe("ADR-009 #2 — CheckKind gains zone_read_qb", () => {
  it("§9.4's two rolls no longer share one label", () => {
    let routeReps = 0;
    let readReps = 0;
    for (const events of sweep(buildMixedCoverageScenario, 300, "zread")) {
      for (const { event } of events) {
        if (event.type !== "CHECK") continue;
        if (event.payload.checkKind === "zone_coverage") routeReps += 1;
        if (event.payload.checkKind === "zone_read_qb") readReps += 1;
      }
    }
    expect(routeReps).toBeGreaterThan(0);
    expect(readReps).toBeGreaterThan(0);
  });

  it("zone_coverage is now EXACTLY the route rep: actors are [receiver, defender]", () => {
    for (const events of sweep(buildZoneScenario, 100, "zshape")) {
      const qb = new Set<string>();
      for (const { event } of events) {
        if (event.type === "CHECK" && event.payload.checkKind === "zone_read_qb") {
          qb.add(String(event.payload.actors[1]));
        }
      }
      for (const { event } of events) {
        if (event.type !== "CHECK" || event.payload.checkKind !== "zone_coverage") continue;
        // The quarterback is never the second actor of a route rep. Before the
        // amendment that was the ONLY way to tell the two apart.
        expect(qb.has(String(event.payload.actors[1]))).toBe(false);
      }
    }
  });
});

describe("ADR-009 #3 — ROUTE_STATUS.phase gains SETTLED", () => {
  it("a receiver who sat down in a zone hole says so, and is never DECAYING", () => {
    let settled = 0;
    for (const events of sweep(buildZoneScenario, 200, "settled")) {
      const byReceiver = new Map<string, string[]>();
      for (const { event } of events) {
        if (event.type !== "ROUTE_STATUS") continue;
        const key = String(event.payload.receiver);
        byReceiver.set(key, [...(byReceiver.get(key) ?? []), event.payload.phase]);
      }
      for (const phases of byReceiver.values()) {
        if (!phases.includes("SETTLED")) continue;
        settled += 1;
        // The interim reported him OPEN and then DECAYING. Nothing decays: his
        // openness is held flat by `zoneCoverage.settledDecayPerTick`.
        expect(phases).not.toContain("DECAYING");
      }
    }
    expect(settled).toBeGreaterThan(0);
  });

  it("a man-covered receiver still DECAYS — the narrowing did not change man", () => {
    let decaying = 0;
    // The stalled fixture is the one that reaches §8.7's decay point at all: on
    // the base matchup the pocket ends the play before 3.0s.
    for (const events of sweep(buildStalledPocketScenario, 300, "decay")) {
      for (const { event } of events) {
        if (event.type !== "ROUTE_STATUS") continue;
        if (event.payload.phase === "DECAYING") decaying += 1;
        expect(event.payload.phase).not.toBe("SETTLED");
      }
    }
    expect(decaying).toBeGreaterThan(0);
  });
});

/**
 * ADR-010 — the ball carrier gets a vocabulary of his own.
 *
 * The rejected alternative was a `phase: "YAC" | "RUSH"` discriminator on
 * `YAC_ZONE`, and the reason it was rejected is the standing rule the ADR
 * promoted: **widen or add; never overload.** A discriminator makes every
 * existing consumer's filter silently WRONG — its aggregates still compute, and
 * they are quietly about a different thing. A separate event makes it loudly
 * incomplete instead.
 */
describe("ADR-010 — RUSH_ZONE is a sibling of YAC_ZONE, not a flag on it", () => {
  it("a scrambling quarterback publishes RUSH zones: he is rushing, not receiving", () => {
    let carries = 0;
    for (let i = 0; i < 1500 && carries === 0; i++) {
      const { state, calls } = buildScramblerScenario();
      const { events } = simulatePassPlay(state, calls, `scramble-zone-${i}`);
      const run = events.find((e) => e.event.type === "RUN_RESOLUTION");
      if (run?.event.type !== "RUN_RESOLUTION") continue;
      const rush = events.flatMap(({ event }) =>
        event.type === "RUSH_ZONE" ? [event.payload] : [],
      );
      if (rush.length === 0) continue;
      carries += 1;
      // Quarterback rushing yards must never land in a receiving aggregate.
      expect(events.some((e) => e.event.type === "YAC_ZONE")).toBe(false);
      for (const zone of rush) expect(zone.carrier).toBe(state.quarterback);
      expect(run.event.payload.carryType).toBe("SCRAMBLE");
    }
    expect(carries).toBe(1);
  });

  it("a completion publishes YAC zones and never RUSH zones", () => {
    let receptions = 0;
    for (const events of sweep(buildScenario, 120, "yac-zone")) {
      const yac = events.filter((e) => e.event.type === "YAC_ZONE");
      if (yac.length === 0) continue;
      receptions += 1;
      expect(events.some((e) => e.event.type === "RUSH_ZONE")).toBe(false);
    }
    expect(receptions).toBeGreaterThan(0);
  });

  it("no stream ever carries both — the two aggregates cannot cross", () => {
    for (const events of sweep(buildScenario, 200, "no-mix")) {
      const yac = events.some((e) => e.event.type === "YAC_ZONE");
      const rush = events.some((e) => e.event.type === "RUSH_ZONE");
      expect(yac && rush).toBe(false);
    }
  });
});

/**
 * ADR-014 — the game-structure vocabulary, and the interim it retired.
 *
 * Item 13 is the one with teeth. The petition asked for `MatchEventBase.playId`
 * to become OPTIONAL; that was refused, because it would have made "this is not
 * a play" and "somebody forgot to set it" arrive as the same `undefined`, and
 * because it narrows a guarantee every existing consumer relies on. Ratified
 * instead as TWO bases — `playId: PlayId` and `playId?: never` — so absence is
 * structural, a play event that omits its id fails to compile, and a game event
 * cannot claim one.
 *
 * The concrete thing that bought: `{gameId}:final` is gone. It was a branded
 * `PlayId` naming no play, minted for `GAME_END` only because the base demanded
 * one, and it was the only dishonest identifier in the stream.
 */
describe("ADR-014 — the game is described by the schema, not by an engine-local union", () => {
  const fixture = buildGameFixture({ seed: "adr014-vocabulary" });
  const game = simulateGame(fixture.state, fixture.inputs, fixture.seed);

  it("no event anywhere in a game carries a minted, play-less identifier", () => {
    for (const { event } of game.events) {
      if (event.playId === undefined) continue;
      expect(String(event.playId)).not.toContain(":final");
    }
  });

  it("every GAME-scoped event has no playId, and every play event has one", () => {
    // ADR-016 item 1 moved `PLACEKICK`, `PUNT` and `KICKOFF` OUT of this set:
    // a field goal is a fourth down, a punt is a play, a kickoff is a free-kick
    // down, and each one's summary now carries the same `PlayId` its own CHECKs
    // carry. What is left is boundaries, decisions and scoreboard states.
    const GAME_SCOPED = new Set([
      "GAME_START", "COIN_TOSS", "PERIOD_START", "PERIOD_END", "POSSESSION_CHANGE",
      "DRIVE_START", "DRIVE_END", "SCORE", "COACH_DECISION", "GAME_END",
    ]);
    const seen = new Set<string>();
    for (const { event } of game.events) {
      seen.add(event.type);
      if (GAME_SCOPED.has(event.type)) {
        expect(isGameScoped(event), `${event.type} claims a playId`).toBe(true);
        expect(event.playId).toBeUndefined();
      } else {
        expect(isGameScoped(event), `${event.type} has no playId`).toBe(false);
        expect(event.playId).toBeDefined();
      }
    }
    // The partition is only meaningful if the sample actually straddled it.
    for (const type of GAME_SCOPED) expect(seen).toContain(type);
    expect(seen).toContain("PLAY_START");
    expect(seen).toContain("CHECK");
    for (const type of ["PLACEKICK", "PUNT", "KICKOFF"]) expect(seen).toContain(type);
  });

  it("GAME_SUMMARY is gone: one closing event carries the whole ending", () => {
    const types = new Set(game.events.map((e) => e.event.type));
    expect(types.has("GAME_SUMMARY" as never)).toBe(false);
    const end = game.events.map((e) => e.event).find((e) => e.type === "GAME_END");
    if (end?.type !== "GAME_END") throw new Error("no GAME_END");
    expect(end.payload.seed).toBe(fixture.seed);
    expect(end.payload.reason).toBe(game.summary.finalReason);
    expect(end.payload.plays).toBe(game.summary.plays);
    expect(end.payload.drives).toBe(game.summary.drives);
    expect(end.payload.periods.length).toBeGreaterThanOrEqual(4);
    expect(end.payload.periods.reduce((a, p) => a + p.home, 0)).toBe(end.payload.home);
    expect(end.payload.periods.reduce((a, p) => a + p.away, 0)).toBe(end.payload.away);
  });

  /**
   * A field-goal attempt is a fourth down, a punt is a play, a kickoff is a free
   * kick. Their CHECKs therefore carry a real `PlayId` derived from the same two
   * coordinates the PRNG fork label uses — not a fiction, and not a counter.
   */
  it("special-teams CHECKs name the play they belong to, honestly and uniquely", () => {
    const byPlay = new Map<string, Set<string>>();
    for (const { event } of game.events) {
      if (event.type !== "CHECK") continue;
      if (!["field_goal", "punt", "kick_return"].includes(event.payload.checkKind)) continue;
      const kind: string = event.payload.checkKind;
      if (event.payload.roll === undefined) {
        if (kind !== "pass_rush_tick") throw new Error(`a ${kind} CHECK without a roll`);
        continue;
      }
      const id = String(event.playId);
      expect(id).toMatch(/:(kickoff|punt|fieldGoal|pat):\d+$/);
      const kinds = byPlay.get(id) ?? new Set<string>();
      kinds.add(event.payload.roll.rngLabel);
      byPlay.set(id, kinds);
    }
    expect(byPlay.size).toBeGreaterThan(20);
    // At most two rolls per special-teams play (the kick, and the return).
    for (const [id, labels] of byPlay) {
      expect(labels.size, `${id} carries ${labels.size} rolls`).toBeLessThanOrEqual(2);
    }
  });

  /**
   * ADR-016 item 1. The summary of a play could not name the play its own roll
   * named: `PLACEKICK` / `PUNT` / `KICKOFF` were GAME-scoped and their `CHECK`s
   * were not, so "is this event about a play?" had two answers for two events
   * describing the same down.
   *
   * The check below is the strong form of the fix rather than a restatement of
   * it. It does not assume the two ids were produced by the same expression: it
   * joins summary to roll through `rollRef` — the ADR-004 join that was the only
   * available one before this — and then asserts the `playId` on either end of
   * that join agrees. A second minting would fail it.
   */
  it("a kick's summary names the SAME play its own CHECKs name", () => {
    const playOfRoll = new Map<string, string>();
    for (const { event } of game.events) {
      if (event.type !== "CHECK") continue;
      const kind: string = event.payload.checkKind;
      if (event.payload.roll === undefined) {
        if (kind !== "pass_rush_tick") throw new Error(`a ${kind} CHECK without a roll`);
        continue;
      }
      playOfRoll.set(event.payload.roll.rngLabel, String(event.playId));
    }

    const ids: string[] = [];
    for (const { event } of game.events) {
      if (event.type !== "PLACEKICK" && event.type !== "PUNT" && event.type !== "KICKOFF") continue;
      const id = String(event.playId);
      ids.push(id);
      // Honest, and the same two coordinates the PRNG fork label uses.
      expect(id).toMatch(/:(kickoff|punt|fieldGoal|pat):\d+$/);
      expect(id).not.toContain(":final");
      const refs = [
        event.payload.rollRef,
        ...(event.type === "PLACEKICK" ? [] : [event.payload.returnRollRef]),
      ];
      for (const ref of refs) {
        if (ref === undefined) continue;
        expect(playOfRoll.get(ref), `${ref} is referenced by no CHECK`).toBe(id);
      }
    }

    expect(ids.length).toBeGreaterThan(20);
    // One id per kick: a summary and its rolls share an id, but two kicks never do.
    expect(new Set(ids).size).toBe(ids.length);
  });

  /**
   * The consequence ADR-016 item 1 states plainly: `GAME_END.plays` still counts
   * SCRIMMAGE plays and would continue to. "Downs including kicks" is a count of
   * distinct `playId`s, which is what item 1 made possible — so the two numbers
   * must differ by exactly the number of kicks.
   */
  it("GAME_END.plays stays scrimmage-only; distinct playIds are the wider count", () => {
    const end = game.events.map((e) => e.event).find((e) => e.type === "GAME_END");
    if (end?.type !== "GAME_END") throw new Error("no GAME_END");
    const distinct = new Set<string>();
    let kicks = 0;
    for (const { event } of game.events) {
      if (event.playId !== undefined) distinct.add(String(event.playId));
      if (event.type === "PLACEKICK" || event.type === "PUNT" || event.type === "KICKOFF") kicks += 1;
    }
    expect(distinct.size).toBe(end.payload.plays + kicks);
  });
});

/**
 * ADR-089 N1 — `checkPayload`'s key order. The legacy branch is today's body, untouched; the
 * dieless branch, keyed on the emission having no `roll` key at all, keeps the same order less
 * `roll` and `opposedRoll`.
 */
describe("ADR-089 N1 — the CHECK payload's keys, in order", () => {
  const LEGACY_TICK = ["checkKind", "actors", "roll", "tier", "margin", "testsAttrs", "opposedRoll", "band", "rollRef"];
  const DIELESS_TICK = ["checkKind", "actors", "tier", "margin", "testsAttrs", "band", "rollRef"];

  it("a legacy pass_rush_tick, built and as the stream carries it", () => {
    const rng = createRng("keys", "t");
    const roll = { die: "d100" as const, raw: 50, modifiers: [], total: 50, rngLabel: rng.label };
    const emission: CheckEmission = {
      checkKind: "pass_rush_tick",
      actors: [playerId("r"), playerId("b")],
      roll,
      opposedRoll: { ...roll, rngLabel: "b" },
      tier: "TIE",
      band: "STALEMATE",
      margin: 0,
      testsAttrs: [],
      rollRef: "rep",
    };
    expect(Object.keys(checkPayload(emission))).toEqual(LEGACY_TICK);
    let ticks = 0;
    for (const events of sweep(buildScenario, 20, "keys")) {
      for (const { event } of events) {
        if (event.type !== "CHECK" || event.payload.checkKind !== "pass_rush_tick") continue;
        ticks += 1;
        expect(Object.keys(event.payload)).toEqual(LEGACY_TICK);
      }
    }
    expect(ticks).toBeGreaterThan(0);
  });

  it("a dieless tick: the same keys less roll and opposedRoll, built and as the stream carries it", () => {
    const emission: BeatTickEmission = {
      checkKind: "pass_rush_tick",
      actors: [playerId("r"), playerId("b")],
      tier: "TIE",
      band: "STALEMATE",
      margin: 0,
      testsAttrs: [],
      rollRef: "beat",
    };
    expect(Object.keys(checkPayload(emission))).toEqual(DIELESS_TICK);
    const sw = RULE_SETS.find((r) => r.name === "SW");
    if (sw === undefined) throw new Error("no SW");
    let ticks = 0;
    for (const events of sweep(buildScenario, 20, "keys", sw.tunables)) {
      for (const { event } of events) {
        if (event.type !== "CHECK" || event.payload.checkKind !== "pass_rush_tick") continue;
        ticks += 1;
        expect(Object.keys(event.payload)).toEqual(DIELESS_TICK);
      }
    }
    expect(ticks).toBeGreaterThan(0);
  });
});

/**
 * ADR-089 step 2 — NO NEW VOCABULARY (plan §1.1, §3). Must act per rusher (S2) and the narrower
 * counter (S2N) decide among the same choices, publish the same event types and CHECK kinds, and
 * name the same throwaway causes as the step-1 rule sets (legacy, S, SW, L5, L8) on the same
 * fixtures and seeds; and every key set of every event is one those rule sets publish too.
 */
describe("ADR-089 step 2 — must act adds no event, CHECK kind, choice or cause", () => {
  it("under S2 and S2N every word of the stream is one the step-1 rule sets already use", () => {
    const words = (events: readonly MatchEventEnvelope[], into: Set<string>): void => {
      for (const { event } of events) {
        into.add(`type:${event.type}`);
        into.add(`keys:${event.type}:${Object.keys(event.payload as object).join(",")}`);
        if (event.type === "CHECK") into.add(`check:${event.payload.checkKind}`);
        if (event.type === "QB_DECISION") into.add(`choice:${event.payload.choice}`);
        if (event.type === "THROWAWAY") into.add(`cause:${event.payload.cause}`);
        if (event.type === "POCKET_STATUS") into.add(`status:${event.payload.status}`);
        if (event.type === "RUSH_THREAT") into.add(`threat:${event.payload.state}:${event.payload.origin}`);
      }
    };
    const step1 = new Set<string>();
    const step2 = new Map<string, Set<string>>([["S2", new Set()], ["S2N", new Set()]]);
    for (const [fixture, build] of PASS_FIXTURES) {
      for (let i = 0; i < 40; i++) {
        for (const { name, tunables } of RULE_SETS) {
          const { state, calls } = build();
          const { events } = simulatePassPlay(state, callsUnder(tunables, state, calls), `vocabulary-s2-${fixture}-${i}`, tunables);
          if (STEP1_RULE_SET_NAMES.includes(name)) words(events, step1);
          const into = step2.get(name);
          if (into !== undefined) words(events, into);
        }
      }
    }
    for (const [name, seen] of step2) {
      expect([...seen].filter((w) => !step1.has(w)), name).toEqual([]);
      // Not vacuous: the forced acts are all in the sample.
      for (const w of ["choice:THROW", "choice:CHECKDOWN", "choice:HOLD", "choice:STEP_UP", "choice:SCRAMBLE", "choice:THROWAWAY", "cause:POCKET_DURESS", "cause:CLOCK_EXPIRED", "check:pocket_movement"]) {
        expect(seen.has(w), `${name}: ${w}`).toBe(true);
      }
    }
  });
});

/**
 * ADR-089 step 6, P11 (step-6 plan §2.6; `petitions.md` §3, contracts-guardian's pin): under the
 * direction part the decisions that carry `direction` are the SCRAMBLE of an escape he won and the
 * HOLD of one he was contained on, each with no other key, so their word is
 * `keys:QB_DECISION:choice,direction`; and the deadline's SCRAMBLE, the run at the pursuit deadline,
 * carries none, so a reader must not assume every SCRAMBLE has a direction. No rule set before step 6
 * (legacy, `pocket-1.s1` to `pocket-1.s5a`, kind T) writes any of the facts P9 to P12 add.
 */
describe("ADR-089 step 6 (P11): where QB_DECISION.direction is, and the deadline's SCRAMBLE without it", () => {
  it("SCRAMBLE and HOLD only, keys choice,direction; never the deadline's SCRAMBLE", () => {
    const shapes = [[S5_TUNABLES, true], [S5S_TUNABLES, false], [S5L_TUNABLES, false], [onCleanBench(S5S_TUNABLES), false]] as const;
    const words = new Set<string>();
    let deadline = 0;
    for (const [tunables, picture] of shapes) {
      for (const [fixture, build] of PASS_FIXTURES) {
        for (let i = 0; i < 30; i++) {
          const { state, calls } = build();
          const { events } = playS6(state, picture ? withPicture(state, calls) : calls, `vocabulary-s6-${fixture}-${i}`, withOuts(tunables, outsParts({ direction: true })));
          const sided = new Set<number>();
          for (const { seq, event } of events) {
            if (event.type !== "QB_DECISION" || event.payload.direction === undefined) continue;
            expect(["SCRAMBLE", "HOLD"]).toContain(event.payload.choice);
            words.add(`keys:QB_DECISION:${Object.keys(event.payload).join(",")}`);
            sided.add(seq);
          }
          const pursuit = events.find((e) => e.event.type === "QB_PURSUIT");
          if (pursuit?.event.type !== "QB_PURSUIT") continue;
          const at = pursuit.event.payload.deadlineTick;
          const tuck = events.find((e) => e.event.type === "QB_DECISION" && e.event.payload.choice === "SCRAMBLE" && (tickOfEvent(e) ?? -1) >= at);
          if (tuck === undefined) continue;
          deadline += 1;
          expect(sided.has(tuck.seq), `${fixture} ${i}`).toBe(false);
        }
      }
    }
    expect([...words]).toEqual(["keys:QB_DECISION:choice,direction"]);
    expect(deadline).toBeGreaterThan(20);
  });

  it("no rule set before step 6, nor legacy, writes an OUT_OF_POCKET throwaway, outsideTackleBox, direction or a scramble_drill CHECK", () => {
    const before: readonly { readonly name: string; readonly tunables: Tunables }[] = [
      ...RULE_SETS,
      { name: "S4S", tunables: S4S_TUNABLES },
      { name: "S4C", tunables: S4C_TUNABLES },
      { name: "S4M", tunables: S4M_TUNABLES },
      { name: "T", tunables: T_TUNABLES },
      { name: "S5", tunables: S5_TUNABLES },
      { name: "S5S", tunables: S5S_TUNABLES },
      { name: "S5L", tunables: S5L_TUNABLES },
    ];
    let throwaways = 0;
    for (const { name, tunables } of before) {
      for (const [, build] of PASS_FIXTURES) {
        for (let i = 0; i < 10; i++) {
          const { state, calls } = build();
          for (const { event } of simulatePassPlay(state, callsUnder(tunables, state, calls), `vocab-none-s6-${i}`, tunables).events) {
            if (event.type === "THROWAWAY") {
              throwaways += 1;
              expect(event.payload.cause, name).not.toBe("OUT_OF_POCKET");
              expect(Object.keys(event.payload), name).not.toContain("outsideTackleBox");
            }
            if (event.type === "QB_DECISION") expect(Object.keys(event.payload), name).not.toContain("direction");
            if (event.type === "CHECK") expect(event.payload.checkKind, name).not.toBe("scramble_drill");
          }
        }
      }
    }
    expect(throwaways).toBeGreaterThan(0);
  });

  /**
   * The whole step, every part on with the recommended answers, on the stream: the only decision word
   * P11 adds is still
   * `keys:QB_DECISION:choice,direction`, on SCRAMBLE and HOLD; the deadline's decision, after the
   * pick's `:deadline` CHECK, carries none, whether it is the run (SCRAMBLE) or the throwaway; and
   * the throwaway's and the drill's words are the petitions' key orders (P9, P10, P12).
   */
  it("the whole step: the deadline's SCRAMBLE and THROWAWAY carry no direction; the new words are the petitions'", () => {
    const shapes = [[S5_TUNABLES, true], [S5S_TUNABLES, false], [S5L_TUNABLES, false], [onCleanBench(S5S_TUNABLES), false]] as const;
    const words = new Set<string>();
    const afterPick: Record<string, number> = {};
    for (const [tunables, picture] of shapes) {
      for (const [fixture, build] of PASS_FIXTURES) {
        for (let i = 0; i < 20; i++) {
          const { state, calls } = build();
          const { events } = playS6(state, picture ? withPicture(state, calls) : calls, `vocabulary-s6-whole-${fixture}-${i}`, withOuts(tunables, OUTS_FILED));
          for (const [k, e] of events.entries()) {
            const { event } = e;
            if (event.type === "QB_DECISION" && "direction" in event.payload) {
              words.add(`keys:QB_DECISION:${Object.keys(event.payload).join(",")}`);
              expect(["SCRAMBLE", "HOLD"]).toContain(event.payload.choice);
            }
            if (event.type === "THROWAWAY") words.add(`keys:THROWAWAY:${event.payload.cause}:${Object.keys(event.payload).join(",")}`);
            if (event.type === "CHECK" && event.payload.checkKind === "scramble_drill") words.add(`keys:CHECK:scramble_drill:${Object.keys(event.payload).join(",")}`);
            const label = event.type === "CHECK" ? (event.payload.roll?.rngLabel ?? "") : "";
            if (!label.endsWith(":deadline")) continue;
            const decision = events.slice(k + 1).find((x) => x.event.type === "QB_DECISION");
            if (decision?.event.type !== "QB_DECISION") throw new Error(`${fixture} ${i}: a pick with no decision after it`);
            expect("direction" in decision.event.payload, `${fixture} ${i}`).toBe(false);
            expect(tickOfEvent(decision), `${fixture} ${i}`).toBe(tickOfEvent(e));
            afterPick[decision.event.payload.choice] = (afterPick[decision.event.payload.choice] ?? 0) + 1;
          }
        }
      }
    }
    expect([...words].sort()).toEqual([
      "keys:CHECK:scramble_drill:checkKind,actors,roll,tier,margin,testsAttrs,target,band,rollRef",
      "keys:QB_DECISION:choice,direction",
      "keys:THROWAWAY:CLOCK_EXPIRED:cause,outsideTackleBox",
      "keys:THROWAWAY:OUT_OF_POCKET:cause,rollRef,outsideTackleBox",
      "keys:THROWAWAY:POCKET_DURESS:cause,rollRef,outsideTackleBox",
    ]);
    expect(Object.keys(afterPick).sort()).toEqual(["SCRAMBLE", "THROWAWAY"]);
    expect(afterPick["SCRAMBLE"]).toBeGreaterThan(5);
    expect(afterPick["THROWAWAY"]).toBeGreaterThan(5);
  });
});

/**
 * ADR-089 step 7, the first half (plan §2.11, "the word list gains the new words"; the half-checks stage): under
 * J0's and J10's trees (each on the shape-S test tree, S7W, which reads the INTERIOR lane, and on H0's) and J10's block
 * at a one-roll target of 100, each against itself without the sight block (on three times the seeds, so a word an
 * earlier step writes rarely is in it), the stream's new words are the first half's own and no others: the dodge's two
 * bands on its arrival contest (2.4, QB_DODGES and RUSHER_CONNECTS) and a live hit's `seen` false (2.2, a man the
 * quarterback's sight had not registered). A blocked man's hit unseen is step 6's word (P21's UNSEEN_IF_UNREGISTERED
 * leaf), so J0's base, which keeps that leaf, writes it too. The stand-ins' words, the `pocket_sense` CHECK (P13) and
 * the SIDESTEP and SLIDE_POCKET decisions (P14, P15), reach the recorder only while their flags are false.
 */
describe("ADR-089 step 7, the first half: the stream's new words, and the stand-ins' kept in the recorder", () => {
  it("under J0's and J10's trees and J10's block at target 100, every word of the stream is its base's or one of the first half's, each drawn; pocket_sense, SIDESTEP and SLIDE_POCKET reach the recorder only", () => {
    const words = (events: readonly MatchEventEnvelope[], into: Set<string>): void => {
      for (const { event } of events) {
        into.add(`type:${event.type}`);
        into.add(`keys:${event.type}:${Object.keys(event.payload as object).join(",")}`);
        if (event.type === "CHECK") into.add(`check:${event.payload.checkKind}`);
        if (event.type === "CHECK" && event.payload.band !== undefined) into.add(`band:${event.payload.checkKind}:${event.payload.band}`);
        if (event.type === "QB_DECISION") into.add(`choice:${event.payload.choice}`);
        if (event.type === "THROWAWAY") into.add(`cause:${event.payload.cause}`);
        if (event.type === "POCKET_STATUS") into.add(`status:${event.payload.status}`);
        if (event.type === "RUSH_THREAT") into.add(`threat:${event.payload.state}:${event.payload.origin}`);
        if (event.type === "QB_HIT" && event.payload.seen !== undefined) into.add(`seen:${event.payload.seen}:${event.payload.approach === "BLOCKED" ? "blocked" : "live"}`);
      }
    };
    const FIRST_HALF = ["band:arrival_contest:QB_DODGES", "band:arrival_contest:RUSHER_CONNECTS", "seen:false:live"] as const;
    // Each tree against itself without the sight block (J0's and J10's keep their outs block, J10's J0's since ruling
    // G, the blocked catcher unseen when unregistered: that leaf's `seen` false on a blocked man's hit is step 6's
    // word, P21, so it is its base's). J10's
    // block at a one-roll target of 100 (CHOSEN, as the one roll's own tests play it) leaves men unregistered at
    // contact, so a live hit's `seen` false is drawn.
    const trees = [
      ["J0", J0_TUNABLES, withOuts(S7W_TUNABLES, OUTS_UNSEEN), false],
      ["J0's block on H0's tree", withStep7(withOuts(S7_TUNABLES, OUTS_UNSEEN), { sight: SIGHT_FILED }), withOuts(S7_TUNABLES, OUTS_UNSEEN), true],
      ["J10", J10_TUNABLES, withOuts(S7W_TUNABLES, OUTS_UNSEEN), false],
      ["J10 on H0's tree", J10_H0_TUNABLES, withOuts(S7_TUNABLES, OUTS_UNSEEN), true],
      ["J10's block at target 100", withStep7(withOuts(S7W_TUNABLES, OUTS_UNSEEN), { sight: { ...SIGHT_J10, registration: { ...ONE_ROLL_FILED, target: 100 } } }), withOuts(S7W_TUNABLES, OUTS_UNSEEN), false],
    ] as const;
    const fresh = new Set<string>();
    const recorded = new Set<string>();
    for (const [name, tunables, without, picture] of trees) {
      const base = new Set<string>();
      const arm = new Set<string>();
      for (const [fixture, build] of PASS_FIXTURES) {
        for (let i = 0; i < 20; i++) {
          const { state, calls } = build();
          const declared = withDeclaredAlignments(state, picture ? withPicture(state, calls) : calls, tunables);
          const play = playS7(state, declared, `vocabulary-s7-${fixture}-${i}`, tunables);
          words(play.events, arm);
          for (const r of play.records) recorded.add(r.kind === "pocketSense" ? `check:${r.payload.checkKind}` : r.kind === "decision" ? `choice:${r.payload.choice}` : `feel:${r.kind}`);
        }
        // The base on three times the seeds, so a word an earlier step writes rarely (a contested catch's band) is in it.
        for (let i = 0; i < 60; i++) {
          const { state, calls } = build();
          const declared = withDeclaredAlignments(state, picture ? withPicture(state, calls) : calls, without);
          words(playS7(state, declared, `vocabulary-s7-${fixture}-${i}`, without).events, base);
        }
      }
      for (const w of [...arm].filter((x) => !base.has(x))) {
        expect(FIRST_HALF as readonly string[], `${name}: ${w}`).toContain(w);
        fresh.add(w);
      }
      for (const w of ["check:pocket_sense", "choice:SIDESTEP", "choice:SLIDE_POCKET"]) expect(arm.has(w) || base.has(w), `${name}: ${w}`).toBe(false);
    }
    // MEASURED on these seeds at 376928a: the stream's words over each tree's base, taken together, are exactly these
    // three; the dodge's two bands on every tree, and a live hit unseen only at target 100 (at the fixtures' stand-in
    // target, TEST_LOOK_TARGET 36, no live hit on these seeds was unseen).
    expect([...fresh].sort()).toEqual([...FIRST_HALF].sort());
    expect([...recorded].sort()).toEqual(["check:pocket_sense", "choice:SIDESTEP", "choice:SLIDE_POCKET"]);
  });
});

/**
 * ADR-089 step 7, the second half (plan §2.11, "the word list gains the new words"; the feel-checks stage): JF on the
 * shape-S test tree, JF under COUNT and JF's block on H0's tree, each against its tree's J0 (the tree a feel block is
 * added to: one without the sight block is refused; the base on three times the seeds), at rest and with the device
 * above on (a wrong throwaway at each hemmed-in pick): every word of the stream is its base's or one of the second
 * half's, the grounding call's (P23): its FOUL, the officials' `official_sees` CHECK, the defense's PENALTY_OPTION and
 * the PENALTY, each drawn under CALL with the device on and none under COUNT. His guess and the box feel (2.12, 2.13)
 * write no word of the stream: their `pocket_feel` and `box_feel` CHECKs (P22) reach the recorder only while P22's flag
 * is false, each drawn on each tree; the hemmed-in pick (2.14) writes the stream's words of today (a `pocket_movement`
 * CHECK, and its options' THROWAWAY, SCRAMBLE, drill reps and THROW).
 */
describe("ADR-089 step 7, the second half: the stream's new words are the grounding call's, and the stand-ins' kept in the recorder", () => {
  const words = (events: readonly MatchEventEnvelope[], into: Set<string>): void => {
    for (const { event } of events) {
      into.add(`type:${event.type}`);
      into.add(`keys:${event.type}:${Object.keys(event.payload as object).join(",")}`);
      if (event.type === "CHECK") into.add(`check:${event.payload.checkKind}`);
      if (event.type === "CHECK" && event.payload.band !== undefined) into.add(`band:${event.payload.checkKind}:${event.payload.band}`);
      if (event.type === "QB_DECISION") into.add(`choice:${event.payload.choice}`);
      if (event.type === "THROWAWAY") into.add(`cause:${event.payload.cause}`);
      if (event.type === "POCKET_STATUS") into.add(`status:${event.payload.status}`);
      // A threat's state and its origin are two words, each the contract's: a pair the base did not happen to draw on
      // these seeds (a DELAYED threat on a man whose pickup was lost, once a play parts from its base after his guess)
      // is no new word.
      if (event.type === "RUSH_THREAT") into.add(`threat:${event.payload.state}`).add(`origin:${event.payload.origin}`);
      if (event.type === "QB_HIT" && event.payload.seen !== undefined) into.add(`seen:${event.payload.seen}:${event.payload.approach === "BLOCKED" ? "blocked" : "live"}`);
      // A FOUL's `flagged` and a PENALTY's `freePlay` are words by the `seen` precedent above, and a decision's choice
      // beside its kind (R24 iso-1); the authority (a fixed literal) and the enforcement's nested values are no word here.
      if (event.type === "FOUL") into.add(`foul:${event.payload.kind}:${event.payload.when}`).add(`flagged:${event.payload.flagged}`);
      if (event.type === "PENALTY") into.add(`penalty:${event.payload.kind}:${event.payload.outcome}`).add(`freePlay:${event.payload.freePlay}`);
      if (event.type === "COACH_DECISION") into.add(`decision:${event.payload.kind}`).add(`decision:${event.payload.kind}:${event.payload.choice}`);
    }
  };
  /**
   * The grounding call's words (P23): its FOUL (intentional grounding, during the play, flagged), the officials' CHECK
   * (no band; its keys end with rollRef, naming the hemmed-in pick's CHECK), the defense's PENALTY_OPTION (its choice
   * ACCEPT) and the PENALTY (no free play), each with its keys. The rulebook takes every grounding flag (plan §2.15, an
   * accept beats DECLINE), so a call without an enforcement is a FOUL the officials do not flag (`flagged:false`, with
   * no PENALTY_OPTION and no PENALTY; none on these seeds). ACCEPT_NO_RUNOFF is a choice the defense has only after the
   * two-minute warning, on a down snapped at 2:00 or less in the second or fourth period or overtime, which no play here
   * is (the officials' context a play is handed by default is the first period's): it is held by value in
   * `pocketGrounding.test.ts` (clock-2, :606-641), as ACCEPT is on every flagged forced play there (:448). MEASURED on
   * these seeds (2026-12-06, step7/build/logs/engine-docs/commitB/measure/iso-1-words/measure.log:10): with the device
   * on, the words over each J0 under JF and under JF's block on H0's tree are these fourteen, the choice ACCEPT's,
   * `flagged:true` and `freePlay:false` among them.
   */
  const CALL_WORDS = [
    "check:official_sees",
    "decision:PENALTY_OPTION",
    "decision:PENALTY_OPTION:ACCEPT",
    "flagged:true",
    "foul:INTENTIONAL_GROUNDING:DURING_PLAY",
    "freePlay:false",
    "keys:CHECK:checkKind,actors,roll,tier,margin,testsAttrs,target,rollRef",
    "keys:COACH_DECISION:kind,rollRef,authority,team,choice",
    "keys:FOUL:kind,player,team,when,yardLine,rollRef,flagged",
    "keys:PENALTY:kind,player,team,rollRef,freePlay,outcome,enforcement",
    "penalty:INTENTIONAL_GROUNDING:ENFORCED",
    "type:COACH_DECISION",
    "type:FOUL",
    "type:PENALTY",
  ] as const;
  /** Each feel tree, its J0, and whether it carries the call. */
  const H0_J0 = withStep7(withOuts(S7_TUNABLES, OUTS_UNSEEN), { sight: SIGHT_FILED });
  const trees = [
    ["JF", JF_TUNABLES, J0_TUNABLES, false, true],
    ["JF under COUNT", withStep7(J0_TUNABLES, { feel: { ...FEEL_FILED, grounding: "COUNT" } }), J0_TUNABLES, false, false],
    ["JF's block on H0's tree", withStep7(H0_J0, { feel: FEEL_FILED }), H0_J0, true, true],
  ] as const;

  it("under JF, JF under COUNT and JF's block on H0's tree, at rest and with a wrong throwaway forced, every word of the stream is its J0's or the grounding call's, each drawn under the call and none under COUNT; pocket_feel and box_feel reach the recorder only, each on each tree", { timeout: 600_000 }, () => {
    const fresh = new Map<string, Set<string>>();
    const recorded = new Map<string, Set<string>>();
    try {
      for (const forced of [false, true]) {
        for (const [name, tunables, base, picture, call] of trees) {
          const key = `${name}${forced ? ", forced" : ""}`;
          const baseWords = new Set<string>();
          const arm = new Set<string>();
          const kept = new Set<string>();
          for (const [fixture, build] of PASS_FIXTURES) {
            for (let i = 0; i < 20; i++) {
              const { state, calls } = build();
              const declared = withDeclaredAlignments(state, picture ? withPicture(state, calls) : calls, tunables);
              D.on = forced;
              D.armed = false;
              const play = playS7(state, declared, `vocabulary-s7-feel-${fixture}-${i}`, tunables);
              D.on = false;
              D.armed = false;
              words(play.events, arm);
              for (const r of play.records) kept.add(r.kind === "decision" ? `choice:${r.payload.choice}` : `check:${r.payload.checkKind}`);
            }
            // The base on three times the seeds, so a word an earlier step writes rarely is in it.
            for (let i = 0; i < 60; i++) {
              const { state, calls } = build();
              const declared = withDeclaredAlignments(state, picture ? withPicture(state, calls) : calls, base);
              words(playS7(state, declared, `vocabulary-s7-feel-${fixture}-${i}`, base).events, baseWords);
            }
          }
          fresh.set(key, new Set([...arm].filter((w) => !baseWords.has(w))));
          recorded.set(key, kept);
          // The stand-ins' kinds never reach the stream.
          for (const w of ["check:pocket_feel", "check:box_feel"]) expect(arm.has(w) || baseWords.has(w), `${key}: ${w}`).toBe(false);
        }
      }
    } finally {
      D.on = false;
      D.armed = false;
    }
    console.log(`second-half words: ${[...fresh].map(([k, v]) => `${k}: [${[...v].sort().join(" ")}]`).join("; ")}`);
    console.log(`second-half records: ${[...recorded].map(([k, v]) => `${k}: [${[...v].sort().join(" ")}]`).join("; ")}`);
    for (const [key, over] of fresh) {
      const call = trees.find(([name]) => key.startsWith(name) && (key === name || key === `${name}, forced`))![4];
      for (const w of over) {
        expect(CALL_WORDS as readonly string[], `${key}: ${w}`).toContain(w);
        expect(call, `${key}: ${w}`).toBe(true);
      }
    }
    // MEASURED on these seeds (2026-12-06, step7/build/logs/part-feel-checks/measure/words-3/measure.log, its first two
    // printed lines, before R24 iso-1 added three words; again with them, step7/build/logs/engine-docs/commitB/measure/
    // iso-1-words/measure.log:10-11): at rest no word over each tree's J0; with the device on, the fourteen above under
    // JF and under JF's block on H0's tree, none under COUNT; `box_feel` and `pocket_feel` in the recorder on each tree,
    // at rest and forced.
    for (const [name, , , , call] of trees) {
      // With the device on, each of the call's words is drawn under CALL; at rest none is drawn on these seeds.
      expect([...(fresh.get(`${name}, forced`) ?? [])].sort(), name).toEqual(call ? [...CALL_WORDS].sort() : []);
      expect([...(fresh.get(name) ?? [])].sort(), name).toEqual([]);
      for (const forced of ["", ", forced"]) {
        const kept = recorded.get(`${name}${forced}`) ?? new Set<string>();
        for (const w of ["check:pocket_feel", "check:box_feel"]) expect(kept.has(w), `${name}${forced}: ${w}`).toBe(true);
      }
    }
  });

  it("PresnapEmission still excludes the kinds that happen only at or after the snap, the second half's pocket_feel and box_feel among them, and this half adds no kind to the list (type-level, and in the second half's plays)", () => {
    // A record of the excluded kinds compiles only when it names each one exactly: a kind added to the exclusion, or one
    // let back in, fails the build (`tsconfig.test.json`).
    type Excluded = Exclude<CheckKind, PresnapEmission["kind"]>;
    const excluded: Record<Excluded, true> = {
      penalty_check: true,
      official_sees: true,
      phantom_flag: true,
      arrival_contest: true,
      scramble_drill: true,
      pocket_sense: true,
      pocket_feel: true,
      box_feel: true,
    };
    // @ts-expect-error his guess for a man happens at or after the snap, never on a pre-snap read (P22)
    const guess: PresnapEmission["kind"] = "pocket_feel";
    // @ts-expect-error his feel for the tackle box happens at or after the snap, never on a pre-snap read (P22)
    const box: PresnapEmission["kind"] = "box_feel";
    // @ts-expect-error the officials' roll names the CHECK it judges, never a pre-snap read (P23)
    const officials: PresnapEmission["kind"] = "official_sees";
    expect(Object.keys(excluded).sort()).toEqual(["arrival_contest", "box_feel", "official_sees", "penalty_check", "phantom_flag", "pocket_feel", "pocket_sense", "scramble_drill"]);
    expect([guess, box, officials]).toEqual(["pocket_feel", "box_feel", "official_sees"]);
    // In the second half's plays, the device on, every pre-snap read is of a kind the emission allows, and every kind
    // the half writes at or after the snap (the recorder's and the officials' CHECK) is one it excludes.
    const presnap = new Set<string>();
    const written = new Set<string>();
    try {
      for (const [, tunables, , picture] of trees) {
        for (const [fixture, build] of PASS_FIXTURES) {
          for (let i = 0; i < 8; i++) {
            const { state, calls } = build();
            const declared = withDeclaredAlignments(state, picture ? withPicture(state, calls) : calls, tunables);
            D.on = true;
            D.armed = false;
            const play = playS7(state, declared, `vocabulary-s7-presnap-${fixture}-${i}`, tunables);
            D.on = false;
            for (const { event } of play.events) {
              if (event.type === "PRESNAP_READ") presnap.add(event.payload.kind);
              if (event.type === "CHECK" && event.payload.checkKind === "official_sees") written.add(event.payload.checkKind);
            }
            for (const r of play.records) if (r.kind !== "decision") written.add(r.payload.checkKind);
          }
        }
      }
    } finally {
      D.on = false;
      D.armed = false;
    }
    expect(presnap.size).toBeGreaterThan(0);
    for (const k of presnap) expect(k in excluded, k).toBe(false);
    for (const k of written) expect(k in excluded, k).toBe(true);
    console.log(`second-half pre-snap kinds: [${[...presnap].sort().join(" ")}]; written at or after the snap: [${[...written].sort().join(" ")}]`);
    // MEASURED on these seeds (2026-12-06, step7/build/logs/part-feel-checks/measure/words-3/measure.log, its third
    // printed line): one pre-snap kind, blitz_recognition; written at or after the snap, box_feel, official_sees,
    // pocket_feel and pocket_sense.
    expect([...written].sort()).toEqual(expect.arrayContaining(["box_feel", "official_sees", "pocket_feel", "pocket_sense"]));
  });
});

/**
 * ADR-089 P27 (the distance build): `POCKET_PLACES` is written only under rules that carry the places, which `pocketRulesUnder`
 * refuses until P27 is lifted; every other tree's word list is what it was (the frames' own suite is `placesFrames.test.ts`).
 */
describe("ADR-089 P27: the POCKET_PLACES word reaches no tree without the places", () => {
  it("under the default tree and the step-7 trees on shape S, no stream carries it", () => {
    const seen = new Set<string>();
    for (const tunables of [TUNABLES, S7W_TUNABLES, J0_TUNABLES]) {
      for (const [fixture, build] of PASS_FIXTURES) {
        for (let i = 0; i < 4; i++) {
          const { state, calls } = build();
          const declared = tunables === TUNABLES ? calls : withDeclaredAlignments(state, calls, tunables);
          const events = tunables === TUNABLES ? simulatePassPlay(state, declared, `vocabulary-p27-${fixture}-${i}`, tunables).events : playS7(state, declared, `vocabulary-p27-${fixture}-${i}`, tunables).events;
          for (const { event } of events) seen.add(event.type);
        }
      }
    }
    expect(seen.has("POCKET_STATUS")).toBe(true);
    expect([...seen].filter((t) => t === "POCKET_PLACES")).toEqual([]);
  });
});
