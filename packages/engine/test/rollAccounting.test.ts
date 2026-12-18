/**
 * ADR-004 — a roll is recorded exactly once, in a CHECK or a PRESNAP_READ.
 *
 * These are the mechanical enforcement of the rule. Convention ("count from one
 * or the other") does not survive four domains and a year of development, and
 * the failure mode is invisible: every individual event stays well-formed and
 * only aggregates are wrong.
 *
 * R7 — THIS FILE IS THE WHOLE OF THAT ENFORCEMENT. It used to drive only
 * `simulatePassPlay`, with a second, weaker copy inside `runPlay.test.ts` that
 * swept only the ZONE scheme; a GAP stream was therefore never checked for
 * duplicate roll labels by anything. One rule, one file, both entry points, both
 * schemes.
 */
import { describe, expect, it, vi } from "vitest";

// ADR-089 step 3 (R-4): a pass-through spy, so the pairing below reads which men the play made late
// blocks. Nothing else is changed; under every other rule set the pass is never called.
vi.mock("../src/sim/freeRunTiming.js", async (importOriginal) => {
  const real = await importOriginal<typeof import("../src/sim/freeRunTiming.js")>();
  return { ...real, timeFreeRunners: vi.fn(real.timeFreeRunners) };
});

// ADR-089 step 5a (R-4): pass-through spies, so the checklist's pairing reads the ticks on which the
// clean-expiry predicate held. Nothing is changed; no rule set before s5 calls the module.
vi.mock("../src/sim/cleanPocket.js", async (importOriginal) => {
  const real = await importOriginal<typeof import("../src/sim/cleanPocket.js")>();
  return { ...real, mustDecideNow: vi.fn(real.mustDecideNow), cleanExpiry: vi.fn(real.cleanExpiry) };
});

// ADR-089 step 6 (R-4): pass-through spies, so each part's pairing reads the tick on which the part
// first acts. Nothing is changed; no rule set before s6 calls the module.
vi.mock("../src/sim/outs.js", async (importOriginal) => {
  const real = await importOriginal<typeof import("../src/sim/outs.js")>();
  return { ...real, throwawayLegalInPocket: vi.fn(real.throwawayLegalInPocket) };
});

import { createRng, playerId } from "@ff/contracts";
import type { MatchEvent, MatchEventEnvelope, RollDetail, Rng } from "@ff/contracts";
import { defaultPlayCaller, simulateGame, simulatePassPlay, simulateRunPlay } from "../src/index.js";
import { resolveLateTickL } from "../src/resolve/lateBlock.js";
import { timeFreeRunners } from "../src/sim/freeRunTiming.js";
import { buildGameFixture } from "./gameFixtures.js";
import { DEFAULT_TUNABLES, applyTunablePatch } from "../src/tunables.js";
import type { Tunables } from "../src/tunables.js";
import { CONTACT_FILED, MOTION_FILED, todaysLine, withStep4 } from "./step4Fixtures.js";
import {
  LATE_BLOCK_FILED,
  PASS_FIXTURES,
  RULE_SETS,
  S2L8_TUNABLES,
  S2_TUNABLES,
  S3L8_TUNABLES,
  S3_TUNABLES,
  STEP1_RULE_SET_NAMES,
  stamp,
  isShapeS,
  pocketTicks,
  tickOf,
} from "./pocketTunables.js";
import { callsUnder, frontWithPicture, needsPicture, withLineUp, withPicture } from "./snapFixtures.js";
import { mustActThreat } from "../src/resolve/pocket.js";
import { cleanExpiry, mustDecideNow } from "../src/sim/cleanPocket.js";
import { timeBudgetSeconds } from "../src/resolve/qbRead.js";
import { S4_TUNABLES } from "./step4Fixtures.js";
import { CLEAN_POCKET_FILED, DROP_FLOOR_FILED, S5L_TUNABLES, S5S_TUNABLES, S5_TUNABLES, cleanParts, onCleanBench, restampS5, withCleanPocket } from "./step5Fixtures.js";
import { throwawayLegalInPocket } from "../src/sim/outs.js";
import { boxFeelAt } from "../src/sim/feel.js";
import type { FeelTunables, LooksRegistration, OutsTunables } from "../src/tunables.js";
import { OUTS_FILED, outsParts, playS6, withOuts } from "./step6Fixtures.js";
import type { Step6Play } from "./step6Fixtures.js";
import {
  ALARM_TABLES_J2,
  ALARM_TABLES_J2S,
  CONTACT_CHOICE_FILED,
  FEEL_CURVE,
  FEEL_FILED,
  FEEL_GUESS,
  FEEL_GUESS_HALF,
  FIRST_LOOK,
  HEMMED_FILED,
  J0_TUNABLES,
  J1_TUNABLES,
  J2RWW_TUNABLES,
  J2RW_TUNABLES,
  J2SW_TUNABLES,
  J2S_TUNABLES,
  J2W_TUNABLES,
  J2_TUNABLES,
  J3W_TUNABLES,
  J3_TUNABLES,
  J4W_TUNABLES,
  J4_TUNABLES,
  J5W_TUNABLES,
  J5_TUNABLES,
  J6W_TUNABLES,
  J6_TUNABLES,
  J7W_TUNABLES,
  J7_TUNABLES,
  J10_H0_TUNABLES,
  J10_TUNABLES,
  JF1_TUNABLES,
  JF_TUNABLES,
  LOOKS_FILED,
  ONE_ROLL_FILED,
  OUTS_UNSEEN,
  S7W_TUNABLES,
  S7_TUNABLES,
  SIDESTEP_FILED,
  SIGHT_FILED,
  SIGHT_J0_BUILT,
  SIGHT_J0_BUILT_NO_CHOICE,
  SIGHT_LOOKS,
  SIGHT_LOOKS_SLIDE,
  SIGHT_LOOKS_STEP_UP,
  SIGHT_ONE_ROLL,
  STEP_UP_SIZING_FILED,
  playS7,
  withDeclaredAlignments,
  withQbRatings,
  withStep7,
  withoutTraitBudget,
} from "./step7Fixtures.js";
import type { Step7Play } from "./step7Fixtures.js";
import {
  RUN_SCHEMES,
  buildDeflectionScenario,
  buildLopsidedRushScenario,
  buildRunScenario,
  buildScenario,
  buildScramblerScenario,
} from "./fixtures.js";

/**
 * Every RollDetail anywhere in the stream, with the event that carried it.
 *
 * The walker has NO exemptions. ADR-009 removed the last one: `TIPPED_BALL`
 * carried two `RollDetail`-typed slots that predated ADR-004, and while the
 * amendment was pending the engine filled them with self-identifying reference
 * stubs that this walker had to skip. Both slots are `rollRef: string` now, so
 * anything RollDetail-shaped anywhere in a payload is a real roll and is
 * counted — which is the property the rule actually wants.
 */
function allRolls(
  events: readonly MatchEventEnvelope[],
): { roll: RollDetail; type: MatchEvent["type"]; seq: number }[] {
  const found: { roll: RollDetail; type: MatchEvent["type"]; seq: number }[] = [];
  const isRoll = (v: unknown): v is RollDetail => {
    if (typeof v !== "object" || v === null) return false;
    const r = v as Record<string, unknown>;
    return (
      typeof r["die"] === "string" &&
      typeof r["raw"] === "number" &&
      typeof r["total"] === "number" &&
      typeof r["rngLabel"] === "string" &&
      Array.isArray(r["modifiers"])
    );
  };
  const walk = (value: unknown, type: MatchEvent["type"], seq: number): void => {
    if (isRoll(value)) {
      found.push({ roll: value, type, seq });
      return;
    }
    if (Array.isArray(value)) {
      for (const item of value) walk(item, type, seq);
      return;
    }
    if (typeof value === "object" && value !== null) {
      for (const item of Object.values(value)) walk(item, type, seq);
    }
  };
  for (const { seq, event } of events) walk(event.payload, event.type, seq);
  return found;
}

describe("ADR-004 roll accounting", () => {
  /**
   * ADR-089 step 1 (S5): the rule suite runs under every rule set, `legacy` first, so the new
   * rolls (`pass_rush_beat`'s uniform) and the new absences (shape S's dieless tick) are counted
   * by the same rule; and once more through `simulateGame`, so `GameEventLog.check` runs under
   * `pocket-1` too.
   */
  for (const { name, tunables } of RULE_SETS) {
  it(`no RollDetail appears twice in one play's event stream (${name})`, () => {
    // The scrambler fixture is here so the §7.2 movement roll and the §8.8
    // escape roll are covered too: ADR-004 has to hold for every roll ADDED,
    // not just the ones that existed when the rule was written.
    const kinds = new Set<string>();
    for (const build of [buildScenario, buildLopsidedRushScenario, buildScramblerScenario]) {
      for (let i = 0; i < 150; i++) {
        const { state, calls } = build();
        const { events } = simulatePassPlay(state, callsUnder(tunables, state, calls), `accounting-${i}`, tunables);
        for (const { event } of events) {
          if (event.type === "CHECK") kinds.add(event.payload.checkKind);
        }
        const rolls = allRolls(events);
        expect(rolls.length).toBeGreaterThan(0);

        // rngLabel is the audit key: unique per roll by construction.
        const labels = rolls.map((r) => r.roll.rngLabel);
        expect(new Set(labels).size).toBe(labels.length);

        // ...and belt-and-braces on the whole value, in case a label ever
        // stopped being unique: no identical roll object twice either.
        const serialized = rolls.map((r) => JSON.stringify(r.roll));
        expect(new Set(serialized).size).toBe(serialized.length);
      }
    }
    // ...and prove the new rolls were actually in the sample, so this test
    // cannot silently stop covering them. (Under `pocket-1` the move branch is
    // reached less often, and its coverage is legacy's to prove; each rule set
    // proves its own rolls below.)
    if (name === "legacy") {
      expect(kinds).toContain("pocket_movement");
      expect(kinds).toContain("scramble");
      // §8.1's anticipation roll — its own CheckKind as of ADR-008 part B.
      expect(kinds).toContain("anticipation");
    }
    expect(kinds).toContain("pass_rush_rep");
    expect(kinds).toContain("pass_rush_tick");
    // ADR-089 P2: shape S's beat is a roll like any other, and only shape S draws it.
    if (isShapeS(name)) expect(kinds).toContain("pass_rush_beat");
    else expect(kinds).not.toContain("pass_rush_beat");
  });

  it(`no RollDetail appears twice in a whole game (${name})`, () => {
    const fixture = buildGameFixture({ seed: `accounting-game-${name}` });
    // ADR-089 step 3: under an s3 bundle every pass play needs the snap picture, drawn by the callers.
    const inputs = needsPicture(tunables)
      ? { ...fixture.inputs, callers: { home: withLineUp(fixture.inputs.callers.home), away: withLineUp(fixture.inputs.callers.away) } }
      : fixture.inputs;
    const { events } = simulateGame(fixture.state, inputs, fixture.seed, tunables);
    const kinds = new Set<string>();
    const byPlay = new Map<string, MatchEventEnvelope[]>();
    for (const envelope of events) {
      if (envelope.event.type === "CHECK") kinds.add(envelope.event.payload.checkKind);
      const play = String((envelope.event as { playId?: unknown }).playId ?? "game");
      const list = byPlay.get(play) ?? [];
      list.push(envelope);
      byPlay.set(play, list);
    }
    // One label once, game-wide: every fork label carries its play's coordinates.
    const labels = allRolls(events).map((r) => r.roll.rngLabel);
    expect(labels.length).toBeGreaterThan(500);
    expect(new Set(labels).size).toBe(labels.length);
    expect(kinds).toContain("pass_rush_rep");
    if (isShapeS(name)) expect(kinds).toContain("pass_rush_beat");
    else expect(kinds).not.toContain("pass_rush_beat");
    // Under pocket-1 every pass play's PLAY_START names its rules; no other play's does (O20).
    for (const { event } of events) {
      if (event.type !== "PLAY_START") continue;
      const p = event.payload as { kind?: string; rules?: unknown };
      expect("rules" in p).toBe(name !== "legacy" && p.kind === "PASS_PLAY_V1");
    }
  });
  }

  /**
   * ADR-089 step 1 — THE LEGACY SWEEP (S5): over every pass-play fixture under `legacy`, every
   * CHECK carries a roll, and every `pass_rush_tick` carries its two jitter dice. A dieless tick
   * exists only under shape S.
   */
  it("legacy: every CHECK carries a roll, and every pass_rush_tick both jitter dice", () => {
    let ticks = 0;
    for (const [fixture, build] of PASS_FIXTURES) {
      for (let i = 0; i < 30; i++) {
        const { state, calls } = build();
        const { events } = simulatePassPlay(state, calls, `legacy-sweep-${fixture}-${i}`);
        for (const { event } of events) {
          if (event.type !== "CHECK") continue;
          expect(event.payload.roll, `${fixture}: ${event.payload.checkKind}`).toBeDefined();
          expect(event.payload.checkKind).not.toBe("pass_rush_beat");
          if (event.payload.checkKind !== "pass_rush_tick") continue;
          ticks += 1;
          expect(event.payload.opposedRoll).toBeDefined();
          expect(event.payload.roll?.rngLabel.endsWith(":jitter")).toBe(true);
          expect(event.payload.opposedRoll?.rngLabel.endsWith(":jitter")).toBe(true);
          expect(event.payload.roll?.die).toBe("d100");
        }
      }
    }
    expect(ticks).toBeGreaterThan(1000);
  });

  /**
   * ADR-089 step 1 — THE PAIRED RUN (S6, S7): the same `(state, calls, seed)` under the five rule
   * sets, compared on the list of `{ rngLabel, raw }` of every roll whose label is in the play's
   * rush bucket. The rules change what a tick REPORTS, never which dice are thrown:
   *  1. S and S with the window throw the same dice;
   *  2. S throws legacy's rep dice in order, plus exactly one beat after each rep, and nothing else;
   *  3. L5 and L8 throw legacy's dice over the ticks both plays reach, label for label;
   *  4. the rep CHECKs are identical in every field under all five.
   */
  it("pairs the five rule sets roll for roll, on every pass-play fixture", () => {
    type Roll = { readonly rngLabel: string; readonly raw: number; readonly tick: number | undefined; readonly kind: string };
    const rushRolls = (events: readonly MatchEventEnvelope[]): Roll[] =>
      events.flatMap(({ event }) => {
        if (event.type !== "CHECK") return [];
        const p = event.payload;
        const rolls = [p.roll, p.opposedRoll].filter((r): r is RollDetail => r !== undefined);
        return rolls
          .filter((r) => r.rngLabel.includes("/rush/"))
          .map((r) => ({ rngLabel: r.rngLabel, raw: r.raw, tick: event.tick, kind: p.checkKind }));
      });
    const repChecks = (events: readonly MatchEventEnvelope[]): string[] =>
      events.flatMap(({ event }) => (event.type === "CHECK" && event.payload.checkKind === "pass_rush_rep" ? [JSON.stringify(event.payload)] : []));
    const strip = (rolls: readonly Roll[]): { rngLabel: string; raw: number }[] => rolls.map((r) => ({ rngLabel: r.rngLabel, raw: r.raw }));

    let plays = 0;
    let beats = 0;
    let commonTicks = 0;
    for (const [fixture, build] of PASS_FIXTURES) {
      for (let i = 0; i < 150; i++) {
        const seed = `paired-${fixture}-${i}`;
        const run = (n: (typeof RULE_SETS)[number]): readonly MatchEventEnvelope[] => {
          const { state, calls } = build();
          return simulatePassPlay(state, callsUnder(n.tunables, state, calls), seed, n.tunables).events;
        };
        const streams = new Map(RULE_SETS.map((r) => [r.name, run(r)] as const));
        const of = (name: (typeof RULE_SETS)[number]["name"]): readonly MatchEventEnvelope[] => {
          const events = streams.get(name);
          if (events === undefined) throw new Error(name);
          return events;
        };
        plays += 1;
        const legacy = rushRolls(of("legacy"));
        const s = rushRolls(of("S"));
        // (1) the window moves no die.
        expect(strip(rushRolls(of("SW")))).toEqual(strip(s));
        // (2) S: legacy's reps, each followed by its one beat, and nothing else.
        const expectedS: { rngLabel: string; raw: number }[] = [];
        const repsInOrder = legacy.filter((r) => r.kind === "pass_rush_rep");
        for (let k = 0; k < repsInOrder.length; k += 2) {
          const rusher = repsInOrder[k];
          const blocker = repsInOrder[k + 1];
          if (rusher === undefined || blocker === undefined) throw new Error("a rep without both dice");
          const beat = s.find((r) => r.kind === "pass_rush_beat" && r.rngLabel.endsWith(`/beat/${rusher.rngLabel}`));
          if (beat === undefined) throw new Error(`${seed}: no beat for ${rusher.rngLabel}`);
          expect(beat.rngLabel).toBe(`${rusher.rngLabel.slice(0, rusher.rngLabel.indexOf("/rush/") + 6)}beat/${rusher.rngLabel}`);
          expectedS.push(
            { rngLabel: rusher.rngLabel, raw: rusher.raw },
            { rngLabel: blocker.rngLabel, raw: blocker.raw },
            { rngLabel: beat.rngLabel, raw: beat.raw },
          );
          beats += 1;
        }
        expect(strip(s)).toEqual(expectedS);
        expect(s.every((r) => r.kind === "pass_rush_rep" || r.kind === "pass_rush_beat")).toBe(true);
        // (3) L throws legacy's dice on every tick both plays reach.
        for (const l of ["L5", "L8"] as const) {
          const lRolls = rushRolls(of(l));
          const ticksOf = (rolls: readonly Roll[]): Set<number> =>
            new Set(rolls.filter((r) => r.kind === "pass_rush_tick").map((r) => r.tick ?? NaN));
          const legacyTicks = ticksOf(legacy);
          const lTicks = ticksOf(lRolls);
          const both = new Set([...legacyTicks].filter((t) => lTicks.has(t)));
          commonTicks += both.size;
          const onCommon = (rolls: readonly Roll[]): { rngLabel: string; raw: number }[] =>
            strip(rolls.filter((r) => r.kind === "pass_rush_rep" || both.has(r.tick ?? NaN)));
          expect(onCommon(lRolls)).toEqual(onCommon(legacy));
        }
        // (4) the rep CHECKs, field for field.
        const reps = repChecks(of("legacy"));
        for (const { name } of RULE_SETS) expect(repChecks(of(name))).toEqual(reps);
      }
    }
    expect(plays).toBe(PASS_FIXTURES.length * 150);
    expect(beats).toBeGreaterThan(1000);
    expect(commonTicks).toBeGreaterThan(1000);
  });

  /**
   * ADR-089 step 2 — THE PAIRED RUN, CONTINUED (plan §4.5, Q-7): the must-act rule and the narrower
   * counter draw no die and add no label.
   *  5. S2 (per rusher), SWH (step 1's rule at the same horizons) and SW (step 1's bundle) throw the
   *     same rush dice, roll for roll, and the same pre-snap dice; case 4 above already holds the
   *     rep CHECKs field for field under every rule set, these three included;
   *  6. every `pocket_movement` roll under S2 sits on a tick whose published threats have one
   *     within 0.5 s (the movement branch runs on the threat part only);
   *  7. the label families S2 and S2N draw are a subset of those the step-1 rule sets (legacy, S,
   *     SW, L5, L8) draw on the same fixtures and seeds, a family being the label with every tick
   *     and index segment replaced by `#`.
   */
  it("step 2: the must-act rule and the narrower counter draw no die and add no label (pairs 5 to 7)", () => {
    type Roll = { readonly rngLabel: string; readonly raw: number };
    const tunablesOf = (name: string) => {
      const set = RULE_SETS.find((r) => r.name === name);
      if (set === undefined) throw new Error(name);
      return set.tunables;
    };
    const rollsWhere = (events: readonly MatchEventEnvelope[], part: string): Roll[] =>
      allRolls(events)
        .filter((r) => r.roll.rngLabel.includes(part))
        .map((r) => ({ rngLabel: r.roll.rngLabel, raw: r.roll.raw }));
    const family = (label: string): string =>
      label.replace(/(^|[/:])t\d+(\.\d+)?(?=[:/]|$)/g, "$1t#").replace(/:([ra])\d+:/g, ":$1#:");
    const step1Families = new Set<string>();
    const step2Families = new Map<string, Set<string>>([["S2", new Set()], ["S2N", new Set()]]);
    let plays = 0;
    let movementRolls = 0;
    let rushRolls = 0;
    let presnapRolls = 0;
    for (const [fixture, build] of PASS_FIXTURES) {
      for (let i = 0; i < 100; i++) {
        const seed = `paired-s2-${fixture}-${i}`;
        const run = (name: string): readonly MatchEventEnvelope[] => {
          const { state, calls } = build();
          return simulatePassPlay(state, calls, seed, tunablesOf(name)).events;
        };
        const sw = run("SW");
        const swh = run("SWH");
        const s2 = run("S2");
        const s2n = run("S2N");
        plays += 1;
        // (5) the same rush dice and the same pre-snap dice.
        const rush = rollsWhere(sw, "/rush/");
        rushRolls += rush.length;
        expect(rollsWhere(swh, "/rush/")).toEqual(rush);
        expect(rollsWhere(s2, "/rush/")).toEqual(rush);
        const presnap = rollsWhere(sw, "/presnap");
        presnapRolls += presnap.length;
        expect(rollsWhere(swh, "/presnap")).toEqual(presnap);
        expect(rollsWhere(s2, "/presnap")).toEqual(presnap);
        // (6) movement rolls under S2 only on the threat part.
        const s2Tunables = tunablesOf("S2");
        for (const t of pocketTicks(s2)) {
          for (const { event } of t.after) {
            if (event.type !== "CHECK" || event.payload.checkKind !== "pocket_movement") continue;
            movementRolls += 1;
            expect(mustActThreat(s2Tunables, t.minTta, t.minTta), `${seed} at ${t.tick}`).toBe(true);
          }
        }
        // (7) the label families.
        for (const name of STEP1_RULE_SET_NAMES) {
          for (const r of allRolls(name === "SW" ? sw : run(name))) step1Families.add(family(r.roll.rngLabel));
        }
        for (const [name, events] of [["S2", s2], ["S2N", s2n]] as const) {
          for (const r of allRolls(events)) step2Families.get(name)?.add(family(r.roll.rngLabel));
        }
      }
    }
    expect(plays).toBe(PASS_FIXTURES.length * 100);
    expect(rushRolls).toBeGreaterThan(1000);
    expect(presnapRolls).toBeGreaterThan(100);
    expect(movementRolls).toBeGreaterThan(0);
    for (const [name, families] of step2Families) {
      expect(families.size, name).toBeGreaterThan(20);
      expect([...families].filter((f) => !step1Families.has(f)), name).toEqual([]);
    }
  });

  /**
   * ADR-089 step 3 — R-4, ROLL ACCOUNTING AS A PAIRING TEST (plan §6.2; critique 3 B1). C1's shape
   * (`S3_TUNABLES`: S2 with the free-run block, the late block on shape S and the climb lane FRONT)
   * against its base B3's (`S2_TUNABLES`), on every pass fixture and two step-3 fronts with line
   * games, each play's calls carrying the same picture under both:
   *  8. the same pre-snap dice; the same rep and rep-beat dice for every blocked matchup, in order,
   *     and the rep CHECKs field for field;
   *  9. beyond those, exactly one `rush/beat/<pre-snap label>` per late block, its label the
   *     touching CHECK's, and nothing else;
   * 10. no `pass_rush_rep` names a late-blocked man or pairs him with his toucher, and no `:jitter`
   *     label names either of them;
   * 11. the label families C1 draws are B3's plus ONE new family, `rush/beat/<pre-snap label>`
   *     (shape L's are the two `:late` families, read by the shape-L pairing below);
   * 12. no RollDetail twice in a C1 play, nor in a whole game under C1 with a picture on every pass.
   * Shape L's pairing (C14's shape against B5's, P17 in contracts since c340520 and lifted in
   * E4b) follows.
   */
  // R-4's helpers, shared by the shape-S and shape-L pairings.
  type Roll = { readonly rngLabel: string; readonly raw: number; readonly kind: string };
  const rushRolls = (events: readonly MatchEventEnvelope[]): Roll[] =>
    events.flatMap(({ event }) => {
      if (event.type !== "CHECK") return [];
      const p = event.payload;
      return [p.roll, p.opposedRoll]
        .filter((r): r is RollDetail => r !== undefined && r.rngLabel.includes("/rush/"))
        .map((r) => ({ rngLabel: r.rngLabel, raw: r.raw, kind: p.checkKind }));
    });
  const presnapRolls = (events: readonly MatchEventEnvelope[]): { rngLabel: string; raw: number }[] =>
    allRolls(events)
      // A late beat's label names its pre-snap CHECK too; it is the rush bucket's, not counted here.
      .filter((r) => r.roll.rngLabel.includes("/presnap") && !r.roll.rngLabel.includes("/rush/"))
      .map((r) => ({ rngLabel: r.roll.rngLabel, raw: r.roll.raw }));
  const repChecks = (events: readonly MatchEventEnvelope[]): string[] =>
    events.flatMap(({ event }) => (event.type === "CHECK" && event.payload.checkKind === "pass_rush_rep" ? [JSON.stringify(event.payload)] : []));
  const family = (label: string): string =>
    label.replace(/(^|[/:])t\d+(\.\d+)?(?=[:/]|$)/g, "$1t#").replace(/:([ra])\d+:/g, ":$1#:").replace(/\/play:\d+\//g, "/play:#/");
  /** The label families of the two buckets the step-3 blocks draw in (the rush bucket and the pre-snap reads). */
  const lineFamilies = (events: readonly MatchEventEnvelope[]): string[] =>
    allRolls(events)
      .map((r) => r.roll.rngLabel)
      .filter((l) => l.includes("/rush/") || l.includes("/presnap"))
      .map(family);
  /** The men the play made late blocks, by id, read from the timing pass's plans. */
  const lateBlocksOf = (plans: ReturnType<typeof timeFreeRunners>): { rusher: string; toucher: string }[] =>
    plans.flatMap((p) =>
      p.free?.toucher !== undefined && p.free.onClock !== true ? [{ rusher: String(p.rusher.bio.id), toucher: String(p.free.toucher) }] : [],
    );
  type Step3Fixture = readonly [string, () => { state: Parameters<typeof simulatePassPlay>[0]; calls: Parameters<typeof simulatePassPlay>[1] }];
  const step3Fixtures = (): readonly Step3Fixture[] => {
    const dt1 = playerId("dt1");
    const de1 = playerId("de1");
    const blz0 = playerId("blz0");
    return [
      ...PASS_FIXTURES.map(([name, build]) => [name, () => {
        const { state, calls } = build();
        return { state, calls: withPicture(state, calls) };
      }] as const),
      ["front +2, TRIPLE twist", () => {
        const f = frontWithPicture({ extras: 2, stunts: [{ penetrator: dt1, looper: de1, complexity: "TRIPLE" }] });
        return { state: f.scenario.state, calls: f.calls };
      }],
      ["front +2, a blitzer's twist", () => {
        const f = frontWithPicture({ extras: 2, stunts: [{ penetrator: blz0, looper: de1, complexity: "T_E" }] });
        return { state: f.scenario.state, calls: f.calls };
      }],
    ];
  };

  it("step 3: the late block draws one beat per late block and nothing else; the free-run block draws none (R-4)", () => {
    const isLateBeat = (r: Roll): boolean => r.kind === "pass_rush_beat" && /\/rush\/beat\/.*\/presnap\//.test(r.rngLabel);
    const strip = (rolls: readonly Roll[]): { rngLabel: string; raw: number }[] => rolls.map((r) => ({ rngLabel: r.rngLabel, raw: r.raw }));
    const timing = vi.mocked(timeFreeRunners);
    const fixtures = step3Fixtures();
    const baseFamilies = new Set<string>();
    const newFamilies = new Set<string>();
    let plays = 0;
    let lateBlocks = 0;
    let blockedPlays = 0;
    for (const [fixture, build] of fixtures) {
      for (let i = 0; i < 100; i++) {
        const seed = `paired-s3-${fixture}-${i}`;
        const { state, calls } = build();
        const b3 = simulatePassPlay(state, calls, seed, S2_TUNABLES).events;
        timing.mockClear();
        const c1 = simulatePassPlay(state, calls, seed, S3_TUNABLES).events;
        expect(timing).toHaveBeenCalledTimes(1);
        const plans = timing.mock.results[0]?.type === "return" ? (timing.mock.results[0].value as ReturnType<typeof timeFreeRunners>) : [];
        const late = lateBlocksOf(plans);
        plays += 1;
        lateBlocks += late.length;
        // (8) the same pre-snap dice.
        expect(presnapRolls(c1)).toEqual(presnapRolls(b3));
        const c1Rush = rushRolls(c1);
        const b3Rush = rushRolls(b3);
        const lateBeats = c1Rush.filter(isLateBeat);
        const rest = c1Rush.filter((r) => !isLateBeat(r));
        // (8) the rep and rep-beat dice, in order, and the rep CHECKs field for field. (A rep is
        // drawn on its matchup's first line-battle tick, which both plays reach on every fixture
        // and seed here.)
        expect(rest.every((r) => r.kind === "pass_rush_rep" || r.kind === "pass_rush_beat")).toBe(true);
        expect(strip(rest)).toEqual(strip(b3Rush));
        expect(repChecks(c1)).toEqual(repChecks(b3));
        if (b3Rush.length > 0) blockedPlays += 1;
        // (9) one late beat per late block, naming its touching CHECK, a pre-snap roll of the play.
        expect(lateBeats).toHaveLength(late.length);
        const presnapLabels = new Set(presnapRolls(c1).map((r) => r.rngLabel));
        for (const beat of lateBeats) {
          const touching = beat.rngLabel.slice(beat.rngLabel.indexOf("/rush/beat/") + "/rush/beat/".length);
          expect(presnapLabels.has(touching), `${seed}: ${touching}`).toBe(true);
        }
        expect(new Set(lateBeats.map((r) => r.rngLabel)).size).toBe(lateBeats.length);
        // (10) no rep and no jitter for a late-blocked man or his toucher.
        for (const { rusher, toucher } of late) {
          for (const { event } of c1) {
            if (event.type !== "CHECK") continue;
            const p = event.payload;
            if (p.checkKind === "pass_rush_rep") {
              expect(p.actors.map(String)).not.toContain(rusher);
              expect(p.actors.map(String)).not.toEqual([rusher, toucher]);
            }
            for (const r of [p.roll, p.opposedRoll]) {
              if (r === undefined) continue;
              expect(r.rngLabel.endsWith(`/${rusher}:jitter`) || r.rngLabel.endsWith(`/${toucher}:jitter`)).toBe(false);
              expect(r.rngLabel.includes(`/${rusher}:rep/`)).toBe(false);
            }
          }
        }
        // (11) the label families of the two buckets the step-3 blocks draw in (the rush bucket and
        // the pre-snap reads). A carrier's or a tackle's labels name the zone and the man the play
        // happened to reach, so a play that goes elsewhere draws a family the other did not; those
        // buckets are left to (12).
        for (const f of lineFamilies(b3)) baseFamilies.add(f);
        for (const f of lineFamilies(c1)) newFamilies.add(f);
        // (12) no RollDetail twice in the play.
        const labels = allRolls(c1).map((r) => r.roll.rngLabel);
        expect(new Set(labels).size).toBe(labels.length);
      }
    }
    expect(plays).toBe(fixtures.length * 100);
    expect(lateBlocks).toBeGreaterThan(50);
    expect(blockedPlays).toBeGreaterThan(1000);
    const added = [...newFamilies].filter((f) => !baseFamilies.has(f));
    expect(added.filter((f) => !/\/rush\/beat\/.*\/presnap\//.test(f))).toEqual([]);
    expect(added.length).toBeGreaterThan(0);
  });

  it("step 3: no RollDetail twice in a whole game under C1's shape, a picture on every pass (R-4)", () => {
    const fixture = buildGameFixture({ seed: "s3-game-accounting" });
    const inputs = {
      ...fixture.inputs,
      callers: { home: withLineUp(defaultPlayCaller("baseline-home")), away: withLineUp(defaultPlayCaller("baseline-away")) },
    };
    vi.mocked(timeFreeRunners).mockClear();
    const { events } = simulateGame(fixture.state, inputs, fixture.seed, S3_TUNABLES);
    expect(vi.mocked(timeFreeRunners).mock.calls.length).toBeGreaterThan(20);
    const rolls = allRolls(events);
    expect(rolls.length).toBeGreaterThan(500);
    const seen = new Map<string, number>();
    for (const { roll, seq } of rolls) {
      expect(seen.get(roll.rngLabel), `${roll.rngLabel} at ${seq}`).toBeUndefined();
      seen.set(roll.rngLabel, seq);
    }
  });

  /**
   * ADR-089 step 3, R-4 ON SHAPE L (E4b; contracts petition P17; the Orchestrator's CT-F7 ruling).
   * C14's shape (`S3L8_TUNABLES`: step 2's L basis at R 8 with the free-run block, the late block and
   * the FRONT climb lane) against B5's (`S2L8_TUNABLES`), on the same fixtures and pictures as above:
   * 13. the same pre-snap dice and the same rep CHECKs, field for field, and on every tick both plays
   *     battle the line the same `:jitter` dice (label and raw) for the blocked matchups;
   * 14. each late tick (a `pass_rush_tick` naming its touching CHECK, from `t_e`) draws exactly two
   *     dice, `rush/t<tick>/<rusherId>:late` and `rush/t<tick>/<toucherId>:late:<rusherId>`, for a
   *     late block the play made, and no other roll of the play has a `:late` label;
   * 15. no `pass_rush_rep` names a late-blocked man, and no `:jitter` label names him or his toucher;
   * 16. the line families C14 draws are B5's plus the two `:late` families;
   * 17. no RollDetail twice in a C14 play, nor in a whole game under C14's shape, and a toucher on
   *     two late blocks in one tick draws two dice (CT-F7).
   */
  it("step 3, shape L: each late tick draws exactly its rusher's and its toucher's :late dice, and no label repeats (R-4, CT-F7)", () => {
    const timing = vi.mocked(timeFreeRunners);
    const fixtures = step3Fixtures();
    const baseFamilies = new Set<string>();
    const newFamilies = new Set<string>();
    let plays = 0;
    let lateBlocks = 0;
    let lateTicks = 0;
    let pairedJitterTicks = 0;
    /**
     * The ticks on which the play battled the line (any `pass_rush_tick`, a late tick included), each
     * with the `:jitter` dice drawn on it (label and raw) in the order drawn.
     */
    const jitterByTick = (events: readonly MatchEventEnvelope[]): Map<number, string[]> => {
      const out = new Map<number, string[]>();
      for (const e of events) {
        if (e.event.type !== "CHECK" || e.event.payload.checkKind !== "pass_rush_tick") continue;
        const p = e.event.payload;
        const tick = tickOf(e);
        if (tick === undefined) throw new Error("a pass_rush_tick without its tick");
        const dice = out.get(tick) ?? [];
        out.set(tick, dice);
        for (const r of [p.roll, p.opposedRoll]) if (r !== undefined && r.rngLabel.endsWith(":jitter")) dice.push(`${r.rngLabel}=${String(r.raw)}`);
      }
      return out;
    };
    for (const [fixture, build] of fixtures) {
      for (let i = 0; i < 60; i++) {
        const seed = `paired-s3l-${fixture}-${i}`;
        const { state, calls } = build();
        const b5 = simulatePassPlay(state, calls, seed, S2L8_TUNABLES).events;
        timing.mockClear();
        const c14 = simulatePassPlay(state, calls, seed, S3L8_TUNABLES).events;
        expect(timing).toHaveBeenCalledTimes(1);
        const plans = timing.mock.results[0]?.type === "return" ? (timing.mock.results[0].value as ReturnType<typeof timeFreeRunners>) : [];
        const late = lateBlocksOf(plans);
        plays += 1;
        lateBlocks += late.length;
        // (13) the same pre-snap dice and the same rep CHECKs; and the blocked matchups' `:jitter`
        // dice, tick by tick, are B5's on every tick both plays battle the line (check-fidelity F8).
        expect(presnapRolls(c14)).toEqual(presnapRolls(b5));
        expect(repChecks(c14)).toEqual(repChecks(b5));
        const c14Jitter = jitterByTick(c14);
        const b5Jitter = jitterByTick(b5);
        for (const [tick, dice] of c14Jitter) {
          const base = b5Jitter.get(tick);
          if (base === undefined) continue;
          expect(dice, `${seed} t${tick.toFixed(1)}`).toEqual(base);
          if (base.length > 0) pairedJitterTicks += 1;
        }
        // (14) each late tick's two dice, and no other :late label.
        const expectedLate: string[] = [];
        for (const e of c14) {
          if (e.event.type !== "CHECK") continue;
          const p = e.event.payload;
          if (p.checkKind !== "pass_rush_tick" || !String(p.rollRef).includes("/presnap/")) continue;
          const [rusher, toucher] = p.actors.map(String);
          expect(late, `${seed}: a late tick for a man the play did not make a late block`).toContainEqual({ rusher, toucher });
          const tick = tickOf(e);
          if (tick === undefined || p.roll === undefined || p.opposedRoll === undefined) throw new Error(`${seed}: a shape-L late tick without its tick or its two dice`);
          expect(tick).toBeGreaterThanOrEqual(LATE_BLOCK_FILED.engageSeconds);
          const at = `/rush/t${tick.toFixed(1)}/`;
          expect(p.roll.rngLabel.endsWith(`${at}${rusher}:late`), p.roll.rngLabel).toBe(true);
          expect(p.opposedRoll.rngLabel.endsWith(`${at}${toucher}:late:${rusher}`), p.opposedRoll.rngLabel).toBe(true);
          expectedLate.push(p.roll.rngLabel, p.opposedRoll.rngLabel);
          lateTicks += 1;
        }
        const lateLabels = allRolls(c14)
          .map((r) => r.roll.rngLabel)
          .filter((l) => /:late(:|$)/.test(l));
        expect(lateLabels.sort()).toEqual([...expectedLate].sort());
        // (15) no rep and no jitter for a late-blocked man or his toucher.
        for (const { rusher, toucher } of late) {
          for (const { event } of c14) {
            if (event.type !== "CHECK") continue;
            const p = event.payload;
            if (p.checkKind === "pass_rush_rep") expect(p.actors.map(String)).not.toContain(rusher);
            for (const r of [p.roll, p.opposedRoll]) {
              if (r === undefined) continue;
              expect(r.rngLabel.endsWith(`/${rusher}:jitter`) || r.rngLabel.endsWith(`/${toucher}:jitter`)).toBe(false);
            }
          }
        }
        // (16) the line families.
        for (const f of lineFamilies(b5)) baseFamilies.add(f);
        for (const f of lineFamilies(c14)) newFamilies.add(f);
        // (17) no RollDetail twice in the play.
        const labels = allRolls(c14).map((r) => r.roll.rngLabel);
        expect(new Set(labels).size).toBe(labels.length);
      }
    }
    expect(plays).toBe(fixtures.length * 60);
    expect(lateBlocks).toBeGreaterThan(30);
    expect(lateTicks).toBeGreaterThan(30);
    expect(pairedJitterTicks).toBeGreaterThan(1000);
    const added = [...newFamilies].filter((f) => !baseFamilies.has(f));
    expect(added.filter((f) => !/\/rush\/t#\/[^/]+:late(:[^/:]+)?$/.test(f))).toEqual([]);
    expect(added.some((f) => /:late$/.test(f))).toBe(true);
    expect(added.some((f) => /:late:[^/:]+$/.test(f))).toBe(true);
  });

  it("step 3, shape L: a toucher on two late blocks in one tick draws two dice, each naming its rusher (R-4, CT-F7)", () => {
    const repClock = S3L8_TUNABLES.passRush.repClock;
    if (repClock === undefined) throw new Error("S3L8 has no rep clock");
    const tickRng = createRng("ct-f7", "game:g/play:1").fork("rush").fork("t1.5");
    const toucher = playerId("rb1");
    const ticks = [playerId("blz0"), playerId("blz1")].map((rusher) =>
      resolveLateTickL({ tunables: S3L8_TUNABLES, repClock, late: LATE_BLOCK_FILED, rusher, toucher, m: 8, touchRollRef: "game:g/play:1/presnap/pickup/rb1", tickRng, tick: 1.5 }),
    );
    expect(ticks.map((t) => t.check.roll?.rngLabel)).toEqual([`${tickRng.label}/blz0:late`, `${tickRng.label}/blz1:late`]);
    expect(ticks.map((t) => t.check.opposedRoll?.rngLabel)).toEqual([`${tickRng.label}/rb1:late:blz0`, `${tickRng.label}/rb1:late:blz1`]);
    const labels = ticks.flatMap((t) => [t.check.roll?.rngLabel, t.check.opposedRoll?.rngLabel]);
    expect(new Set(labels).size).toBe(4);
  });

  it("step 3, shape L: no RollDetail twice in a whole game under C14's shape, a picture on every pass (R-4)", () => {
    const fixture = buildGameFixture({ seed: "s3l-game-accounting" });
    const inputs = {
      ...fixture.inputs,
      callers: { home: withLineUp(defaultPlayCaller("baseline-home")), away: withLineUp(defaultPlayCaller("baseline-away")) },
    };
    vi.mocked(timeFreeRunners).mockClear();
    const { events } = simulateGame(fixture.state, inputs, fixture.seed, S3L8_TUNABLES);
    expect(vi.mocked(timeFreeRunners).mock.calls.length).toBeGreaterThan(20);
    const rolls = allRolls(events);
    expect(rolls.length).toBeGreaterThan(500);
    expect(rolls.some(({ roll }) => /:late:[^/:]+$/.test(roll.rngLabel))).toBe(true);
    const seen = new Map<string, number>();
    for (const { roll, seq } of rolls) {
      expect(seen.get(roll.rngLabel), `${roll.rngLabel} at ${seq}`).toBeUndefined();
      seen.set(roll.rngLabel, seq);
    }
  });

  /**
   * ADR-089 step 4, R-4: ROLL ACCOUNTING AS A PAIRING TEST (plan §7.2; critique 3 B3; contracts-guardian
   * G-1). Each step-4 shape is played against the step-3 or legacy base it is built on, on every pass
   * fixture and seed, the same picture on both: D7 (contact alone, tilted), D5 (the motion alone) and
   * D1 (both blocks) against C1's shape (`S3_TUNABLES`); D17 (both blocks on shape L) against C14's
   * (`S3L8_TUNABLES`); D3 (kind T: today's line with the untilted contact block) against A0 (legacy).
   *  18. up to the play's first `arrival_contest` CHECK or `QB_HIT`, the two plays draw the same rolls,
   *      label and value, in order;
   *  19. a play with neither is the base's play in full, event for event, apart from `PLAY_START.rules`,
   *      `RUSH_THREAT.approach` (kind T) and `THROW.releaseSeconds` (P8's field, a record and no roll);
   *  20. the label families a step-4 shape adds over its base in the rush bucket and the pre-snap reads,
   *      across every fixture and seed, are the contest's three alone: the rusher's `rush/t<tick>/<rusherId>:contest`, the quarterback's face
   *      `rush/t<tick>/<quarterbackId>:contest:<rusherId>` (G-1), and `rush/t<tick>/<rusherId>:contest2`;
   *      each rated contest draws its two faces once and each second arrival its one die;
   *  21. no RollDetail twice in a play, and `:contact` and `:dodge` are never drawn.
   */
  it("step 4: each shape draws its base's rolls up to the first contest or hit, and adds only the contest's labels (R-4, G-1)", () => {
    const restamped = (t: Tunables, digest: string): Tunables => ({ ...t, engineRules: stamp(digest, "pocket-1.s4") });
    const untilted = {
      ...CONTACT_FILED,
      tilts: {
        pushBlocked: { ...CONTACT_FILED.tilts.pushBlocked, on: false },
        freeRun: { ...CONTACT_FILED.tilts.freeRun, on: false },
        behindNever: { ...CONTACT_FILED.tilts.behindNever, on: false },
      },
    };
    const pairs: readonly { readonly name: string; readonly base: Tunables; readonly arm: Tunables; readonly picture: boolean }[] = [
      { name: "D7 / C1", base: S3_TUNABLES, arm: withStep4(restamped(S3_TUNABLES, "fnv1a:7e0000d7"), { contact: CONTACT_FILED }), picture: true },
      { name: "D5 / C1", base: S3_TUNABLES, arm: withStep4(restamped(S3_TUNABLES, "fnv1a:7e0000d5"), { motion: MOTION_FILED }), picture: true },
      { name: "D1 / C1", base: S3_TUNABLES, arm: withStep4(restamped(S3_TUNABLES, "fnv1a:7e0000d1"), { contact: CONTACT_FILED, motion: MOTION_FILED }), picture: true },
      { name: "D17 / C14", base: S3L8_TUNABLES, arm: withStep4(restamped(S3L8_TUNABLES, "fnv1a:7e000017"), { contact: CONTACT_FILED, motion: MOTION_FILED }), picture: true },
      { name: "D3 / A0", base: DEFAULT_TUNABLES, arm: todaysLine(untilted, "fnv1a:7e0000d3"), picture: false },
    ];
    const isStep4Record = ({ event }: MatchEventEnvelope): boolean =>
      event.type === "QB_HIT" || (event.type === "CHECK" && event.payload.checkKind === "arrival_contest");
    const normalized = (events: readonly MatchEventEnvelope[]): string[] =>
      events.map(({ seq, event }) => {
        const copy = JSON.parse(JSON.stringify(event)) as { type: string; payload: Record<string, unknown> };
        if (copy.type === "PLAY_START") delete copy.payload["rules"];
        if (copy.type === "RUSH_THREAT") delete copy.payload["approach"];
        if (copy.type === "THROW") delete copy.payload["releaseSeconds"];
        return JSON.stringify({ seq, ...copy });
      });
    const family = (label: string): string =>
      label.replace(/(^|[/:])t\d+(\.\d+)?(?=[:/]|$)/g, "$1t#").replace(/:([ra])\d+:/g, ":$1#:").replace(/\/play:\d+\//g, "/play:#/");
    // As in (11): a carrier's or a tackle's labels name the zone and the man a play happened to reach,
    // so a play that goes on differently after a hit draws families the base did not; the families are
    // read in the rush bucket and the pre-snap reads, where every step-4 die is drawn.
    const inLineBuckets = (label: string): boolean => label.includes("/rush/") || label.includes("/presnap");
    const CONTEST_FAMILY = /\/rush\/t#\/[^/:]+:(contest|contest:[^/:]+|contest2)$/;
    const s4Fixtures = (picture: boolean): readonly Step3Fixture[] =>
      picture
        ? step3Fixtures()
        : PASS_FIXTURES.map(([name, build]) => [name, () => {
          const { state, calls } = build();
          return { state, calls };
        }] as const);
    for (const { name, base, arm, picture } of pairs) {
      const baseFamilies = new Set<string>();
      const armFamilies = new Set<string>();
      let plays = 0;
      let recorded = 0;
      let rated = 0;
      let second = 0;
      for (const [fixture, build] of s4Fixtures(picture)) {
        for (let i = 0; i < 100; i++) {
          const seed = `paired-s4-${fixture}-${i}`;
          const { state, calls } = build();
          const b = simulatePassPlay(state, picture ? calls : callsUnder(base, state, calls), seed, base).events;
          const x = simulatePassPlay(state, picture ? calls : callsUnder(arm, state, calls), seed, arm).events;
          plays += 1;
          const bRolls = allRolls(b);
          const xRolls = allRolls(x);
          for (const r of bRolls) if (inLineBuckets(r.roll.rngLabel)) baseFamilies.add(family(r.roll.rngLabel));
          for (const r of xRolls) if (inLineBuckets(r.roll.rngLabel)) armFamilies.add(family(r.roll.rngLabel));
          // (21) no label twice in the play; `:contact` and `:dodge` never drawn.
          const labels = xRolls.map((r) => r.roll.rngLabel);
          expect(new Set(labels).size, `${name} ${seed}`).toBe(labels.length);
          expect(labels.filter((l) => /:(contact|dodge)(:|$)/.test(l)), `${name} ${seed}`).toEqual([]);
          const first = x.find(isStep4Record);
          if (first === undefined) {
            // (19) neither: the base's play in full.
            expect(normalized(x), `${name} ${seed}`).toEqual(normalized(b));
            continue;
          }
          recorded += 1;
          // (18) the same rolls, label and value, up to the first contest or hit.
          const before = xRolls.filter((r) => r.seq < first.seq).map((r) => ({ rngLabel: r.roll.rngLabel, raw: r.roll.raw }));
          expect(bRolls.slice(0, before.length).map((r) => ({ rngLabel: r.roll.rngLabel, raw: r.roll.raw })), `${name} ${seed}`).toEqual(before);
          // (20) each rated contest draws its two faces once, each second arrival its one die.
          const contests = x.flatMap(({ event }) => (event.type === "CHECK" && event.payload.checkKind === "arrival_contest" ? [event.payload] : []));
          for (const c of contests) {
            const own = c.roll?.rngLabel ?? "";
            if (own.endsWith(":contest2")) {
              second += 1;
              expect(c.opposedRoll, `${name} ${seed}`).toBeUndefined();
            } else {
              rated += 1;
              expect(own, `${name} ${seed}`).toMatch(/\/rush\/t[\d.]+\/[^/:]+:contest$/);
              const rusher = own.slice(own.lastIndexOf("/") + 1, -":contest".length);
              expect(c.opposedRoll?.rngLabel, `${name} ${seed}`).toMatch(new RegExp(`/rush/t[\\d.]+/[^/:]+:contest:${rusher}$`));
            }
          }
          const drawn = labels.filter((l) => /\/rush\/t[\d.]+\/[^/:]+:contest(2|:[^/:]+)?$/.test(l));
          const rusherFaces = drawn.filter((l) => l.endsWith(":contest")).length;
          const quarterbackFaces = drawn.filter((l) => /:contest:[^/:]+$/.test(l)).length;
          const secondDice = drawn.filter((l) => l.endsWith(":contest2")).length;
          expect({ rusherFaces, quarterbackFaces, secondDice }, `${name} ${seed}`).toEqual({
            rusherFaces: contests.filter((c) => !(c.roll?.rngLabel ?? "").endsWith(":contest2")).length,
            quarterbackFaces: contests.filter((c) => !(c.roll?.rngLabel ?? "").endsWith(":contest2")).length,
            secondDice: contests.filter((c) => (c.roll?.rngLabel ?? "").endsWith(":contest2")).length,
          });
        }
      }
      // (20) the families added over the base, across every fixture and seed: the contest's alone.
      const added = [...armFamilies].filter((f) => !baseFamilies.has(f));
      expect(added.filter((f) => !CONTEST_FAMILY.test(f)), name).toEqual([]);
      expect(plays, name).toBe(s4Fixtures(picture).length * 100);
      expect(recorded, name).toBeGreaterThan(40);
      if (name !== "D5 / C1") {
        expect(rated, name).toBeGreaterThan(10);
        expect(second, name).toBeGreaterThan(0);
        expect(added.some((f) => f.endsWith(":contest2")), name).toBe(true);
      } else {
        // The motion alone draws no contest die at all.
        expect(rated + second, name).toBe(0);
        expect(added, name).toEqual([]);
      }
    }
  });

  it("step 4: no RollDetail twice in a whole game under D1's shape or kind T, and no :contact or :dodge (R-4, G-1)", () => {
    const fixture = buildGameFixture({ seed: "s4-game-accounting" });
    const d1 = withStep4({ ...S3_TUNABLES, engineRules: stamp("fnv1a:7e0000d1", "pocket-1.s4") }, { contact: CONTACT_FILED, motion: MOTION_FILED });
    const runs: readonly [string, Tunables, boolean][] = [["D1", d1, true], ["T", todaysLine(), false]];
    for (const [name, tunables, picture] of runs) {
      const inputs = picture
        ? { ...fixture.inputs, callers: { home: withLineUp(defaultPlayCaller("baseline-home")), away: withLineUp(defaultPlayCaller("baseline-away")) } }
        : fixture.inputs;
      const { events } = simulateGame(fixture.state, inputs, fixture.seed, tunables);
      const rolls = allRolls(events);
      expect(rolls.length, name).toBeGreaterThan(500);
      expect(rolls.some(({ roll }) => roll.rngLabel.endsWith(":contest")), name).toBe(true);
      const seen = new Map<string, number>();
      for (const { roll, seq } of rolls) {
        expect(seen.get(roll.rngLabel), `${name}: ${roll.rngLabel} at ${seq}`).toBeUndefined();
        expect(/:(contact|dodge)(:|$)/.test(roll.rngLabel), `${name}: ${roll.rngLabel}`).toBe(false);
        seen.set(roll.rngLabel, seq);
      }
    }
  });

  /**
   * The same rule, on the other entry point, and on BOTH blocking schemes —
   * which differ in the checks they emit (§6.2's gap-integrity roll and §14.2's
   * vision check are zone-only), so they are genuinely different streams.
   */
  it("no RollDetail appears twice on a run either, ZONE or GAP", () => {
    const kinds = new Set<string>();
    for (const scheme of RUN_SCHEMES) {
      for (let i = 0; i < 150; i++) {
        const { state, calls } = buildRunScenario(scheme);
        const { events } = simulateRunPlay(state, calls, `run-accounting-${scheme}-${i}`);
        for (const { event } of events) {
          if (event.type === "CHECK") kinds.add(event.payload.checkKind);
        }
        const rolls = allRolls(events);
        expect(rolls.length).toBeGreaterThan(0);

        const labels = rolls.map((r) => r.roll.rngLabel);
        expect(new Set(labels).size).toBe(labels.length);

        const serialized = rolls.map((r) => JSON.stringify(r.roll));
        expect(new Set(serialized).size).toBe(serialized.length);

        // A run play has no QB_READ, so the CHECK is the ONLY roll carrier.
        for (const roll of rolls) expect(roll.type).toBe("CHECK");
      }
    }
    // Proof the sample really covered both schemes' distinctive mechanics.
    expect(kinds).toContain("run_block");
    expect(kinds).toContain("gap_battle");     // ZONE only
    expect(kinds).toContain("rb_vision");      // ZONE only
    expect(kinds).toContain("break_tackle");
    expect(kinds).toContain("pursuit_angle");
  });

  /**
   * ADR-089 step 1 (plan §16.2, checker A2(b)): a won rep's threat names the roll its band rests
   * on: the `pass_rush_tick` under `legacy` and shape L, the `pass_rush_beat` under shape S, and
   * the beat names the rep.
   */
  for (const { name, tunables } of RULE_SETS) {
  it(`RUSH_THREAT carries no roll: it references one (ADR-004/007) (${name})`, () => {
    let threats = 0;
    const joinKind = isShapeS(name) ? "pass_rush_beat" : "pass_rush_tick";
    for (let i = 0; i < 200; i++) {
      const { state, calls } = buildScenario();
      const { events } = simulatePassPlay(state, callsUnder(tunables, state, calls), `threat-accounting-${i}`, tunables);
      const reps = new Set(
        events.flatMap(({ event }) =>
          event.type === "CHECK" && event.payload.checkKind === "pass_rush_rep" ? [event.payload.roll.rngLabel] : [],
        ),
      );
      const rushLabels = new Map(
        events.flatMap(({ event }) => {
          if (event.type !== "CHECK" || event.payload.checkKind !== joinKind) return [];
          const kind: string = event.payload.checkKind;
          if (event.payload.roll === undefined) {
            if (kind !== "pass_rush_tick") throw new Error(`a ${kind} CHECK without a roll`);
            return [];
          }
          return [[event.payload.roll.rngLabel, event.payload.rollRef] as const];
        }),
      );
      for (const { event } of events) {
        if (event.type !== "RUSH_THREAT") continue;
        threats += 1;
        expect(allRolls([{ seq: 0, at: state.at, event }]).length).toBe(0);
        expect(rushLabels.has(event.payload.rollRef)).toBe(true);
        // ...and the CHECK it names points at the rep (ADR-059's join, one link longer under S).
        expect(reps.has(rushLabels.get(event.payload.rollRef) ?? "")).toBe(true);
      }
    }
    expect(threats).toBeGreaterThan(0);
  });
  }

  it("every RollDetail lives on a CHECK, except the QB_READ perception roll", () => {
    const { state, calls } = buildScenario();
    const { events } = simulatePassPlay(state, calls, "accounting-home");
    const carriers = new Set(allRolls(events).map((r) => r.type));
    expect(carriers.has("CHECK")).toBe(true);
    for (const type of carriers) {
      expect(["CHECK", "QB_READ", "PRESNAP_READ"]).toContain(type);
    }
  });

  it("CATCH_RESOLUTION references the catch CHECK's roll instead of repeating it", () => {
    let joined = 0;
    for (let i = 0; i < 300; i++) {
      const { state, calls } = buildScenario();
      const { events } = simulatePassPlay(state, calls, `catchref-${i}`);
      for (const { event } of events) {
        if (event.type !== "CATCH_RESOLUTION") continue;
        joined += 1;
        expect(event.payload.rollRef.length).toBeGreaterThan(0);
        const check = events.find(
          (e) =>
            e.event.type === "CHECK" &&
            (e.event.payload.checkKind === "catch" || e.event.payload.checkKind === "contested_catch") &&
            e.event.payload.roll.rngLabel === event.payload.rollRef,
        );
        expect(check).toBeDefined();
        // the CHECK is emitted first: the reference always points backwards
        const refSeq = events.find((e) => e.event === event)?.seq ?? -1;
        expect(check?.seq).toBeLessThan(refSeq);
      }
    }
    expect(joined).toBeGreaterThan(0);
  });

  /**
   * ADR-011 item 2 — THROW names the accuracy roll rather than restating what it
   * produced. §10.4's placement band drives four downstream quantities, and it
   * is carried ONCE, on the CHECK, exactly as ADR-004 requires of a roll.
   */
  it("THROW.rollRef points at the accuracy CHECK, and the band lives there", () => {
    let throws = 0;
    for (let i = 0; i < 300; i++) {
      const { state, calls } = buildScenario();
      const { events } = simulatePassPlay(state, calls, `throwref-${i}`);
      for (const { seq, event } of events) {
        if (event.type !== "THROW") continue;
        throws += 1;
        // A reference, not a roll, and not a copy of the band.
        expect(allRolls([{ seq, at: state.at, event }]).length).toBe(0);
        expect(JSON.stringify(event.payload)).not.toContain("band");
        const ref = event.payload.rollRef;
        expect(ref).toBeDefined();
        const accuracy = events.find(
          (e) =>
            e.event.type === "CHECK" &&
            e.event.payload.checkKind === "accuracy" &&
            e.event.payload.roll.rngLabel === ref,
        );
        expect(accuracy).toBeDefined();
        // ...pointing BACKWARDS, and carrying the band the throw was made with.
        expect(accuracy?.seq ?? Infinity).toBeLessThan(seq);
        if (accuracy?.event.type !== "CHECK") throw new Error("not a check");
        expect(accuracy.event.payload.band).toBeTruthy();
        expect(accuracy.event.payload.tier).toBe(event.payload.accuracyTier);
      }
    }
    expect(throws).toBeGreaterThan(0);
  });

  it("TIPPED_BALL references its rolls instead of repeating them (ADR-004/009)", () => {
    let tips = 0;
    let attempts = 0;
    for (let i = 0; i < 400; i++) {
      const { state, calls } = buildDeflectionScenario();
      const { events } = simulatePassPlay(state, calls, `tipref-${i}`);
      const labels = new Map<string, number>();
      for (const { seq, event } of events) {
        if (event.type !== "CHECK") continue;
        if (event.payload.checkKind !== "deflection_quality" && event.payload.checkKind !== "deflection_recovery") {
          continue;
        }
        labels.set(event.payload.roll.rngLabel, seq);
      }
      for (const { seq, event } of events) {
        if (event.type !== "TIPPED_BALL") continue;
        tips += 1;
        const refs = [event.payload.rollRef, ...event.payload.attempts.map((a) => a.rollRef)];
        for (const ref of refs) {
          // A reference, not a roll — and one that points BACKWARDS at a CHECK
          // that is really in this stream.
          expect(ref.length).toBeGreaterThan(0);
          const at = labels.get(ref);
          expect(at).toBeDefined();
          expect(at ?? Infinity).toBeLessThan(seq);
        }
        // ...and the summary itself carries no RollDetail at all (ADR-004).
        expect(allRolls([{ seq, at: state.at, event }]).length).toBe(0);
        attempts += event.payload.attempts.length;
      }
    }
    expect(tips).toBeGreaterThan(0);
    expect(attempts).toBeGreaterThan(0);
  });

  /**
   * ADR-014 item 12 — the exception ADR-004 never chose, closed.
   *
   * Until ratification the four special-teams rolls rode INLINE on their own
   * events, because `CheckKind` had no member for any of them. Calibration's
   * "count rolls from CHECK/PRESNAP_READ only" therefore UNDERCOUNTED every kick
   * in the league. `field_goal`, `punt` and `kick_return` exist now, the rolls
   * live in CHECKs, and the summary events carry references.
   */
  it("every special-teams roll is in a CHECK, and the kick events only reference it", () => {
    const fixture = buildGameFixture({ seed: "special-teams-accounting" });
    const { events } = simulateGame(fixture.state, fixture.inputs, fixture.seed);

    const checkAt = new Map<string, number>();
    const kinds = new Set<string>();
    for (const { seq, event } of events) {
      if (event.type !== "CHECK") continue;
      kinds.add(event.payload.checkKind);
      const kind: string = event.payload.checkKind;
      if (event.payload.roll === undefined) {
        if (kind !== "pass_rush_tick") throw new Error(`a ${kind} CHECK without a roll`);
        continue;
      }
      checkAt.set(event.payload.roll.rngLabel, seq);
    }
    expect(kinds).toContain("field_goal");
    expect(kinds).toContain("punt");
    expect(kinds).toContain("kick_return");

    let referenced = 0;
    for (const { seq, event } of events) {
      if (event.type !== "PLACEKICK" && event.type !== "PUNT" && event.type !== "KICKOFF") continue;
      // No RollDetail anywhere in the payload — a reference, never a copy.
      expect(allRolls([{ seq, at: fixture.state.at, event }]).length).toBe(0);
      const refs = [
        event.payload.rollRef,
        ...(event.type === "PLACEKICK" ? [] : [event.payload.returnRollRef]),
      ].filter((r): r is string => r !== undefined);
      for (const ref of refs) {
        const at = checkAt.get(ref);
        expect(at, `${event.type} references ${ref}, which is in no CHECK`).toBeDefined();
        // ...and it points BACKWARDS: the roll is recorded before it is named.
        expect(at ?? Infinity).toBeLessThan(seq);
        referenced += 1;
      }
    }
    expect(referenced).toBeGreaterThan(20);
  });

  /**
   * The COIN TOSS is the deliberate exception, and the second one in the schema
   * after `QB_READ.varianceRoll`. Contracts' ratified `COIN_TOSS` payload has
   * `roll`, not `rollRef`, so the draw is recorded there — once — and no
   * `coin_toss` CHECK is emitted beside it. Emitting both would double-count the
   * one draw that decides the shape of both halves.
   */
  it("COIN_TOSS carries its roll inline and has no CHECK counterpart", () => {
    const fixture = buildGameFixture({ seed: "coin-toss-accounting" });
    const { events } = simulateGame(fixture.state, fixture.inputs, fixture.seed);
    const tosses = events.filter(({ event }) => event.type === "COIN_TOSS");
    expect(tosses).toHaveLength(1);
    const labels = new Set<string>();
    for (const { event } of events) {
      if (event.type === "CHECK") {
        expect(event.payload.checkKind).not.toBe("coin_toss");
        const kind: string = event.payload.checkKind;
        if (event.payload.roll === undefined) {
          if (kind !== "pass_rush_tick") throw new Error(`a ${kind} CHECK without a roll`);
          continue;
        }
        labels.add(event.payload.roll.rngLabel);
      }
    }
    const toss = tosses[0]?.event;
    if (toss?.type !== "COIN_TOSS") throw new Error("no toss");
    expect(labels.has(toss.payload.roll.rngLabel)).toBe(false);
  });

  it("QB_READ carries testsAttrs: awareness always, arm talent only on a tight window", () => {
    let tight = 0;
    let wide = 0;
    for (let i = 0; i < 200; i++) {
      const { state, calls } = buildScenario();
      const { events } = simulatePassPlay(state, calls, `reads-${i}`);
      for (const { event } of events) {
        if (event.type !== "QB_READ") continue;
        const attrs = event.payload.testsAttrs.map((a) => String(a));
        expect(attrs).toContain("awareness");
        const windowApplied = event.payload.effectiveOpenness !== event.payload.perceivedOpenness;
        if (windowApplied) {
          tight += 1;
          expect(attrs).toEqual(["awareness", "accuracy", "armStrength", "touch"]);
        } else if (attrs.length === 1) {
          wide += 1;
          expect(attrs).toEqual(["awareness"]);
        }
      }
    }
    expect(tight).toBeGreaterThan(0);
    expect(wide).toBeGreaterThan(0);
  });
  /**
   * ADR-089 step 5a, R-4: ROLL ACCOUNTING BY PART (plan §7.2). Each part of the s5a build is played
   * alone against `pocket-1.s4` on the league tunables (D1's shape, the picture on both), every pass
   * fixture and seed:
   *  22. the checklist alone (every part on, no floor, today's deltas) draws the base's rolls, label
   *      and value, in order, up to the first tick on which the clean-expiry predicate holds;
   *  23. the drop floor alone (every part off) draws them up to the base's first throw decision or
   *      checkdown look before the play's floor (the first roll the floor withholds);
   *  24. the three read-system deltas alone draw them up to the first tick at or past the smaller of
   *      the two counts;
   *  25. after each cut the only family the part adds in the movement bucket is
   *      `/movement/t#:clean`, and no other family is new over the base's (the carrier's labels
   *      left out and the rush bucket's men read as one, as step 4's pairing reads them);
   *  26. under the full s5a build and an s5b-like one (another block-clock point, b 5): no RollDetail
   *      twice in a play or a game, and no `:deadline`, `:drill:`, `:contact`, `:dodge` or `:alarm`.
   */
  describe("step 5a (R-4)", () => {
    const family = (label: string): string =>
      label.replace(/(^|[/:])t\d+(\.\d+)?(?=[:/]|$)/g, "$1t#").replace(/:([ra])\d+:/g, ":$1#:").replace(/\/play:\d+\//g, "/play:#/");
    const ticked = (events: readonly MatchEventEnvelope[]) => {
      const tickOfSeq = new Map(events.map((e) => [e.seq, (e.event as { tick?: number }).tick]));
      return allRolls(events).map((r) => ({ label: r.roll.rngLabel, raw: r.roll.raw, seq: r.seq, tick: tickOfSeq.get(r.seq) }));
    };
    type Rolls = ReturnType<typeof ticked>;
    /** The arm's rolls equal the base's, label and value, in order, up to `cut` rolls of the base (all when undefined). */
    const samePrefix = (base: Rolls, arm: Rolls, cut: number | undefined, at: string): void => {
      const n = cut ?? Math.max(base.length, arm.length);
      expect(arm.slice(0, n).map((r) => [r.label, r.raw]), at).toEqual(base.slice(0, n).map((r) => [r.label, r.raw]));
    };
    const deltas = (t: Tunables, by: Record<"HALF_FIELD" | "FULL_FIELD" | "CONCEPT", number>): Tunables =>
      (["HALF_FIELD", "FULL_FIELD", "CONCEPT"] as const).reduce(
        (acc, system) =>
          applyTunablePatch(acc, {
            tunableId: `qb.readSystem.${system}.budgetDeltaSeconds`,
            currentValue: acc.qb.readSystem[system].budgetDeltaSeconds,
            proposedValue: by[system],
            evidence: "R-4 test",
            expectedEffect: "the count moves",
          }),
        t,
      );
    const SEEDS = 60;

    it("each part draws s4's rolls up to its own cut, and adds only the clean pick's family (22 to 25)", () => {
      // E7's parts: every part of the checklist on, no floor (the key left out), today's deltas.
      const { dropFloor: _floor, ...noFloor } = CLEAN_POCKET_FILED;
      const checklist = withCleanPocket(restampS5(S4_TUNABLES, "fnv1a:7f5a00e7"), noFloor);
      const floorOnly = withCleanPocket(
        restampS5(S4_TUNABLES, "fnv1a:7f5a00e2"),
        cleanParts({ d23: false, move: false, bump: false, breakOut: false, d23OnRun: false, dropFloor: DROP_FLOOR_FILED }),
      );
      // Each system's count moved half a second (the 5a fit sets its own; the cut is what is tested).
      const shifted = { HALF_FIELD: 0, FULL_FIELD: 1.5, CONCEPT: -0.5 };
      const deltasOnly = deltas(restampS5(S4_TUNABLES, "fnv1a:7f5a00e1"), shifted);
      const parts = [
        { name: "checklist", arm: checklist },
        { name: "floor", arm: floorOnly },
        { name: "deltas", arm: deltasOnly },
      ] as const;
      for (const { name, arm } of parts) {
        const baseFamilies = new Set<string>();
        const armFamilies = new Set<string>();
        let cutPlays = 0;
        let whole = 0;
        let differ = 0;
        for (const [fixture, build] of step3Fixtures()) {
          for (let i = 0; i < SEEDS; i++) {
            const seed = `paired-s5-${name}-${fixture}-${i}`;
            const { state, calls } = build();
            vi.mocked(mustDecideNow).mockClear();
            vi.mocked(cleanExpiry).mockClear();
            const base = ticked(simulatePassPlay(state, calls, seed, S4_TUNABLES).events);
            const x = simulatePassPlay(state, calls, seed, arm).events;
            const armRolls = ticked(x);
            for (const r of base) baseFamilies.add(family(r.label));
            for (const r of armRolls) armFamilies.add(family(r.label));
            let cutTick: number | undefined;
            let cut: number | undefined;
            if (name === "checklist") {
              // (22) the first tick the predicate held: the `mustDecideNow` facts just before its first `true`.
              const order = vi.mocked(cleanExpiry).mock.results.findIndex((r) => r.type === "return" && r.value === true);
              if (order >= 0) {
                const at = vi.mocked(cleanExpiry).mock.invocationCallOrder[order] ?? 0;
                const must = vi.mocked(mustDecideNow).mock.calls.filter((_, k) => (vi.mocked(mustDecideNow).mock.invocationCallOrder[k] ?? 0) < at);
                cutTick = must[must.length - 1]?.[0].tick;
              }
            } else if (name === "floor") {
              // (23) the base's first throw decision or checkdown look before the play's floor.
              const start = x.find((e) => e.event.type === "PLAY_START");
              const offense = (start?.event.payload as { offense: { readOrder: string[]; routes: { receiver: string; depthClass: keyof typeof DROP_FLOOR_FILED; airYards: number }[] } }).offense;
              const first = offense.routes.find((r) => r.receiver === offense.readOrder[0]);
              const floor = first === undefined || first.airYards < 0 ? 0 : DROP_FLOOR_FILED[first.depthClass];
              const k = base.findIndex((r) => (r.tick ?? 0) < floor && /:decision\/|:checkdown:/.test(r.label));
              if (k >= 0) cut = k;
            } else {
              // (24) the first tick at or past the smaller count.
              const qb = state.players[state.quarterback as unknown as string];
              if (qb === undefined) throw new Error("no quarterback");
              cutTick = Math.min(timeBudgetSeconds(S4_TUNABLES, qb, calls.offense.readSystem), timeBudgetSeconds(arm, qb, calls.offense.readSystem));
            }
            if (cutTick !== undefined) {
              // A base that drew nothing at or past the cut (a clock-expired throwaway, say) is equal in full.
              const k = base.findIndex((r) => (r.tick ?? 0) >= (cutTick as number));
              cut = k < 0 ? base.length : k;
            }
            if (cut === undefined && cutTick === undefined) whole += 1;
            else cutPlays += 1;
            samePrefix(base, armRolls, cut, `${name} ${seed}`);
            if (JSON.stringify(armRolls.map((r) => [r.label, r.raw])) !== JSON.stringify(base.map((r) => [r.label, r.raw]))) differ += 1;
          }
        }
        // (25) the families the part adds: the clean pick's alone (the checklist), none for the others.
        // As in step 4's pairing, a carrier's or a tackle's labels name the zone and the man a play
        // happened to reach, and a contest's the rusher who got there, so a play that goes on longer
        // draws names the base did not: the carrier's labels are left out and the rush bucket's men
        // are read as one.
        const kind = (f: string): string => f.replace(/\/rush\/t#\/[^/:]+/, "/rush/t#/*").replace(/:contest:[^/:]+$/, ":contest:*");
        const baseKinds = new Set([...baseFamilies].map(kind));
        const added = [...armFamilies].filter((f) => !f.includes("/carrier/") && !baseKinds.has(kind(f)));
        const movementAdded = added.filter((f) => f.includes("/movement/"));
        if (name === "checklist") expect(movementAdded, name).toEqual([expect.stringMatching(/\/movement\/t#:clean$/)]);
        else expect(movementAdded, name).toEqual([]);
        expect(added.filter((f) => !/\/movement\/t#:clean$/.test(f)), `${name}: ${JSON.stringify(added)}`).toEqual([]);
        expect(cutPlays, name).toBeGreaterThan(50);
        // The part acts: some plays part from the base after their cut.
        expect(differ, name).toBeGreaterThan(10);
        if (name !== "deltas") expect(whole, name).toBeGreaterThan(0);
      }
      expect("dropFloor" in (checklist.pocket.cleanPocket ?? {})).toBe(false);
    });

    it("no RollDetail twice in a play or a game under s5a and an s5b-like build, and no step-6 or step-7 label (26)", () => {
      const beat = S5S_TUNABLES.passRush.beatClock;
      if (beat === undefined) throw new Error("S5S without its block clock");
      const s5bLike = { ...restampS5(S5S_TUNABLES, "fnv1a:7f5a00b1", "pocket-1.s5b"), passRush: { ...S5S_TUNABLES.passRush, beatClock: { ...beat, thetaSeconds: 8 } } };
      const NOT_AT_5A = /:deadline$|:drill:|:contact(:|$)|:dodge(:|$)|:alarm(:|$)/;
      const runs: readonly [string, Tunables, boolean][] = [
        ["s5a", S5_TUNABLES, true],
        ["s5a shape S", S5S_TUNABLES, false],
        ["s5a shape L", S5L_TUNABLES, false],
        ["s5b-like", s5bLike, false],
      ];
      let clean = 0;
      for (const [name, tunables, picture] of runs) {
        for (const [fixture, build] of PASS_FIXTURES) {
          for (let i = 0; i < 30; i++) {
            const { state, calls } = build();
            const { events } = simulatePassPlay(state, picture ? withPicture(state, calls) : calls, `s5-once-${fixture}-${i}`, tunables);
            const labels = allRolls(events).map((r) => r.roll.rngLabel);
            expect(new Set(labels).size, `${name} ${fixture} ${i}`).toBe(labels.length);
            expect(labels.filter((l) => NOT_AT_5A.test(l)), `${name} ${fixture} ${i}`).toEqual([]);
            clean += labels.filter((l) => l.endsWith(":clean")).length;
          }
        }
      }
      expect(clean).toBeGreaterThan(100);
      const fixture = buildGameFixture({ seed: "s5-game-accounting" });
      for (const [name, tunables, picture] of runs) {
        const inputs = picture
          ? { ...fixture.inputs, callers: { home: withLineUp(defaultPlayCaller("baseline-home")), away: withLineUp(defaultPlayCaller("baseline-away")) } }
          : fixture.inputs;
        const { events } = simulateGame(fixture.state, inputs, fixture.seed, tunables);
        const rolls = allRolls(events);
        expect(rolls.length, name).toBeGreaterThan(500);
        const seen = new Map<string, number>();
        for (const { roll, seq } of rolls) {
          expect(seen.get(roll.rngLabel), `${name}: ${roll.rngLabel} at ${seq}`).toBeUndefined();
          expect(NOT_AT_5A.test(roll.rngLabel), `${name}: ${roll.rngLabel}`).toBe(false);
          seen.set(roll.rngLabel, seq);
        }
      }
    });
  });

  /**
   * ADR-089 step 6, R-4: ROLL ACCOUNTING BY PART AND FOR THE WHOLE STEP (step-6 plan §8.2, §2.13).
   * Each part alone is played against `pocket-1.s5a` (D1's shape with the picture, and shape S on
   * the clean bench, where clean expiries come in number), every pass fixture and seed, through the
   * engine's seam with step 6's petitions:
   *  27. the throwaway rule alone draws s5a's rolls, label and value, in order, up to the first tick
   *      on which the rule is read (the forced pick or the CLOCK_EXPIRED path); the scramble start
   *      `ZERO_GAIN_ONLY` draws them all (it moves yards, not dice), and `EVERY_RUN` draws them up to
   *      the scramble run's first carrier die; the escape cap draws them up to the first pick after
   *      the play's first escape roll under HOLD, TODAYS_PATH, SECOND_ESCAPE and BELOW_30, and all of
   *      them under CONTAINED_DOES_NOT_SPEND (without 2.8's shed a roll that spends ends the pocket);
   *      pursuit draws them up to and with the play's first escape roll, whose face it keeps and
   *      whose total and target it moves;
   *      no late horizon sack draws them up to the escape roll of an escape won after 4.5 s, whose
   *      deadline is the first thing it moves; escape direction draws them all (it publishes a side
   *      and moves no die); the side-aware catch draws them up to and with the play's first escape
   *      roll, whose face it keeps and whose target it moves; the caught escape as contact draws them
   *      up to and with the play's first caught escape roll under SEEN alone, and up to and with the
   *      play's first escape roll under the unseen leaf (played with the side-aware catch, which it
   *      needs to have an unregistered man, and which moves that roll's target), the contest at the
   *      catch coming after; the drill draws them up to and with the play's first escape he won, and
   *      the side-aware drill the same (with escape direction, which it reads); the deadline pick
   *      draws them up to where s5a's deadline run draws its first carrier die (all of them on a run
   *      that draws none); the failed scramble scored as a sack draws them all;
   *  28. after each cut no family is new over s5a's (the carrier's labels left out and the rush
   *      bucket's men read as one, as step 5a's pairing reads them) but the part's own: 2.9's and
   *      2.10's `/movement/t#:drill:<id>` and 2.11's `/movement/t#:deadline`; 2.8's contest at the
   *      escape is on step 4's labels, `:contest` and `:contest2`, a family s5a draws;
   *  29. the whole step, every part on with the recommended answers (`OUTS_FILED`): no RollDetail
   *      twice in a play, nor in a game-shaped run of plays (one seed and one game, the plays
   *      numbered 1 to N as a game numbers them, every fixture in turn, played play by play through
   *      `simulatePassPlayWith`, as before the lift, when only that seam granted the petitions); over
   *      s5a's families only the drill's and the pick's are new, and the contest at a caught escape
   *      is on step 4's family; no step-7 label (`:contact`, `:dodge`, `:alarm`).
   */
  describe("step 6 (R-4)", () => {
    const family = (label: string): string =>
      label.replace(/(^|[/:])t\d+(\.\d+)?(?=[:/]|$)/g, "$1t#").replace(/:([ra])\d+:/g, ":$1#:").replace(/\/play:\d+\//g, "/play:#/");
    const kind = (f: string): string => f.replace(/\/rush\/t#\/[^/:]+/, "/rush/t#/*").replace(/:contest:[^/:]+$/, ":contest:*");
    const ticked = (events: readonly MatchEventEnvelope[]) => {
      const tickOfSeq = new Map(events.map((e) => [e.seq, (e.event as { tick?: number }).tick]));
      const bandOfSeq = new Map(events.flatMap((e) => (e.event.type === "CHECK" ? [[e.seq, e.event.payload.band] as const] : [])));
      return allRolls(events).map((r) => ({ label: r.roll.rngLabel, raw: r.roll.raw, seq: r.seq, tick: tickOfSeq.get(r.seq), band: bandOfSeq.get(r.seq) as string | undefined }));
    };
    type Rolls = ReturnType<typeof ticked>;
    /**
     * A step-6 play's rolls: the stream's, its drill CHECKs among them (P12 is in contracts; before the
     * lift the recorder's drill CHECKs were put back here, just before the event each stood before).
     */
    const lifted = (play: Step6Play): Rolls => ticked(play.events);
    const BASES: readonly { readonly name: string; readonly tunables: Tunables; readonly fixtures: () => readonly (readonly [string, () => { state: Parameters<typeof simulatePassPlay>[0]; calls: Parameters<typeof simulatePassPlay>[1] }])[] }[] = [
      { name: "s5a", tunables: S5_TUNABLES, fixtures: () => step3Fixtures() },
      { name: "s5a shape S, clean bench", tunables: onCleanBench(S5S_TUNABLES), fixtures: () => PASS_FIXTURES },
    ];
    /** The base's first roll at or past the tick `tick`, or all of them when it drew none there. */
    const fromTick = (base: Rolls, tick: number): number => {
      const k = base.findIndex((r) => (r.tick ?? 0) >= tick);
      return k < 0 ? base.length : k;
    };
    /**
     * A part, and where it first acts in a play: the index of the base's first roll at or past that
     * point (read from the base, or from where the arm drew the part's own die), or `undefined` when
     * it never acts. `dice`: whether the part moves a die after its cut,
     * `MOVES` (some play parts from the base), `NEVER` (no play does), or `MAY` (EVERY_RUN: a run
     * that starts behind the line draws the base's zone dice unless a broken tackle carries the base
     * past a zone the run must still play, or the goal line ends one run and not the other, which
     * these seeds need not show). `minCut`: the fewest plays these seeds must cut, 20 unless stated
     * (the escape cap acts only after a first escape roll that leaves him in the pocket).
     */
    type Part = {
      readonly name: string;
      readonly block: OutsTunables;
      readonly cut: (base: Rolls, arm: Rolls) => number | undefined;
      readonly dice: "MOVES" | "NEVER" | "MAY";
      readonly minCut?: number;
      /** The one new family the part may add (plan §8.2 R-4: 2.9's `:drill:<id>`, 2.11's `:deadline`). */
      readonly adds?: RegExp;
    };
    /** The first escape he won, as the base drew it: the drill's cut is the roll after it. */
    const firstEscapeWon = (base: Rolls): number => base.findIndex((r) => r.label.endsWith(":scramble") && (r.band === "ESCAPED" || r.band === "CLEAN_ESCAPE"));
    const PARTS: readonly Part[] = [
      {
        name: "the throwaway rule",
        block: outsParts({ throwawayRule: true }),
        cut: (base) => {
          const tick = vi.mocked(throwawayLegalInPocket).mock.calls[0]?.[0].tick;
          return tick === undefined ? undefined : fromTick(base, tick);
        },
        dice: "MOVES",
      },
      { name: "the scramble start, ZERO_GAIN_ONLY", block: outsParts({ scrambleStart: "ZERO_GAIN_ONLY" }), cut: () => undefined, dice: "NEVER" },
      {
        name: "the scramble start, EVERY_RUN",
        block: outsParts({ scrambleStart: "EVERY_RUN" }),
        cut: (base) => {
          const k = base.findIndex((r) => r.label.includes("/carrier/scramble/"));
          return k < 0 ? undefined : k;
        },
        dice: "MAY",
      },
      ...(["HOLD", "TODAYS_PATH", "SECOND_ESCAPE", "BELOW_30"] as const).map(
        (whenSpent): Part => ({
          name: `the escape cap, ${whenSpent}`,
          block: outsParts({ escapeCap: { maxPerPlay: 1, whenSpent } }),
          cut: (base) => {
            const first = base.findIndex((r) => r.label.endsWith(":scramble"));
            if (first < 0) return undefined;
            const k = base.findIndex((r, i) => i > first && /:(movement|clean)$/.test(r.label));
            return k < 0 ? undefined : k;
          },
          // SECOND_ESCAPE's second roll is the one s5a's clean pick would draw with his move used.
          dice: whenSpent === "SECOND_ESCAPE" ? "MAY" : "MOVES",
          minCut: 5,
        }),
      ),
      {
        name: "the escape cap, CONTAINED_DOES_NOT_SPEND",
        block: outsParts({ escapeCap: { maxPerPlay: 1, whenSpent: "CONTAINED_DOES_NOT_SPEND" } }),
        cut: () => undefined,
        dice: "NEVER",
      },
      {
        // 2.4: the first escape roll keeps its die and moves its total and target.
        name: "pursuit",
        block: outsParts({ pursuit: { speedBaseline: 70, speedDivisor: 5, mobilityDivisor: 10, mobilityCentering: 7 } }),
        cut: (base) => {
          const k = base.findIndex((r) => r.label.endsWith(":scramble"));
          return k < 0 ? undefined : k + 1;
        },
        dice: "MOVES",
      },
      {
        name: "no late horizon sack",
        block: outsParts({ noLateHorizonSack: true }),
        cut: (base) => {
          const late = S5_TUNABLES.clock.maxTick - S5_TUNABLES.scramble.pursuitSeconds;
          const k = base.findIndex((r) => r.label.endsWith(":scramble") && (r.tick ?? 0) > late && (r.band === "ESCAPED" || r.band === "CLEAN_ESCAPE"));
          return k < 0 ? undefined : k + 1;
        },
        dice: "MOVES",
        minCut: 3,
      },
      // 2.6 publishes the side (P11, on its decision) and moves no die.
      { name: "escape direction", block: outsParts({ direction: true }), cut: () => undefined, dice: "NEVER" },
      {
        // 2.7 (with the direction it needs): the first escape roll keeps its die and moves its target.
        name: "the side-aware catch",
        block: outsParts({ direction: true, sideCatch: { perLiveThreat: 10, perUnregistered: 15 } }),
        cut: (base) => {
          const k = base.findIndex((r) => r.label.endsWith(":scramble"));
          return k < 0 ? undefined : k + 1;
        },
        dice: "MOVES",
      },
      {
        // 2.8 under SEEN: the play's first caught escape roll keeps its die; the contest at the catch comes after it.
        name: "the caught escape as contact, SEEN",
        block: outsParts({ caughtAsContact: true, caughtSeen: "SEEN" }),
        cut: (base) => {
          const k = base.findIndex((r) => r.label.endsWith(":scramble") && r.band === "CAUGHT_FROM_BEHIND");
          return k < 0 ? undefined : k + 1;
        },
        dice: "MOVES",
      },
      {
        // 2.8's unseen leaf, with the side-aware catch (and its direction): the first escape roll keeps its die.
        name: "the caught escape as contact, UNSEEN_IF_UNREGISTERED, with the side-aware catch",
        block: outsParts({ direction: true, sideCatch: { perLiveThreat: 10, perUnregistered: 15 }, caughtAsContact: true, caughtSeen: "UNSEEN_IF_UNREGISTERED" }),
        cut: (base) => {
          const k = base.findIndex((r) => r.label.endsWith(":scramble"));
          return k < 0 ? undefined : k + 1;
        },
        dice: "MOVES",
      },
      {
        // 2.9: the drill's dice come after the play's first escape he won, on their own family; the
        // openness it gives moves the dice after them.
        name: "the drill",
        block: outsParts({ drill: true }),
        cut: (base) => {
          const k = firstEscapeWon(base);
          return k < 0 ? undefined : k + 1;
        },
        dice: "MOVES",
        adds: /\/movement\/t#:drill:[^/:]+$/,
      },
      {
        // 2.10 (with the direction and the drill it needs) draws no die of its own: the drill's dice
        // come where 2.9's do, and the steps it sizes move the dice after them.
        name: "the side-aware drill",
        block: outsParts({ direction: true, drill: true, drillBySide: true }),
        cut: (base) => {
          const k = firstEscapeWon(base);
          return k < 0 ? undefined : k + 1;
        },
        dice: "MOVES",
        adds: /\/movement\/t#:drill:[^/:]+$/,
      },
      {
        // 2.11: the pick's die is drawn at the deadline, where s5a's run draws its first carrier die
        // (or at the end of the play, for a run that draws none); a THROWAWAY ends the play there.
        name: "the deadline pick",
        block: outsParts({ deadlinePick: { runMargin: 1 } }),
        cut: (base, arm) => {
          const pick = arm.find((r) => r.label.endsWith(":deadline"));
          if (pick === undefined) return undefined;
          const k = base.findIndex((r) => (r.tick ?? 0) >= (pick.tick ?? 0) && r.label.includes("/carrier/scramble/"));
          return k < 0 ? base.length : k;
        },
        dice: "MOVES",
        adds: /\/movement\/t#:deadline$/,
      },
      // 2.12 writes PLAY_START's marker and moves no die.
      { name: "the failed scramble scored as a sack", block: outsParts({ failedScrambleSack: true }), cut: () => undefined, dice: "NEVER" },
    ];
    const SEEDS = 30;

    it("each part alone draws s5a's rolls up to its own cut, and adds no family but its own (27, 28)", () => {
      for (const part of PARTS) {
        const baseKinds = new Set<string>();
        const armFamilies = new Set<string>();
        let cutPlays = 0;
        let differ = 0;
        for (const { name, tunables, fixtures } of BASES) {
          for (const [fixture, build] of fixtures()) {
            for (let i = 0; i < SEEDS; i++) {
              const seed = `paired-s6-${part.name}-${fixture}-${i}`;
              const { state, calls } = build();
              vi.mocked(throwawayLegalInPocket).mockClear();
              const base: Rolls = ticked(simulatePassPlay(state, calls, seed, tunables).events);
              const arm: Rolls = lifted(playS6(state, calls, seed, withOuts(tunables, part.block)));
              for (const r of base) baseKinds.add(kind(family(r.label)));
              for (const r of arm) armFamilies.add(family(r.label));
              const cut = part.cut(base, arm);
              if (cut !== undefined) cutPlays += 1;
              const n = cut ?? Math.max(base.length, arm.length);
              expect(arm.slice(0, n).map((r) => [r.label, r.raw]), `${part.name} ${name} ${seed}`).toEqual(base.slice(0, n).map((r) => [r.label, r.raw]));
              if (JSON.stringify(arm.map((r) => [r.label, r.raw])) !== JSON.stringify(base.map((r) => [r.label, r.raw]))) differ += 1;
            }
          }
        }
        const added = [...armFamilies].filter((f) => !f.includes("/carrier/") && !baseKinds.has(kind(f)));
        expect(added.filter((f) => part.adds === undefined || !part.adds.test(f)), `${part.name}: ${JSON.stringify(added)}`).toEqual([]);
        if (part.adds !== undefined) expect(added.length, `${part.name} adds its family`).toBeGreaterThan(0);
        if (part.dice === "NEVER") expect(differ, part.name).toBe(0);
        else expect(cutPlays, part.name).toBeGreaterThan(part.minCut ?? 20);
        // The part acts: some plays part from the base after their cut.
        if (part.dice === "MOVES") expect(differ, part.name).toBeGreaterThan(0);
      }
    });

    it("the whole step: no RollDetail twice in a play, and no step-7 label (29)", () => {
      // Every part on, the recommended answer where a part has more than one: the bundles' block.
      const together = OUTS_FILED;
      const LATER = /:contact(:|$)|:dodge(:|$)|:alarm(:|$)/;
      let rolls = 0;
      let drills = 0;
      let deadlines = 0;
      for (const { name, tunables, fixtures } of BASES) {
        for (const [fixture, build] of fixtures()) {
          for (let i = 0; i < SEEDS; i++) {
            const { state, calls } = build();
            const labels = lifted(playS6(state, calls, `s6-once-${fixture}-${i}`, withOuts(tunables, together))).map((r) => r.label);
            rolls += labels.length;
            drills += labels.filter((l) => l.includes(":drill:")).length;
            deadlines += labels.filter((l) => l.endsWith(":deadline")).length;
            expect(new Set(labels).size, `${name} ${fixture} ${i}`).toBe(labels.length);
            expect(labels.filter((l) => LATER.test(l)), `${name} ${fixture} ${i}`).toEqual([]);
          }
        }
      }
      expect(rolls).toBeGreaterThan(1000);
      expect(drills).toBeGreaterThan(20);
      expect(deadlines).toBeGreaterThan(5);
    });

    it("the whole step in a game-shaped run: no RollDetail twice, over s5a only the drill's and the pick's families, the caught escape's contest on step 4's (29)", () => {
      const NEW_AT_ESCAPE = /\/movement\/t#:(deadline|drill:[^/:]+)$/;
      const CONTEST = /\/rush\/t#\/[^/:]+:(contest|contest:[^/:]+|contest2)$/;
      const LATER = /:contact(:|$)|:dodge(:|$)|:alarm(:|$)/;
      const ROUNDS = 12;
      const seen = { plays: 0, rolls: 0, drills: 0, deadlines: 0, caughtContests: 0 };
      for (const { name, tunables, fixtures } of BASES) {
        const baseKinds = new Set<string>();
        const armFamilies = new Set<string>();
        const inGame = new Map<string, string>();
        let playNumber = 0;
        let gameId: Parameters<typeof simulatePassPlay>[0]["gameId"] | undefined;
        for (let round = 0; round < ROUNDS; round++) {
          for (const [fixture, build] of fixtures()) {
            const { state, calls } = build();
            gameId ??= state.gameId;
            playNumber += 1;
            const at = { ...state, gameId, playNumber };
            const where = `${name} play ${playNumber} (${fixture})`;
            const arm: Rolls = lifted(playS6(at, calls, "s6-whole-step", withOuts(tunables, OUTS_FILED)));
            const base: Rolls = ticked(simulatePassPlay(at, calls, "s6-whole-step", tunables).events);
            for (const r of base) baseKinds.add(kind(family(r.label)));
            for (const r of arm) {
              expect(inGame.get(r.label), `${where}: ${r.label} first drawn at ${inGame.get(r.label) ?? "-"}`).toBeUndefined();
              inGame.set(r.label, where);
              armFamilies.add(family(r.label));
              expect(LATER.test(r.label), `${where}: ${r.label}`).toBe(false);
            }
            // The contest at a caught escape: the next roll after a CAUGHT_FROM_BEHIND escape roll, on its tick.
            for (const [k, r] of arm.entries()) {
              const next = arm[k + 1];
              if (!r.label.endsWith(":scramble") || r.band !== "CAUGHT_FROM_BEHIND" || next === undefined || next.tick !== r.tick || !next.label.includes("/rush/")) continue;
              expect(family(next.label), where).toMatch(CONTEST);
              seen.caughtContests += 1;
            }
            seen.plays += 1;
            seen.rolls += arm.length;
            seen.drills += arm.filter((r) => r.label.includes(":drill:")).length;
            seen.deadlines += arm.filter((r) => r.label.endsWith(":deadline")).length;
          }
        }
        const added = [...armFamilies].filter((f) => !f.includes("/carrier/") && !baseKinds.has(kind(f)));
        expect(added.filter((f) => !NEW_AT_ESCAPE.test(f)), `${name}: ${JSON.stringify(added)}`).toEqual([]);
        expect(added.some((f) => f.endsWith(":deadline")), `${name}: the pick's family`).toBe(true);
        expect(added.some((f) => f.includes(":drill:")), `${name}: the drill's family`).toBe(true);
      }
      // 336 plays, 7785 rolls, 94 drill dice, 30 picks and 4 caught escapes' contests on these seeds (MEASURED).
      expect(seen.rolls).toBeGreaterThan(5000);
      expect(seen.drills).toBeGreaterThan(50);
      expect(seen.deadlines).toBeGreaterThan(20);
      expect(seen.caughtContests).toBeGreaterThan(2);
    });
  });

  /**
   * ADR-089 step 7 (R-4, plan §8.2), for the parts built so far (2.1, the looks; 2.2, their readers; 2.3, the alarm;
   * 2.4, SIDESTEP; 2.5, SLIDE_POCKET and slide-sooner; 2.6, the step-up sized by the drop; 2.7, the ranked contact
   * choice; 2.8, the rating signs and the trait counted once; 2.9, the one roll). Since 2.8 a tree with the looks
   * leaves the pocketAwareness trait's budget term out, so a base without the looks that one is paired with leaves it
   * out too (`withoutTraitBudget`; the fixtures' qb1 holds the trait); since ruling E the one roll leaves it out as
   * well (its roll carries the trait's +10), so its bases leave it out too:
   *  30. a look is one `pocket_sense` CHECK on the play's own `sight` fork (`<play>/sight/t<tick>/<rusherId>:sense` or
   *      `:return`), so a play with the looks draws the base's stream dice roll for roll up to its cut, and its records
   *      add that one family and nothing else. The cut is the base's first roll on or after the tick of the play's
   *      first look that does not register him EARLY (MISSED or LATE): until then every man on his list was
   *      registered EARLY before he joined it, so every reader reads the list it read before step 7 and no LATE man
   *      sets must act; a play with no such look draws them all;
   *  31. no RollDetail twice in a play, the records' rolls counted with the stream's, nor in a game-shaped run of plays
   *      numbered 1 to N as a game numbers them; no `:alarm` on these arms, which carry none, and no `:feel`,
   *      `:contact` or `:dodge` label yet;
   *  32. 2.2's readers (must act's registered part, the LATE read penalty, the picks' list, the escape roll's terms
   *      and catcher, seen at contact, and the information arms J8 and J9) draw no die of their own: after each cut no
   *      stream family is new over the base's (the carrier's labels left out and the rush bucket's men read as one,
   *      as step 6's pairing reads them), and some plays part from the base after their cut.
   *  33. 2.3's alarm (arm J2 on H0's tree; its block on the shape-S test tree, S7W, which reads the INTERIOR lane;
   *      the alarm under the looks): an alarm's pick is one `pocket_movement` CHECK, one d100 on
   *      `<play>/movement/t<tick>/<rusherId>:alarm`, and must act's pick over his setter's table draws today's
   *      `t<tick>:movement` die, so a play with the alarm draws its base's stream dice roll for roll up to its cut,
   *      the first `:alarm` or `:movement` roll (under the looks, or their own cut if it comes first), must act's own
   *      die included; after it the alarm's is the one stream family new over the base's, and FIRST_LOOK's
   *      registration draws none (no `pocket_sense` record);
   *  34. AM-4's roll audit items 5 and 6, live: no `:alarm` on a tick that draws must act's `:movement` (the alarm
   *      counts as fired, folded into must act's one pick), and at most one `:alarm` a rusher a play;
   *  35. no RollDetail twice in a play, nor in a game-shaped run, under the alarm; no later part's label but `:alarm`;
   *  36. 2.4's sidestep (arm J3 on H0's tree, its block on the shape-S test tree, the alarm's SIDESTEP rows on both,
   *      the sidestep under the looks), each against its tree without it: a SIDESTEP is offered only in a pick's
   *      list, so the play draws its base's stream dice roll for roll up to the first `:alarm` or `:movement` roll,
   *      that die included (the same label and face; only the list it reads may differ); after it the dodge's two
   *      are the only stream families new over the base's, the rusher's `<play>/rush/t<tick>/<rusherId>:dodge` and
   *      the quarterback's `<play>/rush/t<tick>/<quarterbackId>:dodge:<rusherId>`, on the play's own rush fork;
   *  37. AM-20 `sidestep`, live: at most one `:dodge` a play, its quarterback's face right after the rusher's on the
   *      same tick and naming him, and no arrival contest (`:contest`, `:contest2`, a caught escape's) drawn before it
   *      on its tick;
   *  38. no RollDetail twice in a play, nor in a game-shaped run, under the sidestep; no later part's label but
   *      `:alarm` and `:dodge`;
   *  39. 2.5's slide (arm J4 on H0's tree, its block on the shape-S test tree, J2RW's block on both, the slide
   *      under the looks), each against its tree without it (J2RW's: the tables without SLIDE_POCKET): a
   *      SLIDE_POCKET is offered only in a pick's list (an alarm's, must act's, or the clean pick's MOVE), so the
   *      play draws its base's stream dice roll for roll up to the first `:alarm`, `:movement` or `:clean` roll,
   *      that die included (the same label and face; only the list it reads may differ); after it no stream family
   *      is new over the base's: the slide draws no die (its side is D15's rule on the pick's face, its delays and
   *      slide-sooner none);
   *  40. AM-20 `slide`, live: at most one SLIDE_POCKET decision a play, in all, its record right after its pick's
   *      `pocket_movement` CHECK on the same tick, then only its own `RUSH_THREAT` publications, and the event that
   *      ends them is one the tick order allows after a pick: the next TICK, the same tick's next `:alarm`
   *      `pocket_movement` CHECK, or the play's end;
   *  41. no RollDetail twice in a play, nor in a game-shaped run, under the slide; no later part's label but
   *      `:alarm` and `:dodge`;
   *  42. 2.6's step-up sized by the drop (arm J5 on H0's tree, its block on the shape-S test tree in shotgun and under
   *      center, the sizing under the looks, the sizing with the sidestep), each against its tree without it: the walk
   *      draws no die (its size is the card's drop; its table reads the threat's approach and alignment, the book and
   *      the dodges), so the play draws its base's stream dice roll for roll before its first STEP_UP decision; after
   *      it no stream family is new over the base's, and some plays part from the base after it;
   *  43. no RollDetail twice in a play, the records' rolls counted with the stream's, nor in a game-shaped run, under
   *      the sizing; no later part's label but `:alarm` and `:dodge`;
   *  44. 2.7's contact choice (arm J6 on H0's tree, its block on the shape-S test tree, the choice beside the
   *      sidestep, every part built so far with it under the looks, at the stand-in look target and at a hard one),
   *      each against its tree without it: the choice acts only at the contact site, so the play draws its base's
   *      stream dice roll for roll before the contact site's first act (his `:contact` pick, or under the looks a
   *      NEVER man's contest, which is the base's own); after it `:contact`, one d100 on
   *      `<play>/movement/t<tick>/<rusherId>:contact`, is the one stream family new over the base's;
   *  45. no RollDetail twice in a play, the records' rolls counted with the stream's, nor in a game-shaped run, under
   *      the contact choice; at most one `:contact` a rusher a tick, on the play's own movement fork, on a tick he
   *      stands ARRIVED; no later part's label but `:alarm`, `:dodge` and `:contact`;
   *  46. 2.8's signs (arm J7 on H0's tree, its block on the shape-S test tree at qb1's poise and at poise 30, J0 on
   *      the shape-S test tree and J0's block on H0's tree), each against its tree without them: the signs draw no
   *      die (they move HOLD's appeal on a pick's list; poise stays on that pick's die), so the play draws its
   *      base's stream dice roll for roll up to the first pick that ranks HOLD (an `:alarm` or a `:movement` roll;
   *      the clean pick, the deadline pick and the contact choice rank none), that die included (the same label and
   *      face; only the list it reads may differ); after it no stream family is new over the base's; at poise 70 the
   *      signs move no appeal, and the play is its base's, event for event, its records too;
   *  47. no RollDetail twice in a play, the records' rolls counted with the stream's, nor in a game-shaped run, under
   *      J0's whole first half and under J7; no later part's label but `:alarm`, `:dodge` and `:contact`;
   *  48. 2.9's one roll (alone on the shape-S test tree at the stand-in target and at 60, on H0's tree, and on H0's
   *      tree with none registering), each against its tree without it: a roll is one `pocket_sense` CHECK on the
   *      play's own `sight` fork (`<play>/sight/t<tick>/<rusherId>:sense` or `:return`), so the play draws its base's
   *      stream dice roll for roll up to its cut (item 30's: the base's first roll on or after the tick of the play's
   *      first roll that does not register him EARLY), its records add that one family and nothing else, and its
   *      readers draw no die: after the cut no stream family is new over the base's, and a play that parts from the
   *      base has a cut;
   *  49. no RollDetail twice in a play, the records' rolls counted with the stream's, nor in a game-shaped run, under
   *      the one roll alone and J10's whole tree on the shape-S test tree and on H0's; no later part's label but
   *      `:alarm`, `:dodge` and `:contact`;
   *  50. the whole first half (J0's and J10's, each on the shape-S test tree and on H0's), each against its tree
   *      without the sight block: every roll family it draws that its base does not (a scramble's carrier families
   *      aside) is one of plan 2.11's six first-half families (`/sight/t#/<id>:sense` and `:return`,
   *      `/movement/t#/<id>:alarm` and `:contact`, `/rush/t#/<id>:dodge` and `/rush/t#/<qb>:dodge:<id>`), and each
   *      of the six is drawn.
   *  51. 2.12's guess (arm JF1 on the shape-S test tree and J0's block with his guess on H0's tree, each at both tick
   *      readings), each against its tree's J0: his miss for a man is one `pocket_feel` CHECK on the play's own
   *      `sight` fork (`<play>/sight/t<tick>/<rusherId>:feel`), drawn at the man's first registration, at most one a
   *      rusher a play, its record right after the `pocket_sense` record of the look that registers him and naming
   *      it (a bull rusher registered at his push window has a `:feel` that names none, and no look registered him
   *      before it), so the play draws its base's stream dice roll for roll up to its cut (the base's first roll on
   *      or after the tick of the play's first `:feel`), its records before that `:feel` are its base's, its records
   *      add that one family to the looks', and its readers draw no die: no stream family is new over the base's (a
   *      scramble's carrier families aside), and some plays part from the base after their cut; no RollDetail twice in
   *      a play, the records' rolls (the looks and the misses) counted with the stream's, nor in a game-shaped run,
   *      under his guess on each tree; no later part's label but `:alarm`, `:dodge`, `:contact` and `:feel`.
   *  52. 2.13's feel for the tackle box (`/movement/t#:box`): drawn by hand on a play's own movement fork, its die
   *      is one d100 with no modifier on `<play>/movement/t<tick>:box`, one a tick (either tackle-box answer draws
   *      the same die; only the rating it is read against moves), the same seed giving the same face, in a family no
   *      label drawn on 2.12's trees (its arms and their J0s) shares; at the truth no die at all. In play it is
   *      drawn only at its one reader, the hemmed-in pick (item 53), so a tree that turns it on (and must carry that
   *      pick) plays, and every `:box` it draws is a record on the tick of a `:hemmed` CHECK; JF, which carries the
   *      grounding call beside them (built since 2.15), plays too (`pocketGrounding.test.ts` holds the call's die).
   *  53. 2.14's hemmed-in pick (JF2's block without the call under each tackle-box answer and JFT's without the
   *      call, each against its tree's J0, and JF's without the call against its tree's JF1, on the shape-S test
   *      tree and on H0's tree): the pick is one `pocket_movement` CHECK in the stream on
   *      `<play>/movement/t<tick>:hemmed`, at most one a play, and the box feel it reads one `box_feel` record on
   *      `<play>/movement/t<tick>:box`, at most one a play, standing just before the pick on its tick and named by
   *      its rollRef (under JFT none, and the pick names none), so the play draws its base's stream dice roll for
   *      roll up to the `:hemmed` die, its records standing before the pick are its base's, and a play with no pick
   *      is its base's roll for roll and record for record; after the pick no stream family is new over the base's
   *      but `/movement/t#:hemmed` and the drill's `/movement/t#:drill:<id>` (step 6's family; a scramble's carrier
   *      families aside), and no record family but `/movement/t#:box`; no RollDetail twice in a play, the records'
   *      rolls counted with the stream's, nor in a game-shaped run, on each tree; no label of the call, which these
   *      trees do not carry (the officials' `:hemmed/officials`, plan §2.15, `pocketGrounding.test.ts`).
   *  54. (in `pocketGrounding.test.ts`, where the devices that force a wrong throwaway live) on JF and on JF2 with the
   *      call, a wrong throwaway forced: per play the `:hemmed/officials` rolls over the whole stream are as many as its
   *      FOULs, each the officials' CHECK on the pick's tick on the pick's label's officials child; no RollDetail twice
   *      across the stream and the records, in a play and in a game-shaped run.
   *  55. the whole second half (JF and JF under COUNT on the shape-S test tree, JF's block on H0's tree), each against
   *      its tree's J0 (a feel block without the sight block is refused, so J0's tree is the base a feel part is read
   *      against, not H0): every roll family it draws, in the stream and the records, that its base does not (a
   *      scramble's carrier families aside) is one of the second half's: `/sight/t#/<id>:feel`, `/movement/t#:box`,
   *      `/movement/t#:hemmed` and, under CALL only, the officials' `/movement/t#:hemmed/officials`; the drill's
   *      `/movement/t#:drill:<id>` is step 6's family, not counted as new; each of the first three is drawn on each tree,
   *      in its plays and in its game-shaped run (the officials' only at a wrong throwaway, item 54's); no RollDetail
   *      twice in a play, the records' rolls counted with the stream's, nor in a game-shaped run, on each tree, and under
   *      COUNT no officials' label at all. Each part alone against the same base, up to the first tick it acts, is items
   *      51 to 53 and, for the call, the COUNT pairing in `pocketGrounding.test.ts`, on the shape-S test tree and on
   *      H0's (COUNT's stream is CALL's with the call's events taken out). Whole games under JF, JF under COUNT and JF's
   *      block on H0's tree, the play seam's, are in `pocketGrounding.test.ts` too, each of the first three drawn in
   *      each tree's games (this stage's stricter reading of "no RollDetail twice": a game as well as a play).
   */
  describe("step 7 (R-4)", () => {
    const SEEDS = 20;
    const LOOK = /\/sight\/t\d+\.\d\/[^/:]+:(sense|return)$/;
    const LATER = /:alarm(:|$)|:feel(:|$)|:box(:|$)|:contact(:|$)|:dodge(:|$)|:hemmed(:|$)/;
    const streamRolls = (play: Step7Play): [string, number][] => allRolls(play.events).map((r) => [r.roll.rngLabel, r.roll.raw]);
    /** Every roll the step-7 records carry: the looks' (`pocket_sense`) and, since 2.12, his misses' (`pocket_feel`) and the box feel's (`box_feel`); a decision record carries none. */
    const recordRolls = (play: Step7Play): [string, number][] =>
      play.records.flatMap((r) => (r.kind === "decision" ? [] : [[r.payload.roll.rngLabel, r.payload.roll.raw] as [string, number]]));
    const kind = (f: string): string => f.replace(/\/rush\/t#\/[^/:]+/, "/rush/t#/*").replace(/:contest:[^/:]+$/, ":contest:*");
    const ticked = (events: readonly MatchEventEnvelope[]) => {
      const tickOfSeq = new Map(events.map((e) => [e.seq, (e.event as { tick?: number }).tick]));
      return allRolls(events).map((r) => ({ label: r.roll.rngLabel, raw: r.roll.raw, tick: tickOfSeq.get(r.seq) }));
    };
    /** The tick of the play's first look that does not register him EARLY (its label's), if any. */
    const cutTickOf = (play: Step7Play): number | undefined => {
      const first = play.records.find((r) => r.kind === "pocketSense" && r.payload.band !== "EARLY");
      if (first?.kind !== "pocketSense") return undefined;
      return Number(/\/sight\/t(\d+\.\d)\//.exec(first.payload.roll.rngLabel)![1]);
    };
    /** R-4's cut: the base's first roll on or after that tick, a roll before the first TICK (no tick) falling before it (the base's whole stream when it has none there). */
    const cutOf = (play: Step7Play, base: ReturnType<typeof ticked>): number | undefined => {
      const t = cutTickOf(play);
      if (t === undefined) return undefined;
      const k = base.findIndex((r) => (r.tick ?? -1) >= t - 1e-9);
      return k < 0 ? base.length : k;
    };
    const pictured = PASS_FIXTURES.map(([name, build]) => [
      `${name}, pictured`,
      () => {
        const { state, calls } = build();
        return { state, calls: withPicture(state, calls) };
      },
    ] as const);
    const h0Fixtures: readonly (readonly [string, () => { state: Parameters<typeof simulatePassPlay>[0]; calls: Parameters<typeof simulatePassPlay>[1] }])[] = [
      ...pictured,
      ["front +2", () => {
        const f = frontWithPicture({ extras: 2 });
        return { state: f.scenario.state, calls: f.calls };
      }],
    ];
    /** H0's tree with the looks at `over` on the filed registration: no look registers at a target of 1000. */
    const h0Looks = (over: Partial<LooksRegistration>): Tunables =>
      withStep7(withOuts(S7_TUNABLES, OUTS_UNSEEN), { sight: { registration: { ...LOOKS_FILED, ...over } } });
    /** The bases without the looks, the pocketAwareness trait's budget term at 0 as the looks leave it (2.8). */
    const S7W_BASE = withoutTraitBudget(withOuts(S7W_TUNABLES, OUTS_UNSEEN));
    const H0_BASE = withoutTraitBudget(withOuts(S7_TUNABLES, OUTS_UNSEEN));
    const ARMS: readonly { readonly name: string; readonly arm: Tunables; readonly base: Tunables; readonly fixtures: readonly (readonly [string, () => { state: Parameters<typeof simulatePassPlay>[0]; calls: Parameters<typeof simulatePassPlay>[1] }])[] }[] = [
      { name: "J1 on the shape-S test tree", arm: J1_TUNABLES, base: S7W_BASE, fixtures: PASS_FIXTURES },
      { name: "J1 on H0's tree", arm: withStep7(withOuts(S7_TUNABLES, OUTS_UNSEEN), { sight: SIGHT_LOOKS }), base: H0_BASE, fixtures: h0Fixtures },
      { name: "J1 on H0's tree, no look registers", arm: h0Looks({ target: 1000 }), base: H0_BASE, fixtures: h0Fixtures },
      { name: "J8 on H0's tree, no look registers", arm: h0Looks({ target: 1000, readPenalty: "REGISTERED_ONLY" }), base: H0_BASE, fixtures: h0Fixtures },
      { name: "J9 on H0's tree, no look registers", arm: h0Looks({ target: 1000, never: "LITERAL" }), base: H0_BASE, fixtures: h0Fixtures },
    ];

    it("the looks draw the base's stream dice roll for roll up to their cut, and add only their own family on the sight fork (30)", () => {
      let looks = 0;
      let cutPlays = 0;
      let snapCompared = 0;
      for (const { name, arm, base, fixtures } of ARMS) {
        for (const [fixture, build] of fixtures) {
          for (let i = 0; i < SEEDS; i++) {
            const { state, calls } = build();
            const declared = withDeclaredAlignments(state, calls, arm);
            const seed = `paired-s7-${fixture}-${i}`;
            const withLooks = playS7(state, declared, seed, arm);
            const without = playS7(state, declared, seed, base);
            const where = `${name} ${fixture} ${i}`;
            const armRolls = ticked(withLooks.events);
            const baseRolls = ticked(without.events);
            const cut = cutOf(withLooks, baseRolls);
            if (cut !== undefined) cutPlays += 1;
            // A play cut at the snap still compares every roll before its first tick.
            if (cut !== undefined && cut > 0 && cutTickOf(withLooks) === 0) snapCompared += 1;
            const n = cut ?? Math.max(armRolls.length, baseRolls.length);
            expect(armRolls.slice(0, n).map((r) => [r.label, r.raw]), where).toEqual(baseRolls.slice(0, n).map((r) => [r.label, r.raw]));
            expect(without.records, where).toEqual([]);
            const added = recordRolls(withLooks);
            expect(added.length, where).toBe(withLooks.records.length);
            for (const [label] of added) expect(label, where).toMatch(LOOK);
            // The look's label is the play's own: the stream's rush labels share its prefix.
            const rush = streamRolls(withLooks).find(([l]) => l.includes("/rush/"))?.[0];
            if (rush !== undefined) for (const [label] of added) expect(label.slice(0, label.indexOf("/sight/")), where).toBe(rush.slice(0, rush.indexOf("/rush/")));
            looks += added.length;
          }
        }
      }
      // MEASURED on these seeds (2026-12-03, step7/fix410/build/logs/eng-a/measure/e3-draft.log): 1,100 looks,
      // 236 plays with a cut, 126 of them cut at the snap (398 rolls compared before their first tick).
      expect(looks).toBeGreaterThan(100);
      expect(cutPlays).toBeGreaterThan(20);
      expect(snapCompared).toBeGreaterThan(60);
    });

    it("the readers draw no die of their own: after each cut no stream family is new over the base's, and some plays part from the base (32)", () => {
      let parted = 0;
      for (const { name, arm, base, fixtures } of ARMS) {
        const baseKinds = new Set<string>();
        const armFamilies = new Set<string>();
        for (const [fixture, build] of fixtures) {
          for (let i = 0; i < SEEDS; i++) {
            const { state, calls } = build();
            const declared = withDeclaredAlignments(state, calls, arm);
            const seed = `paired-s7-${fixture}-${i}`;
            const withLooks = playS7(state, declared, seed, arm);
            const armRolls = ticked(withLooks.events);
            const baseRolls = ticked(playS7(state, declared, seed, base).events);
            for (const r of baseRolls) baseKinds.add(kind(family(r.label)));
            for (const r of armRolls) armFamilies.add(family(r.label));
            const same = JSON.stringify(armRolls.map((r) => [r.label, r.raw])) === JSON.stringify(baseRolls.map((r) => [r.label, r.raw]));
            // A play that parts from the base has a cut: the readers act only on a man not registered EARLY.
            if (!same) {
              expect(cutTickOf(withLooks), `${name} ${fixture} ${i}`).toBeDefined();
              parted += 1;
            }
          }
        }
        const added = [...armFamilies].filter((f) => !f.includes("/carrier/") && !baseKinds.has(kind(f)));
        expect(added, `${name}: ${JSON.stringify(added)}`).toEqual([]);
      }
      // MEASURED on these seeds: see the stage note (part-2.2.md).
      expect(parted).toBeGreaterThan(20);
    });

    it("no RollDetail twice in a play, the looks counted, nor in a game-shaped run; no later part's label yet (31)", () => {
      const ROUNDS = 8;
      let plays = 0;
      let looks = 0;
      for (const { name, arm, fixtures } of ARMS) {
        const inGame = new Map<string, string>();
        let playNumber = 0;
        let gameId: Parameters<typeof simulatePassPlay>[0]["gameId"] | undefined;
        for (let round = 0; round < ROUNDS; round++) {
          for (const [fixture, build] of fixtures) {
            const { state, calls } = build();
            gameId ??= state.gameId;
            playNumber += 1;
            const at = { ...state, gameId, playNumber };
            const where = `${name} play ${playNumber} (${fixture})`;
            const play = playS7(at, withDeclaredAlignments(at, calls, arm), "s7-whole-step", arm);
            const labels = [...streamRolls(play), ...recordRolls(play)].map(([l]) => l);
            expect(new Set(labels).size, where).toBe(labels.length);
            for (const l of labels) {
              expect(inGame.get(l), `${where}: ${l} first drawn at ${inGame.get(l) ?? "-"}`).toBeUndefined();
              inGame.set(l, where);
              expect(LATER.test(l), `${where}: ${l}`).toBe(false);
            }
            plays += 1;
            looks += recordRolls(play).length;
          }
        }
      }
      expect(plays).toBeGreaterThan(50);
      expect(looks).toBeGreaterThan(50);
    });

    const ALARM_LABEL = /\/movement\/t(\d+\.\d)\/([^/:]+):alarm$/;
    const MUST_ACT_LABEL = /\/movement\/t(\d+\.\d):movement$/;
    const alarmFamily = (f: string): string => f.replace(/\/movement\/t#\/[^/:]+:alarm$/, "/movement/t#/*:alarm");
    /** The shape-S test tree's fixtures (no picture): the pass fixtures, which end with the bull rusher. */
    const bullRush = PASS_FIXTURES;
    const ALARM_ARMS: readonly { readonly name: string; readonly arm: Tunables; readonly base: Tunables; readonly fixtures: typeof h0Fixtures; readonly looks: boolean }[] = [
      { name: "J2 on H0's tree", arm: J2_TUNABLES, base: S7_TUNABLES, fixtures: h0Fixtures, looks: false },
      { name: "J2's block on the shape-S test tree", arm: J2W_TUNABLES, base: S7W_TUNABLES, fixtures: bullRush, looks: false },
      {
        name: "the alarm under the looks on H0's tree",
        arm: withStep7(withOuts(S7_TUNABLES, OUTS_UNSEEN), { sight: { registration: LOOKS_FILED, alarm: { tables: ALARM_TABLES_J2 } } }),
        base: H0_BASE,
        fixtures: h0Fixtures,
        looks: true,
      },
    ];

    it("the alarm draws the base's stream dice roll for roll up to its cut, must act's die included, and adds only its own family (33)", () => {
      let alarms = 0;
      let cutAtMustAct = 0;
      let parted = 0;
      let snapCompared = 0;
      for (const { name, arm, base, fixtures, looks } of ALARM_ARMS) {
        const baseKinds = new Set<string>();
        const armFamilies = new Set<string>();
        for (const [fixture, build] of fixtures) {
          for (let i = 0; i < SEEDS; i++) {
            const { state, calls } = build();
            const declared = withDeclaredAlignments(state, calls, arm);
            const seed = `paired-s7-alarm-${fixture}-${i}`;
            const withAlarm = playS7(state, declared, seed, arm);
            const without = playS7(state, declared, seed, base);
            const where = `${name} ${fixture} ${i}`;
            const armRolls = ticked(withAlarm.events);
            const baseRolls = ticked(without.events);
            if (!looks) expect(withAlarm.records, where).toEqual([]);
            const first = armRolls.findIndex((r) => ALARM_LABEL.test(r.label) || MUST_ACT_LABEL.test(r.label));
            const looksCut = looks ? cutOf(withAlarm, baseRolls) : undefined;
            const n = Math.min(first < 0 ? Infinity : first, looksCut ?? Infinity, Math.max(armRolls.length, baseRolls.length));
            expect(armRolls.slice(0, n).map((r) => [r.label, r.raw]), where).toEqual(baseRolls.slice(0, n).map((r) => [r.label, r.raw]));
            // A play the looks cut at the snap still compares every roll before its first tick.
            if (looksCut !== undefined && n > 0 && cutTickOf(withAlarm) === 0) snapCompared += 1;
            // Must act's pick over the table draws today's die: the base's label and face at the same place.
            if (first >= 0 && first === n && MUST_ACT_LABEL.test(armRolls[first]!.label)) {
              expect([baseRolls[first]?.label, baseRolls[first]?.raw], where).toEqual([armRolls[first]!.label, armRolls[first]!.raw]);
              cutAtMustAct += 1;
            }
            // Each :alarm hangs off the play's own movement fork: the same play prefix as its rush dice.
            const rush = armRolls.find((x) => x.label.includes("/rush/"))?.label;
            for (const r of armRolls) if (ALARM_LABEL.test(r.label)) {
              alarms += 1;
              expect(r.label.slice(0, r.label.indexOf("/movement/")), where).toBe(rush?.slice(0, rush.indexOf("/rush/")));
            }
            if (JSON.stringify(armRolls.map((r) => [r.label, r.raw])) !== JSON.stringify(baseRolls.map((r) => [r.label, r.raw]))) parted += 1;
            for (const r of baseRolls) baseKinds.add(kind(family(r.label)));
            for (const r of armRolls) armFamilies.add(alarmFamily(family(r.label)));
          }
        }
        const added = [...armFamilies].filter((f) => !f.includes("/carrier/") && !baseKinds.has(kind(f)));
        expect(added.map((f) => f.slice(f.indexOf("/movement/"))), `${name}: ${JSON.stringify(added)}`).toEqual(added.length === 0 ? [] : ["/movement/t#/*:alarm"]);
      }
      // MEASURED on these seeds (2026-12-03, step7/fix410/build/logs/eng-a/measure/after-e2.log): 121 :alarm rolls, 46
      // plays cut at must act's die, 151 plays part.
      // MEASURED (2026-12-03, step7/fix410/build/logs/eng-a/measure/e3-draft.log): 6 plays the looks cut at the
      // snap (20 rolls compared before their first tick).
      expect(alarms).toBeGreaterThan(50);
      expect(cutAtMustAct).toBeGreaterThan(5);
      expect(parted).toBeGreaterThan(20);
      expect(snapCompared).toBeGreaterThan(0);
    });

    it("AM-4's items 5 and 6: no :alarm on must act's tick, at most one :alarm a rusher a play (34)", () => {
      let alarms = 0;
      let mustActs = 0;
      for (const { name, arm, fixtures } of ALARM_ARMS) {
        for (const [fixture, build] of fixtures) {
          for (let i = 0; i < SEEDS; i++) {
            const { state, calls } = build();
            const play = playS7(state, withDeclaredAlignments(state, calls, arm), `audit-s7-alarm-${fixture}-${i}`, arm);
            const where = `${name} ${fixture} ${i}`;
            const labels = allRolls(play.events).map((r) => r.roll.rngLabel);
            const alarmed = labels.flatMap((l) => (ALARM_LABEL.test(l) ? [ALARM_LABEL.exec(l)!] : []));
            const mustActTicks = new Set(labels.flatMap((l) => (MUST_ACT_LABEL.test(l) ? [MUST_ACT_LABEL.exec(l)![1]!] : [])));
            // (5) No :alarm CHECK on the tick must act draws its pick: the alarm there counts as fired.
            for (const m of alarmed) expect(mustActTicks.has(m[1]!), `${where}: ${m[0]}`).toBe(false);
            // (6) At most one :alarm a rusher a play.
            const men = alarmed.map((m) => m[2]!);
            expect(new Set(men).size, where).toBe(men.length);
            alarms += alarmed.length;
            mustActs += mustActTicks.size;
          }
        }
      }
      // MEASURED on these seeds (2026-12-03, step7/fix410/build/logs/eng-a/measure/after-e2.log): 122 :alarm rolls, 93
      // must-act picks.
      expect(alarms).toBeGreaterThan(50);
      expect(mustActs).toBeGreaterThan(50);
    });

    it("no RollDetail twice in a play, nor in a game-shaped run, under the alarm; no later part's label but :alarm (35)", () => {
      const ROUNDS = 8;
      const NOT_YET = /:feel(:|$)|:box(:|$)|:contact(:|$)|:dodge(:|$)|:hemmed(:|$)/;
      let plays = 0;
      let alarms = 0;
      for (const { name, arm, fixtures } of ALARM_ARMS) {
        const inGame = new Map<string, string>();
        let playNumber = 0;
        let gameId: Parameters<typeof simulatePassPlay>[0]["gameId"] | undefined;
        for (let round = 0; round < ROUNDS; round++) {
          for (const [fixture, build] of fixtures) {
            const { state, calls } = build();
            gameId ??= state.gameId;
            playNumber += 1;
            const at = { ...state, gameId, playNumber };
            const where = `${name} play ${playNumber} (${fixture})`;
            const play = playS7(at, withDeclaredAlignments(at, calls, arm), "s7-whole-step-alarm", arm);
            const labels = [...streamRolls(play), ...recordRolls(play)].map(([l]) => l);
            expect(new Set(labels).size, where).toBe(labels.length);
            for (const l of labels) {
              expect(inGame.get(l), `${where}: ${l} first drawn at ${inGame.get(l) ?? "-"}`).toBeUndefined();
              inGame.set(l, where);
              expect(NOT_YET.test(l), `${where}: ${l}`).toBe(false);
              if (ALARM_LABEL.test(l)) alarms += 1;
            }
            plays += 1;
          }
        }
      }
      // MEASURED on these seeds (2026-12-03, step7/fix410/build/logs/eng-a/measure/after-e2.log): 328 plays, 44 :alarm
      // rolls.
      expect(plays).toBeGreaterThan(50);
      expect(alarms).toBeGreaterThan(20);
    });

    // 2.4, SIDESTEP: the rusher's face on `rush/t<tick>/<rusherId>:dodge`, the quarterback's beside it on
    // `rush/t<tick>/<quarterbackId>:dodge:<rusherId>` (plan §2.4, §2.11).
    const DODGE_LABEL = /\/rush\/t(\d+\.\d)\/([^/:]+):dodge$/;
    const QB_DODGE_LABEL = /\/rush\/t(\d+\.\d)\/([^/:]+):dodge:([^/:]+)$/;
    const dodgeKind = (f: string): string => kind(f).replace(/:dodge:[^/:]+$/, ":dodge:*");
    const SIDESTEP_ARMS: readonly { readonly name: string; readonly arm: Tunables; readonly base: Tunables; readonly fixtures: typeof h0Fixtures }[] = [
      { name: "J3 on H0's tree", arm: J3_TUNABLES, base: S7_TUNABLES, fixtures: h0Fixtures },
      { name: "J3's block on the shape-S test tree", arm: J3W_TUNABLES, base: S7W_TUNABLES, fixtures: bullRush },
      { name: "the alarm's SIDESTEP rows on H0's tree", arm: J2S_TUNABLES, base: J2_TUNABLES, fixtures: h0Fixtures },
      { name: "the alarm's SIDESTEP rows on the shape-S test tree", arm: J2SW_TUNABLES, base: J2W_TUNABLES, fixtures: bullRush },
      {
        name: "the sidestep under the looks on H0's tree",
        arm: withStep7(withOuts(S7_TUNABLES, OUTS_UNSEEN), { sight: { registration: LOOKS_FILED, sidestep: SIDESTEP_FILED } }),
        base: withStep7(withOuts(S7_TUNABLES, OUTS_UNSEEN), { sight: SIGHT_LOOKS }),
        fixtures: h0Fixtures,
      },
    ];

    it("the sidestep draws the base's stream dice roll for roll up to the first pick it can act at, that pick's die included, and adds only its own two families (36)", () => {
      let dodges = 0;
      let cutAtPick = 0;
      let parted = 0;
      const dodgesBy = new Map<string, number>();
      for (const { name, arm, base, fixtures } of SIDESTEP_ARMS) {
        const baseKinds = new Set<string>();
        const armFamilies = new Set<string>();
        for (const [fixture, build] of fixtures) {
          for (let i = 0; i < SEEDS; i++) {
            const { state, calls } = build();
            const declared = withDeclaredAlignments(state, calls, arm);
            const seed = `paired-s7-sidestep-${fixture}-${i}`;
            const withSidestep = playS7(state, declared, seed, arm);
            const without = playS7(state, declared, seed, base);
            const where = `${name} ${fixture} ${i}`;
            const armRolls = ticked(withSidestep.events);
            const baseRolls = ticked(without.events);
            // A SIDESTEP is offered only in a pick's list (must act's or an alarm's): up to that pick,
            // and its die (the same label and face; only the list it reads may differ), the base's dice.
            const first = armRolls.findIndex((r) => ALARM_LABEL.test(r.label) || MUST_ACT_LABEL.test(r.label));
            const n = first < 0 ? Math.max(armRolls.length, baseRolls.length) : first + 1;
            expect(armRolls.slice(0, n).map((r) => [r.label, r.raw]), where).toEqual(baseRolls.slice(0, n).map((r) => [r.label, r.raw]));
            if (first >= 0) cutAtPick += 1;
            // No :dodge before a pick, and each on the play's own rush fork.
            const rush = armRolls.find((x) => x.label.includes("/rush/"))?.label;
            armRolls.forEach((r, k) => {
              if (!DODGE_LABEL.test(r.label) && !QB_DODGE_LABEL.test(r.label)) return;
              expect(first >= 0 && k > first, where).toBe(true);
              expect(r.label.slice(0, r.label.indexOf("/rush/")), where).toBe(rush?.slice(0, rush.indexOf("/rush/")));
              if (DODGE_LABEL.test(r.label)) {
                dodges += 1;
                dodgesBy.set(name, (dodgesBy.get(name) ?? 0) + 1);
              }
            });
            if (JSON.stringify(armRolls.map((r) => [r.label, r.raw])) !== JSON.stringify(baseRolls.map((r) => [r.label, r.raw]))) parted += 1;
            for (const r of baseRolls) baseKinds.add(dodgeKind(family(r.label)));
            for (const r of armRolls) armFamilies.add(dodgeKind(family(r.label)));
          }
        }
        const added = [...armFamilies].filter((f) => !f.includes("/carrier/") && !baseKinds.has(f));
        expect(added.map((f) => f.slice(f.indexOf("/rush/"))).sort(), `${name}: ${JSON.stringify(added)}`).toEqual(added.length === 0 ? [] : ["/rush/t#/*:dodge", "/rush/t#/*:dodge:*"]);
      }
      // MEASURED on these seeds (2026-12-03, step7/fix410/build/logs/eng-a/measure/after-e2.log): 122 dodges (38, 24, 4,
      // 18 and 38, arm by arm in SIDESTEP_ARMS's order), 240 plays cut at a pick's die, 138 plays part. Each arm has a
      // floor of its own at about half its count: a pooled count would pass an arm that drew none.
      expect(dodges).toBeGreaterThan(50);
      const floors: Readonly<Record<string, number>> = {
        "J3 on H0's tree": 18,
        "J3's block on the shape-S test tree": 11,
        "the alarm's SIDESTEP rows on H0's tree": 1,
        "the alarm's SIDESTEP rows on the shape-S test tree": 8,
        "the sidestep under the looks on H0's tree": 18,
      };
      for (const { name } of SIDESTEP_ARMS) expect(dodgesBy.get(name) ?? 0, name).toBeGreaterThan(floors[name]!);
      expect(cutAtPick).toBeGreaterThan(50);
      expect(parted).toBeGreaterThan(20);
    });

    it("AM-20 `sidestep`: at most one :dodge a play, its two faces together, the quarterback's labeled with the rusher's id, and no arrival contest before it on its tick (37)", () => {
      let dodges = 0;
      const dodgesBy = new Map<string, number>();
      for (const { name, arm, fixtures } of SIDESTEP_ARMS) {
        for (const [fixture, build] of fixtures) {
          for (let i = 0; i < SEEDS; i++) {
            const { state, calls } = build();
            const play = playS7(state, withDeclaredAlignments(state, calls, arm), `audit-s7-sidestep-${fixture}-${i}`, arm);
            const where = `${name} ${fixture} ${i}`;
            const labels = allRolls(play.events).map((r) => r.roll.rngLabel);
            const faces = labels.flatMap((l, k) => (DODGE_LABEL.test(l) ? [k] : []));
            // Once a play.
            expect(faces.length, where).toBeLessThanOrEqual(1);
            expect(labels.filter((l) => QB_DODGE_LABEL.test(l)).length, where).toBe(faces.length);
            for (const k of faces) {
              const [, tick, rusher] = DODGE_LABEL.exec(labels[k]!)!;
              const qb = QB_DODGE_LABEL.exec(labels[k + 1] ?? "");
              expect([qb?.[1], qb?.[3]], where).toEqual([tick, rusher]);
              expect(qb?.[2], where).not.toBe(rusher);
              // No SIDESTEP after a contest drawn on its tick: no :contest, :contest2 or caught escape's contest
              // drawn before it on its tick.
              const onTick = new RegExp(`/rush/t${tick!.replace(".", "\\.")}/[^/]+:contest`);
              expect(labels.slice(0, k).filter((l) => onTick.test(l)), where).toEqual([]);
              dodges += 1;
              dodgesBy.set(name, (dodgesBy.get(name) ?? 0) + 1);
            }
          }
        }
      }
      // MEASURED on these seeds (2026-12-03, step7/fix410/build/logs/eng-a/measure/after-e2.log): 123 dodges (36, 23, 9,
      // 19 and 36, arm by arm in SIDESTEP_ARMS's order), each arm with a floor of its own at about half its count.
      expect(dodges).toBeGreaterThan(50);
      const floors: Readonly<Record<string, number>> = {
        "J3 on H0's tree": 17,
        "J3's block on the shape-S test tree": 11,
        "the alarm's SIDESTEP rows on H0's tree": 4,
        "the alarm's SIDESTEP rows on the shape-S test tree": 9,
        "the sidestep under the looks on H0's tree": 17,
      };
      for (const { name } of SIDESTEP_ARMS) expect(dodgesBy.get(name) ?? 0, name).toBeGreaterThan(floors[name]!);
    });

    it("no RollDetail twice in a play, nor in a game-shaped run, under the sidestep; no later part's label but :alarm and :dodge (38)", () => {
      const ROUNDS = 8;
      const NOT_YET = /:feel(:|$)|:box(:|$)|:contact(:|$)|:hemmed(:|$)/;
      let plays = 0;
      let faces = 0;
      for (const { name, arm, fixtures } of SIDESTEP_ARMS) {
        const inGame = new Map<string, string>();
        let playNumber = 0;
        let gameId: Parameters<typeof simulatePassPlay>[0]["gameId"] | undefined;
        for (let round = 0; round < ROUNDS; round++) {
          for (const [fixture, build] of fixtures) {
            const { state, calls } = build();
            gameId ??= state.gameId;
            playNumber += 1;
            const at = { ...state, gameId, playNumber };
            const where = `${name} play ${playNumber} (${fixture})`;
            const play = playS7(at, withDeclaredAlignments(at, calls, arm), "s7-whole-step-sidestep", arm);
            const labels = [...streamRolls(play), ...recordRolls(play)].map(([l]) => l);
            expect(new Set(labels).size, where).toBe(labels.length);
            for (const l of labels) {
              expect(inGame.get(l), `${where}: ${l} first drawn at ${inGame.get(l) ?? "-"}`).toBeUndefined();
              inGame.set(l, where);
              expect(NOT_YET.test(l), `${where}: ${l}`).toBe(false);
              if (DODGE_LABEL.test(l) || QB_DODGE_LABEL.test(l)) faces += 1;
            }
            plays += 1;
          }
        }
      }
      // MEASURED on these seeds (2026-12-03, step7/fix410/build/logs/eng-a/measure/after-e2.log): 544 plays, 92 dodge
      // faces (46 dodges).
      expect(plays).toBeGreaterThan(50);
      expect(faces).toBeGreaterThan(20);
    });

    // 2.5, SLIDE_POCKET: no die of its own; its pick is an alarm's, must act's or the clean pick's (plan §2.5).
    const CLEAN_LABEL = /\/movement\/t(\d+\.\d):clean$/;
    const SLIDE_ARMS: readonly { readonly name: string; readonly arm: Tunables; readonly base: Tunables; readonly fixtures: typeof h0Fixtures }[] = [
      { name: "J4 on H0's tree", arm: J4_TUNABLES, base: S7_TUNABLES, fixtures: h0Fixtures },
      { name: "J4's block on the shape-S test tree", arm: J4W_TUNABLES, base: S7W_TUNABLES, fixtures: bullRush },
      {
        name: "J2RW on H0's tree",
        arm: J2RW_TUNABLES,
        base: withStep7(S7_TUNABLES, { sight: { registration: FIRST_LOOK, alarm: { tables: ALARM_TABLES_J2S, men: "WON_REP" }, sidestep: SIDESTEP_FILED } }),
        fixtures: h0Fixtures,
      },
      {
        name: "J2RW's block on the shape-S test tree",
        arm: J2RWW_TUNABLES,
        base: withStep7(S7W_TUNABLES, { sight: { registration: FIRST_LOOK, alarm: { tables: ALARM_TABLES_J2S, men: "WON_REP" }, sidestep: SIDESTEP_FILED } }),
        fixtures: bullRush,
      },
      {
        name: "the slide under the looks on H0's tree",
        arm: withStep7(withOuts(S7_TUNABLES, OUTS_UNSEEN), { sight: SIGHT_LOOKS_SLIDE }),
        base: withStep7(withOuts(S7_TUNABLES, OUTS_UNSEEN), { sight: SIGHT_LOOKS }),
        fixtures: h0Fixtures,
      },
    ];
    const isPick = (label: string): boolean => ALARM_LABEL.test(label) || MUST_ACT_LABEL.test(label) || CLEAN_LABEL.test(label);

    it("the slide draws the base's stream dice roll for roll up to the first pick it can act at, that pick's die included, and adds no family (39)", () => {
      let slides = 0;
      let cutAtPick = 0;
      let parted = 0;
      for (const { name, arm, base, fixtures } of SLIDE_ARMS) {
        const baseKinds = new Set<string>();
        const armFamilies = new Set<string>();
        for (const [fixture, build] of fixtures) {
          for (let i = 0; i < SEEDS; i++) {
            const { state, calls } = build();
            const declared = withDeclaredAlignments(state, calls, arm);
            const seed = `paired-s7-slide-${fixture}-${i}`;
            const withSlide = playS7(state, declared, seed, arm);
            const without = playS7(state, declared, seed, base);
            const where = `${name} ${fixture} ${i}`;
            const armRolls = ticked(withSlide.events);
            const baseRolls = ticked(without.events);
            const first = armRolls.findIndex((r) => isPick(r.label));
            const n = first < 0 ? Math.max(armRolls.length, baseRolls.length) : first + 1;
            expect(armRolls.slice(0, n).map((r) => [r.label, r.raw]), where).toEqual(baseRolls.slice(0, n).map((r) => [r.label, r.raw]));
            if (first >= 0) cutAtPick += 1;
            slides += withSlide.records.filter((r) => r.kind === "decision" && r.payload.choice === "SLIDE_POCKET").length;
            if (JSON.stringify(armRolls.map((r) => [r.label, r.raw])) !== JSON.stringify(baseRolls.map((r) => [r.label, r.raw]))) parted += 1;
            for (const r of baseRolls) baseKinds.add(dodgeKind(family(r.label)));
            for (const r of armRolls) armFamilies.add(dodgeKind(family(r.label)));
          }
        }
        const added = [...armFamilies].filter((f) => !f.includes("/carrier/") && !baseKinds.has(f));
        expect(added, `${name}: ${JSON.stringify(added)}`).toEqual([]);
      }
      // MEASURED on these seeds (2026-12-03, step7/fix410/build/logs/eng-a/measure/after-e2.log): 18 slides, 462 plays
      // cut at a pick, 14 parted.
      expect(slides).toBeGreaterThan(5);
      expect(cutAtPick).toBeGreaterThan(50);
      expect(parted).toBeGreaterThan(5);
    });

    it("AM-20 `slide`: at most one SLIDE_POCKET decision a play, its record right after its pick's CHECK on the same tick, then only its own publications, ended by the next TICK, the same tick's next :alarm pick or the play's end (40)", () => {
      let slides = 0;
      const ends = new Map<string, number>();
      for (const { name, arm, fixtures } of SLIDE_ARMS) {
        for (const [fixture, build] of fixtures) {
          for (let i = 0; i < SEEDS; i++) {
            const { state, calls } = build();
            const play = playS7(state, withDeclaredAlignments(state, calls, arm), `audit-s7-slide-${fixture}-${i}`, arm);
            const where = `${name} ${fixture} ${i}`;
            const decisions = play.records.filter((r) => r.kind === "decision" && r.payload.choice === "SLIDE_POCKET");
            expect(decisions.length, where).toBeLessThanOrEqual(1);
            for (const d of decisions) {
              const pick = play.events.find((e) => e.seq === d.at.seq - 1);
              expect(pick?.event.type === "CHECK" && pick.event.payload.checkKind === "pocket_movement", where).toBe(true);
              if (pick?.event.type !== "CHECK") continue;
              const label = pick.event.payload.roll?.rngLabel ?? "";
              expect(isPick(label), `${where}: ${label}`).toBe(true);
              expect(label, where).toContain(`/t${(d.at.tick ?? -1).toFixed(1)}`);
              // What its record stands before, up to the next event that is not a RUSH_THREAT, is its own
              // publications (the man it is off DELAYED, slide-sooner's TRAVELLING): no CHECK of its own.
              const after = play.events.filter((e) => e.seq >= d.at.seq);
              const stop = after.findIndex((e) => e.event.type !== "RUSH_THREAT");
              const run = stop === -1 ? after : after.slice(0, stop);
              for (const e of run) expect(e.event.type === "RUSH_THREAT" ? ["DELAYED", "TRAVELLING", "RESET"] : [], where).toContain(e.event.type === "RUSH_THREAT" ? e.event.payload.state : "");
              // The event that ends them is one the tick order allows after a pick: the next TICK, the same
              // tick's next `:alarm` pick (another man's alarm on this tick), or the play's end.
              const next = stop === -1 ? undefined : after[stop]!.event;
              const end =
                next === undefined || next.type === "PLAY_RESULT"
                  ? "the play's end"
                  : next.type === "TICK" && next.payload.tick > (d.at.tick ?? Infinity)
                    ? "the next TICK"
                    : next.type === "CHECK" &&
                        next.payload.checkKind === "pocket_movement" &&
                        ALARM_LABEL.exec(next.payload.roll?.rngLabel ?? "")?.[1] === (d.at.tick ?? -1).toFixed(1)
                      ? "the same tick's :alarm pick"
                      : `${next.type} (not allowed)`;
              expect(["the next TICK", "the same tick's :alarm pick", "the play's end"], where).toContain(end);
              ends.set(end, (ends.get(end) ?? 0) + 1);
              slides += 1;
            }
          }
        }
      }
      // MEASURED on these seeds (2026-12-03, step7/fix410/build/logs/eng-a/measure/after-e2.log): 20 slides, every one
      // ended by the next TICK (22 at half-checks-again's third run, logs/part-half-checks-again/third/ra40-ends.log,
      // with the bull rush played twice a round; 23 when part 2.5 measured them, part-2.5.md; the move from 23 to 22
      // predates item 14 and was not traced).
      expect(slides).toBeGreaterThan(5);
      expect(ends.get("the next TICK") ?? 0).toBeGreaterThan(5);
    });

    it("no RollDetail twice in a play, nor in a game-shaped run, under the slide; no later part's label but :alarm and :dodge (41)", () => {
      const ROUNDS = 8;
      const NOT_YET = /:feel(:|$)|:box(:|$)|:contact(:|$)|:hemmed(:|$)/;
      let plays = 0;
      let slides = 0;
      for (const { name, arm, fixtures } of SLIDE_ARMS) {
        const inGame = new Map<string, string>();
        let playNumber = 0;
        let gameId: Parameters<typeof simulatePassPlay>[0]["gameId"] | undefined;
        for (let round = 0; round < ROUNDS; round++) {
          for (const [fixture, build] of fixtures) {
            const { state, calls } = build();
            gameId ??= state.gameId;
            playNumber += 1;
            const at = { ...state, gameId, playNumber };
            const where = `${name} play ${playNumber} (${fixture})`;
            const play = playS7(at, withDeclaredAlignments(at, calls, arm), "s7-whole-step-slide", arm);
            const labels = [...streamRolls(play), ...recordRolls(play)].map(([l]) => l);
            expect(new Set(labels).size, where).toBe(labels.length);
            for (const l of labels) {
              expect(inGame.get(l), `${where}: ${l} first drawn at ${inGame.get(l) ?? "-"}`).toBeUndefined();
              inGame.set(l, where);
              expect(NOT_YET.test(l), `${where}: ${l}`).toBe(false);
            }
            slides += play.records.filter((r) => r.kind === "decision" && r.payload.choice === "SLIDE_POCKET").length;
            plays += 1;
          }
        }
      }
      // MEASURED on these seeds (2026-12-03, step7/fix410/build/logs/eng-a/measure/after-e2.log): 544 plays, 12 slides.
      expect(plays).toBeGreaterThan(50);
      expect(slides).toBeGreaterThan(0);
    });

    // 2.6, the step-up sized by the drop: no die of its own; it acts only at a STEP_UP (plan §2.6, §2.11).
    const underCenter = (fixtures: typeof h0Fixtures): typeof h0Fixtures =>
      fixtures.map(
        ([name, build]) =>
          [
            `${name}, under center`,
            () => {
              const { state, calls } = build();
              return { state, calls: { ...calls, offense: { ...calls.offense, dropDepthYards: 7.0 } } };
            },
          ] as const,
      );
    const STEP_UP_ARMS: readonly { readonly name: string; readonly arm: Tunables; readonly base: Tunables; readonly fixtures: typeof h0Fixtures }[] = [
      { name: "J5 on H0's tree", arm: J5_TUNABLES, base: S7_TUNABLES, fixtures: h0Fixtures },
      { name: "J5's block on the shape-S test tree", arm: J5W_TUNABLES, base: S7W_TUNABLES, fixtures: bullRush },
      { name: "J5's block on the shape-S test tree, under center", arm: J5W_TUNABLES, base: S7W_TUNABLES, fixtures: underCenter(bullRush) },
      {
        name: "the sizing under the looks on H0's tree",
        arm: withStep7(withOuts(S7_TUNABLES, OUTS_UNSEEN), { sight: SIGHT_LOOKS_STEP_UP }),
        base: withStep7(withOuts(S7_TUNABLES, OUTS_UNSEEN), { sight: SIGHT_LOOKS }),
        fixtures: h0Fixtures,
      },
      {
        name: "the sizing with the sidestep on the shape-S test tree",
        arm: withStep7(S7W_TUNABLES, { sight: { sidestep: SIDESTEP_FILED, stepUpSizing: STEP_UP_SIZING_FILED } }),
        base: J3W_TUNABLES,
        fixtures: bullRush,
      },
    ];
    const isStepUp = (e: MatchEventEnvelope): boolean => e.event.type === "QB_DECISION" && e.event.payload.choice === "STEP_UP";

    it("the step-up's sizing draws the base's stream dice roll for roll before its first STEP_UP, and adds no family after it (42)", () => {
      let stepUps = 0;
      let cut = 0;
      let parted = 0;
      for (const { name, arm, base, fixtures } of STEP_UP_ARMS) {
        const baseKinds = new Set<string>();
        const armFamilies = new Set<string>();
        for (const [fixture, build] of fixtures) {
          for (let i = 0; i < SEEDS; i++) {
            const { state, calls } = build();
            const declared = withDeclaredAlignments(state, calls, arm);
            const seed = `paired-s7-step-up-${fixture}-${i}`;
            const sized = playS7(state, declared, seed, arm);
            const without = playS7(state, declared, seed, base);
            const where = `${name} ${fixture} ${i}`;
            const rolls = (events: readonly MatchEventEnvelope[]) => allRolls(events).map((r) => ({ label: r.roll.rngLabel, raw: r.roll.raw, seq: r.seq }));
            const armRolls = rolls(sized.events);
            const baseRolls = rolls(without.events);
            const first = sized.events.find(isStepUp);
            stepUps += sized.events.filter(isStepUp).length;
            if (first === undefined) {
              expect(armRolls.map((r) => [r.label, r.raw]), where).toEqual(baseRolls.map((r) => [r.label, r.raw]));
            } else {
              // The base stood at the same STEP_UP (the streams are one up to it), so the rolls before it are the same.
              expect(without.events.find((e) => e.seq === first.seq)?.event, where).toEqual(first.event);
              const before = (list: typeof armRolls) => list.filter((r) => r.seq < first.seq).map((r) => [r.label, r.raw]);
              expect(before(armRolls), where).toEqual(before(baseRolls));
              cut += 1;
            }
            if (JSON.stringify(armRolls.map((r) => [r.label, r.raw])) !== JSON.stringify(baseRolls.map((r) => [r.label, r.raw]))) parted += 1;
            for (const r of baseRolls) baseKinds.add(dodgeKind(family(r.label)));
            for (const r of armRolls) armFamilies.add(dodgeKind(family(r.label)));
          }
        }
        const added = [...armFamilies].filter((f) => !f.includes("/carrier/") && !baseKinds.has(f));
        expect(added, `${name}: ${JSON.stringify(added)}`).toEqual([]);
      }
      // MEASURED on these seeds (2026-12-03, step7/fix410/build/logs/eng-a/measure/after-e2.log): 215 step-ups, 206 plays
      // cut at one, 7 parted.
      expect(stepUps).toBeGreaterThan(100);
      expect(cut).toBeGreaterThan(100);
      expect(parted).toBeGreaterThan(3);
    });

    it("no RollDetail twice in a play, the looks counted, nor in a game-shaped run, under the sizing; no later part's label but :alarm and :dodge (43)", () => {
      const ROUNDS = 8;
      const NOT_YET = /:feel(:|$)|:box(:|$)|:contact(:|$)|:hemmed(:|$)/;
      let plays = 0;
      let stepUps = 0;
      for (const { name, arm, fixtures } of STEP_UP_ARMS) {
        const inGame = new Map<string, string>();
        let playNumber = 0;
        let gameId: Parameters<typeof simulatePassPlay>[0]["gameId"] | undefined;
        for (let round = 0; round < ROUNDS; round++) {
          for (const [fixture, build] of fixtures) {
            const { state, calls } = build();
            gameId ??= state.gameId;
            playNumber += 1;
            const at = { ...state, gameId, playNumber };
            const where = `${name} play ${playNumber} (${fixture})`;
            const play = playS7(at, withDeclaredAlignments(at, calls, arm), "s7-whole-step-step-up", arm);
            const labels = [...streamRolls(play), ...recordRolls(play)].map(([l]) => l);
            expect(new Set(labels).size, where).toBe(labels.length);
            for (const l of labels) {
              expect(inGame.get(l), `${where}: ${l} first drawn at ${inGame.get(l) ?? "-"}`).toBeUndefined();
              inGame.set(l, where);
              expect(NOT_YET.test(l), `${where}: ${l}`).toBe(false);
            }
            stepUps += play.events.filter(isStepUp).length;
            plays += 1;
          }
        }
      }
      // MEASURED on these seeds (2026-12-03, step7/fix410/build/logs/eng-a/measure/after-e2.log): 536 plays, 89 step-ups.
      expect(plays).toBeGreaterThan(250);
      expect(stepUps).toBeGreaterThan(40);
    });

    // 2.7, the ranked contact choice: one d100 a man at the contact site, on `movement/t<tick>/<rusherId>:contact`
    // (plan §2.7, §2.11); a NEVER man (under the looks) gets none, only his contest.
    const CONTACT_LABEL = /\/movement\/t(\d+\.\d)\/([^/:]+):contact$/;
    const contactKind = (f: string): string => dodgeKind(f).replace(/\/movement\/t#\/[^/:]+:contact$/, "/movement/t#/*:contact");
    const underLooks = (tree: Tunables, sight: Parameters<typeof withStep7>[1]["sight"]): Tunables => withStep7(withOuts(tree, OUTS_UNSEEN), { sight });
    const CONTACT_ARMS: readonly { readonly name: string; readonly arm: Tunables; readonly base: Tunables; readonly fixtures: typeof h0Fixtures }[] = [
      { name: "J6 on H0's tree", arm: J6_TUNABLES, base: S7_TUNABLES, fixtures: h0Fixtures },
      { name: "J6's block on the shape-S test tree", arm: J6W_TUNABLES, base: S7W_TUNABLES, fixtures: bullRush },
      {
        name: "the choice with the sidestep on the shape-S test tree",
        arm: withStep7(S7W_TUNABLES, { sight: { sidestep: SIDESTEP_FILED, contactChoice: CONTACT_CHOICE_FILED } }),
        base: J3W_TUNABLES,
        fixtures: bullRush,
      },
      { name: "every built part under the looks on the shape-S test tree", arm: underLooks(S7W_TUNABLES, SIGHT_J0_BUILT), base: underLooks(S7W_TUNABLES, SIGHT_J0_BUILT_NO_CHOICE), fixtures: bullRush },
      {
        name: "every built part under the looks at a hard target on H0's tree",
        arm: underLooks(S7_TUNABLES, { ...SIGHT_J0_BUILT, registration: { ...LOOKS_FILED, target: 100 } }),
        base: underLooks(S7_TUNABLES, { ...SIGHT_J0_BUILT_NO_CHOICE, registration: { ...LOOKS_FILED, target: 100 } }),
        fixtures: h0Fixtures,
      },
    ];
    /**
     * The seq of the contact site's first act: a `:contact` pick, or a contest of the contact site (a `:contest`
     * or `:contest2` CHECK neither after a `scramble` CHECK on its tick, a caught escape's, nor after his own
     * `:dodge` on it, a lost dodge's). A `:contact` CHECK after its tick's `scramble` CHECK is no contact
     * site's act but a fault (a caught escape takes no contact choice, the Orchestrator's ruling A), so it fails.
     */
    const contactActSeq = (events: readonly MatchEventEnvelope[]): number | undefined => {
      let tick = 0;
      const escapes = new Set<number>();
      const dodges = new Set<string>();
      for (const e of events) {
        if (e.event.type === "TICK") tick = e.event.payload.tick;
        if (e.event.type !== "CHECK") continue;
        const label = e.event.payload.roll?.rngLabel ?? "";
        if (e.event.payload.checkKind === "scramble") escapes.add(tick);
        if (CONTACT_LABEL.test(label)) {
          if (escapes.has(tick)) throw new Error(`${label}: a :contact CHECK after its tick's scramble CHECK`);
          return e.seq;
        }
        const dodge = DODGE_LABEL.exec(label);
        if (dodge !== null) dodges.add(`${dodge[1]}/${dodge[2]}`);
        const contest = /\/rush\/t(\d+\.\d)\/([^/:]+):(contest|contest2)$/.exec(label);
        if (e.event.payload.checkKind === "arrival_contest" && contest !== null && !escapes.has(tick) && !dodges.has(`${contest[1]}/${contest[2]}`)) return e.seq;
      }
      return undefined;
    };

    it("the contact choice draws the base's stream dice roll for roll before the contact site's first act, and adds only :contact after it (44)", () => {
      let picks = 0;
      let cut = 0;
      let parted = 0;
      for (const { name, arm, base, fixtures } of CONTACT_ARMS) {
        const baseKinds = new Set<string>();
        const armFamilies = new Set<string>();
        for (const [fixture, build] of fixtures) {
          for (let i = 0; i < SEEDS; i++) {
            const { state, calls } = build();
            const declared = withDeclaredAlignments(state, calls, arm);
            const seed = `paired-s7-contact-${fixture}-${i}`;
            const chosen = playS7(state, declared, seed, arm);
            const without = playS7(state, declared, seed, base);
            const where = `${name} ${fixture} ${i}`;
            const rolls = (events: readonly MatchEventEnvelope[]) => allRolls(events).map((r) => ({ label: r.roll.rngLabel, raw: r.roll.raw, seq: r.seq }));
            const armRolls = rolls(chosen.events);
            const baseRolls = rolls(without.events);
            const first = contactActSeq(chosen.events);
            picks += armRolls.filter((r) => CONTACT_LABEL.test(r.label)).length;
            if (first === undefined) {
              expect(armRolls.map((r) => [r.label, r.raw]), where).toEqual(baseRolls.map((r) => [r.label, r.raw]));
            } else {
              const before = (list: typeof armRolls) => list.filter((r) => r.seq < first).map((r) => [r.label, r.raw]);
              expect(before(armRolls), where).toEqual(before(baseRolls));
              cut += 1;
            }
            if (JSON.stringify(armRolls.map((r) => [r.label, r.raw])) !== JSON.stringify(baseRolls.map((r) => [r.label, r.raw]))) parted += 1;
            for (const r of baseRolls) baseKinds.add(contactKind(family(r.label)));
            for (const r of armRolls) armFamilies.add(contactKind(family(r.label)));
          }
        }
        const added = [...armFamilies].filter((f) => !f.includes("/carrier/") && !baseKinds.has(f));
        expect(
          added.every((f) => f.endsWith("/movement/t#/*:contact")),
          `${name}: ${JSON.stringify(added)}`,
        ).toBe(true);
      }
      // MEASURED on these seeds (2026-12-03, step7/fix410/build/logs/eng-a/measure/after-e2.log): 37 :contact picks, 32
      // plays cut at the contact site, all 32 parted.
      expect(picks).toBeGreaterThan(18);
      expect(cut).toBeGreaterThan(15);
      expect(parted).toBeGreaterThan(15);
    });

    it("no RollDetail twice in a play, the looks counted, nor in a game-shaped run, under the contact choice; at most one :contact a rusher a tick, on his ARRIVED tick; no later part's label but :alarm, :dodge and :contact (45)", () => {
      const ROUNDS = 8;
      const NOT_YET = /:feel(:|$)|:box(:|$)|:hemmed(:|$)/;
      let plays = 0;
      let picks = 0;
      let scrambles = 0;
      for (const { name, arm, fixtures } of CONTACT_ARMS) {
        const inGame = new Map<string, string>();
        let playNumber = 0;
        let gameId: Parameters<typeof simulatePassPlay>[0]["gameId"] | undefined;
        for (let round = 0; round < ROUNDS; round++) {
          for (const [fixture, build] of fixtures) {
            const { state, calls } = build();
            gameId ??= state.gameId;
            playNumber += 1;
            const at = { ...state, gameId, playNumber };
            const where = `${name} play ${playNumber} (${fixture})`;
            const play = playS7(at, withDeclaredAlignments(at, calls, arm), "s7-whole-step-contact", arm);
            const labels = [...streamRolls(play), ...recordRolls(play)].map(([l]) => l);
            expect(new Set(labels).size, where).toBe(labels.length);
            for (const l of labels) {
              expect(inGame.get(l), `${where}: ${l} first drawn at ${inGame.get(l) ?? "-"}`).toBeUndefined();
              inGame.set(l, where);
              expect(NOT_YET.test(l), `${where}: ${l}`).toBe(false);
            }
            // Each :contact on the play's own movement fork (the prefix its rush fork's labels carry), on its
            // event's tick, against a man ARRIVED then; at most one a rusher a tick.
            const rushPrefix = labels.find((l) => l.includes("/rush/"))?.split("/rush/")[0];
            const arrivedAt = new Set<string>();
            const picked = new Set<string>();
            // Every :contact CHECK on a tick with a scramble CHECK comes before it (a caught escape takes no
            // contact choice, the Orchestrator's ruling A).
            const escapes = new Set<number>();
            let tick = 0;
            for (const e of play.events) {
              if (e.event.type === "TICK") tick = e.event.payload.tick;
              if (e.event.type === "CHECK" && e.event.payload.checkKind === "scramble") {
                escapes.add(tick);
                scrambles += 1;
              }
              if (e.event.type === "RUSH_THREAT") {
                const key = `${tick.toFixed(1)}/${String(e.event.payload.rusher)}`;
                if (e.event.payload.state === "ARRIVED") arrivedAt.add(key);
                else arrivedAt.delete(key);
              }
              const label = e.event.type === "CHECK" ? (e.event.payload.roll?.rngLabel ?? "") : "";
              const m = CONTACT_LABEL.exec(label);
              if (m === null || e.event.type !== "CHECK") continue;
              expect([e.event.payload.checkKind, Number(m[1])], where).toEqual(["pocket_movement", tick]);
              expect(escapes.has(tick), `${where}: ${label} after its tick's scramble CHECK`).toBe(false);
              if (rushPrefix !== undefined) expect(label.split("/movement/")[0], where).toBe(rushPrefix);
              expect(arrivedAt.has(`${m[1]}/${m[2]}`), `${where}: ${label}`).toBe(true);
              expect(picked.has(`${m[1]}/${m[2]}`), `${where}: ${label} twice`).toBe(false);
              picked.add(`${m[1]}/${m[2]}`);
              picks += 1;
            }
            plays += 1;
          }
        }
      }
      // MEASURED on these seeds (2026-12-03, step7/fix410/build/logs/eng-a/measure/after-e2.log): 536 plays, 20 :contact
      // picks, 115 scramble CHECKs.
      expect(plays).toBeGreaterThan(250);
      expect(picks).toBeGreaterThan(8);
      expect(scrambles).toBeGreaterThan(60);
    });

    /** A pick that ranks HOLD: an alarm's (`:alarm`) or must act's (`:movement`); the clean, deadline and contact picks rank none. */
    const HOLD_PICK = /\/movement\/t\d+\.\d(:movement|\/[^/:]+:alarm)$/;
    /** The fixtures with qb1's poise at `poise` (a test value). */
    const atPoise = (fixtures: typeof h0Fixtures, poise: number): typeof h0Fixtures =>
      fixtures.map(([fixture, build]) => [
        `${fixture}, poise ${poise}`,
        () => {
          const { state, calls } = build();
          return { state: withQbRatings(state, { poise }), calls };
        },
      ] as const);
    const SIGNS_ARMS: readonly { readonly name: string; readonly arm: Tunables; readonly base: Tunables; readonly fixtures: typeof h0Fixtures; readonly flat: boolean }[] = [
      { name: "J7 on H0's tree", arm: J7_TUNABLES, base: S7_TUNABLES, fixtures: h0Fixtures, flat: false },
      { name: "J7 on H0's tree, poise 30", arm: J7_TUNABLES, base: S7_TUNABLES, fixtures: atPoise(h0Fixtures, 30), flat: false },
      { name: "J7's block on the shape-S test tree", arm: J7W_TUNABLES, base: S7W_TUNABLES, fixtures: bullRush, flat: false },
      { name: "J7's block on the shape-S test tree, poise 30", arm: J7W_TUNABLES, base: S7W_TUNABLES, fixtures: atPoise(bullRush, 30), flat: false },
      { name: "J0 on the shape-S test tree", arm: J0_TUNABLES, base: underLooks(S7W_TUNABLES, SIGHT_J0_BUILT), fixtures: bullRush, flat: false },
      { name: "J0's block on H0's tree", arm: underLooks(S7_TUNABLES, SIGHT_FILED), base: underLooks(S7_TUNABLES, SIGHT_J0_BUILT), fixtures: h0Fixtures, flat: false },
      { name: "J7 on H0's tree, poise 70", arm: J7_TUNABLES, base: S7_TUNABLES, fixtures: atPoise(h0Fixtures, 70), flat: true },
      { name: "J0 on the shape-S test tree, poise 70", arm: J0_TUNABLES, base: underLooks(S7W_TUNABLES, SIGHT_J0_BUILT), fixtures: atPoise(bullRush, 70), flat: true },
    ];
    const signsKind = (f: string): string => contactKind(alarmFamily(f));

    it("the signs draw the base's stream dice roll for roll up to the first pick that ranks HOLD, that die included, and add no family after it; at poise 70 the play is its base's (46)", () => {
      let holdPicks = 0;
      let cut = 0;
      const parted = new Map<string, number>();
      let flat = 0;
      for (const { name, arm, base, fixtures, flat: atSeventy } of SIGNS_ARMS) {
        const baseKinds = new Set<string>();
        const armFamilies = new Set<string>();
        for (const [fixture, build] of fixtures) {
          for (let i = 0; i < SEEDS; i++) {
            const { state, calls } = build();
            const declared = withDeclaredAlignments(state, calls, arm);
            const seed = `paired-s7-signs-${fixture}-${i}`;
            const signed = playS7(state, declared, seed, arm);
            const without = playS7(state, declared, seed, base);
            const where = `${name} ${fixture} ${i}`;
            if (atSeventy) {
              expect(JSON.stringify(signed.events), where).toBe(JSON.stringify(without.events));
              expect(signed.records, where).toEqual(without.records);
              flat += 1;
              continue;
            }
            const armRolls = allRolls(signed.events).map((r) => [r.roll.rngLabel, r.roll.raw] as const);
            const baseRolls = allRolls(without.events).map((r) => [r.roll.rngLabel, r.roll.raw] as const);
            const first = armRolls.findIndex(([label]) => HOLD_PICK.test(label));
            holdPicks += armRolls.filter(([label]) => HOLD_PICK.test(label)).length;
            if (first < 0) {
              // No pick ranked HOLD: the signs never acted, and the play is its base's, its records too.
              expect(armRolls, where).toEqual(baseRolls);
              expect(signed.records, where).toEqual(without.records);
            } else {
              expect(armRolls.slice(0, first + 1), where).toEqual(baseRolls.slice(0, first + 1));
              cut += 1;
            }
            if (JSON.stringify(armRolls) !== JSON.stringify(baseRolls)) parted.set(name, (parted.get(name) ?? 0) + 1);
            for (const [label] of baseRolls) baseKinds.add(signsKind(family(label)));
            for (const [label] of armRolls) armFamilies.add(signsKind(family(label)));
          }
        }
        const added = [...armFamilies].filter((f) => !f.includes("/carrier/") && !baseKinds.has(f));
        expect(added, `${name}: ${JSON.stringify(added)}`).toEqual([]);
      }
      // MEASURED on these seeds (2026-12-03, step7/fix410/build/logs/eng-a/measure/after-e2.log): 339 picks that rank HOLD,
      // 247 plays cut at their first; parted from the base, 2 plays of J7 on H0's tree at poise 30 and 24 of J7's block
      // on the shape-S test tree at poise 30 (26 in all), none on the other rows; 540 plays at poise 70, each its base's.
      expect(holdPicks).toBeGreaterThan(150);
      expect(cut).toBeGreaterThan(100);
      const pooled = [...parted.values()].reduce((a, b) => a + b, 0);
      expect(pooled, JSON.stringify([...parted])).toBeGreaterThan(10);
      expect(parted.get("J7 on H0's tree, poise 30") ?? 0, JSON.stringify([...parted])).toBeGreaterThan(0);
      expect(flat).toBe(SEEDS * (h0Fixtures.length + bullRush.length));
    });

    it("no RollDetail twice in a play, the looks counted, nor in a game-shaped run, under J0's whole first half and under J7; no later part's label but :alarm, :dodge and :contact (47)", () => {
      const ROUNDS = 8;
      const NOT_YET = /:feel(:|$)|:box(:|$)|:hemmed(:|$)/;
      let plays = 0;
      let looks = 0;
      const arms = SIGNS_ARMS.filter((a) => !a.flat);
      for (const { name, arm, fixtures } of arms) {
        const inGame = new Map<string, string>();
        let playNumber = 0;
        let gameId: Parameters<typeof simulatePassPlay>[0]["gameId"] | undefined;
        for (let round = 0; round < ROUNDS; round++) {
          for (const [fixture, build] of fixtures) {
            const { state, calls } = build();
            gameId ??= state.gameId;
            playNumber += 1;
            const at = { ...state, gameId, playNumber };
            const where = `${name} play ${playNumber} (${fixture})`;
            const play = playS7(at, withDeclaredAlignments(at, calls, arm), "s7-whole-step-signs", arm);
            const labels = [...streamRolls(play), ...recordRolls(play)].map(([l]) => l);
            expect(new Set(labels).size, where).toBe(labels.length);
            for (const l of labels) {
              expect(inGame.get(l), `${where}: ${l} first drawn at ${inGame.get(l) ?? "-"}`).toBeUndefined();
              inGame.set(l, where);
              expect(NOT_YET.test(l), `${where}: ${l}`).toBe(false);
            }
            plays += 1;
            looks += recordRolls(play).length;
          }
        }
      }
      // MEASURED on these seeds (2026-12-03, step7/fix410/build/logs/eng-a/measure/after-e2.log): 648 plays, 93 looks.
      expect(plays).toBe(ROUNDS * arms.reduce((n, a) => n + a.fixtures.length, 0));
      expect(looks).toBeGreaterThan(40);
    });

    /** The one roll alone at `target` on `tree` (the stand-in target when none is given), on J0's outs block as every ONE_ROLL tree is (ruling G). */
    const oneRollOn = (tree: Tunables, target?: number): Tunables =>
      withStep7(withOuts(tree, OUTS_UNSEEN), { sight: target === undefined ? SIGHT_ONE_ROLL : { registration: { ...ONE_ROLL_FILED, target } } });
    /** The one roll's bases: the trees with the trait's budget term at 0, as the one roll leaves it out (ruling E), on its outs block (ruling G). */
    const S7W_AT_ZERO = withoutTraitBudget(withOuts(S7W_TUNABLES, OUTS_UNSEEN));
    const H0_AT_ZERO = withoutTraitBudget(withOuts(S7_TUNABLES, OUTS_UNSEEN));
    const ONE_ROLL_ARMS: readonly { readonly name: string; readonly arm: Tunables; readonly base: Tunables; readonly fixtures: typeof h0Fixtures }[] = [
      { name: "the one roll on the shape-S test tree", arm: oneRollOn(S7W_TUNABLES), base: S7W_AT_ZERO, fixtures: bullRush },
      { name: "the one roll at 60 on the shape-S test tree", arm: oneRollOn(S7W_TUNABLES, 60), base: S7W_AT_ZERO, fixtures: bullRush },
      { name: "the one roll on H0's tree", arm: oneRollOn(S7_TUNABLES), base: H0_AT_ZERO, fixtures: h0Fixtures },
      { name: "the one roll on H0's tree, none registers", arm: oneRollOn(S7_TUNABLES, 1000), base: H0_AT_ZERO, fixtures: h0Fixtures },
    ];

    it("the one roll draws the base's stream dice roll for roll up to its cut, adds only its own family on the sight fork, and its readers draw none (48)", () => {
      let rolls = 0;
      let cutPlays = 0;
      let parted = 0;
      let snapCompared = 0;
      for (const { name, arm, base, fixtures } of ONE_ROLL_ARMS) {
        const baseKinds = new Set<string>();
        const armFamilies = new Set<string>();
        for (const [fixture, build] of fixtures) {
          for (let i = 0; i < SEEDS; i++) {
            const { state, calls } = build();
            const declared = withDeclaredAlignments(state, calls, arm);
            const seed = `paired-s7-one-roll-${fixture}-${i}`;
            const rolled = playS7(state, declared, seed, arm);
            const without = playS7(state, declared, seed, base);
            const where = `${name} ${fixture} ${i}`;
            const armRolls = ticked(rolled.events);
            const baseRolls = ticked(without.events);
            const cut = cutOf(rolled, baseRolls);
            if (cut !== undefined) cutPlays += 1;
            // A play cut at the snap still compares every roll before its first tick.
            if (cut !== undefined && cut > 0 && cutTickOf(rolled) === 0) snapCompared += 1;
            const n = cut ?? Math.max(armRolls.length, baseRolls.length);
            expect(armRolls.slice(0, n).map((r) => [r.label, r.raw]), where).toEqual(baseRolls.slice(0, n).map((r) => [r.label, r.raw]));
            expect(without.records, where).toEqual([]);
            const added = recordRolls(rolled);
            expect(added.length, where).toBe(rolled.records.length);
            for (const [label] of added) expect(label, where).toMatch(LOOK);
            // The roll's label is the play's own: the stream's rush labels share its prefix.
            const rush = streamRolls(rolled).find(([l]) => l.includes("/rush/"))?.[0];
            if (rush !== undefined) for (const [label] of added) expect(label.slice(0, label.indexOf("/sight/")), where).toBe(rush.slice(0, rush.indexOf("/rush/")));
            rolls += added.length;
            // A play that parts from the base has a cut: the readers act only on a man not registered EARLY.
            if (JSON.stringify(armRolls.map((r) => [r.label, r.raw])) !== JSON.stringify(baseRolls.map((r) => [r.label, r.raw]))) {
              expect(cutTickOf(rolled), where).toBeDefined();
              parted += 1;
            }
            for (const r of baseRolls) baseKinds.add(kind(family(r.label)));
            for (const r of armRolls) armFamilies.add(family(r.label));
          }
        }
        const added = [...armFamilies].filter((f) => !f.includes("/carrier/") && !baseKinds.has(kind(f)));
        expect(added, `${name}: ${JSON.stringify(added)}`).toEqual([]);
      }
      // MEASURED on these seeds under ruling E (2026-12-03, step7/fix410/build/logs/eng-a/measure/after-e2.log): 336
      // rolls, 99 plays with a cut, 49 parted from the base.
      // MEASURED (2026-12-03, step7/fix410/build/logs/eng-a/measure/e3-draft.log): 46 of the plays with a cut are
      // cut at the snap (148 rolls compared before their first tick).
      expect(rolls).toBeGreaterThan(150);
      expect(cutPlays).toBeGreaterThan(50);
      expect(parted).toBeGreaterThan(25);
      expect(snapCompared).toBeGreaterThan(20);
    });

    it("no RollDetail twice in a play, the rolls counted, nor in a game-shaped run, under the one roll alone and J10's whole tree; no later part's label but :alarm, :dodge and :contact (49)", () => {
      const ROUNDS = 8;
      const NOT_YET = /:feel(:|$)|:box(:|$)|:hemmed(:|$)/;
      let plays = 0;
      let rolls = 0;
      const arms: readonly { readonly name: string; readonly arm: Tunables; readonly fixtures: typeof h0Fixtures }[] = [
        { name: "J10 on the shape-S test tree", arm: J10_TUNABLES, fixtures: bullRush },
        { name: "J10 on H0's tree", arm: J10_H0_TUNABLES, fixtures: h0Fixtures },
        ...ONE_ROLL_ARMS.filter((a) => a.base === S7W_AT_ZERO),
      ];
      for (const { name, arm, fixtures } of arms) {
        const inGame = new Map<string, string>();
        let playNumber = 0;
        let gameId: Parameters<typeof simulatePassPlay>[0]["gameId"] | undefined;
        for (let round = 0; round < ROUNDS; round++) {
          for (const [fixture, build] of fixtures) {
            const { state, calls } = build();
            gameId ??= state.gameId;
            playNumber += 1;
            const at = { ...state, gameId, playNumber };
            const where = `${name} play ${playNumber} (${fixture})`;
            const play = playS7(at, withDeclaredAlignments(at, calls, arm), "s7-whole-step-one-roll", arm);
            const labels = [...streamRolls(play), ...recordRolls(play)].map(([l]) => l);
            expect(new Set(labels).size, where).toBe(labels.length);
            for (const l of labels) {
              expect(inGame.get(l), `${where}: ${l} first drawn at ${inGame.get(l) ?? "-"}`).toBeUndefined();
              inGame.set(l, where);
              expect(NOT_YET.test(l), `${where}: ${l}`).toBe(false);
            }
            for (const [label] of recordRolls(play)) expect(label, where).toMatch(LOOK);
            plays += 1;
            rolls += recordRolls(play).length;
          }
        }
      }
      // MEASURED on these seeds under ruling G (2026-12-03, step7/fix410/build/logs/eng-a/measure/after-e2.log): 424
      // plays, 160 rolls.
      expect(plays).toBe(ROUNDS * arms.reduce((n, a) => n + a.fixtures.length, 0));
      expect(rolls).toBeGreaterThan(80);
    });

    /** A family with every one of `ids` (the play's players) written `*` (items 50 and 51). */
    const anonymous = (ids: readonly string[]) => {
      for (const x of ids) expect(x).toMatch(/^[a-z0-9-]+$/i);
      const id = new RegExp(`(?<=[/:])(${[...ids].sort((a, b) => b.length - a.length).join("|")})(?=[/:]|$)`, "g");
      return (f: string): string => f.replace(id, "*");
    };

    it("under the whole first half, J0's and J10's on the shape-S test tree and on H0's, every roll family over its tree's without the sight block is one of plan 2.11's six, and each of the six is drawn (50)", () => {
      // Families with every player's id as `*`: a family the base did not happen to draw for one man (a checkdown
      // read of another receiver, once the plays part) is not new.
      const SIX: readonly (readonly [string, RegExp])[] = [
        ["/sight/t#/<id>:sense", /\/sight\/t#\/\*:sense$/],
        ["/sight/t#/<id>:return", /\/sight\/t#\/\*:return$/],
        ["/movement/t#/<id>:alarm", /\/movement\/t#\/\*:alarm$/],
        ["/movement/t#/<id>:contact", /\/movement\/t#\/\*:contact$/],
        ["/rush/t#/<id>:dodge", /\/rush\/t#\/\*:dodge$/],
        ["/rush/t#/<qb>:dodge:<id>", /\/rush\/t#\/\*:dodge:\*$/],
      ];
      /** Each of the six's new families tree by tree, keyed `<tree>: <family>`: a pooled count would pass a tree that drew none of one. */
      const drawn = new Map<string, number>();
      const WHOLE: readonly { readonly name: string; readonly arm: Tunables; readonly base: Tunables; readonly fixtures: typeof h0Fixtures }[] = [
        { name: "J0 on the shape-S test tree", arm: J0_TUNABLES, base: withOuts(S7W_TUNABLES, OUTS_UNSEEN), fixtures: bullRush },
        { name: "J0's block on H0's tree", arm: underLooks(S7_TUNABLES, SIGHT_FILED), base: withOuts(S7_TUNABLES, OUTS_UNSEEN), fixtures: h0Fixtures },
        { name: "J10 on the shape-S test tree", arm: J10_TUNABLES, base: withOuts(S7W_TUNABLES, OUTS_UNSEEN), fixtures: bullRush },
        { name: "J10 on H0's tree", arm: J10_H0_TUNABLES, base: withOuts(S7_TUNABLES, OUTS_UNSEEN), fixtures: h0Fixtures },
      ];
      for (const { name, arm, base, fixtures } of WHOLE) {
        const baseKinds = new Set<string>();
        const armFamilies = new Set<string>();
        for (const [fixture, build] of fixtures) {
          for (let i = 0; i < SEEDS; i++) {
            const { state, calls } = build();
            const anon = anonymous(Object.keys(state.players));
            const declared = withDeclaredAlignments(state, calls, arm);
            const seed = `whole-half-s7-${fixture}-${i}`;
            const play = playS7(state, declared, seed, arm);
            for (const [label] of [...streamRolls(play), ...recordRolls(play)]) armFamilies.add(anon(family(label)));
            for (const [label] of streamRolls(playS7(state, declared, seed, base))) baseKinds.add(anon(family(label)));
          }
        }
        for (const f of armFamilies) {
          if (f.includes("/carrier/") || baseKinds.has(f)) continue;
          const six = SIX.find(([, re]) => re.test(f));
          expect(six, `${name}: ${f}`).toBeDefined();
          const key = `${name}: ${six![0]}`;
          drawn.set(key, (drawn.get(key) ?? 0) + 1);
        }
      }
      // MEASURED on these seeds (2026-12-03, step7/fix410/build/logs/eng-a/measure/after-e2.log): each of the six is new
      // over its base on each of the four trees, so each tree has a floor of its own for each.
      for (const { name } of WHOLE) for (const [six] of SIX) expect(drawn.get(`${name}: ${six}`) ?? 0, `${name}: ${six}`).toBeGreaterThan(0);
    });

    const FEEL = /\/sight\/t\d+\.\d\/[^/:]+:feel$/;
    /** J0's block on H0's tree, the base of his guess there (the shape-S test tree's is J0 itself). */
    const H0_J0 = underLooks(S7_TUNABLES, SIGHT_FILED);
    /** 2.12's arms, each at both tick readings, each against its tree's J0 (the same tree without his guess). */
    const GUESS_ARMS: readonly { readonly name: string; readonly arm: Tunables; readonly base: Tunables; readonly fixtures: typeof h0Fixtures }[] = [
      { name: "JF1 on the shape-S test tree", arm: JF1_TUNABLES, base: J0_TUNABLES, fixtures: bullRush },
      { name: "JF1 on the shape-S test tree, AT_MOST_HALF", arm: withStep7(J0_TUNABLES, { feel: FEEL_GUESS_HALF }), base: J0_TUNABLES, fixtures: bullRush },
      { name: "J0's block with his guess on H0's tree", arm: withStep7(H0_J0, { feel: FEEL_GUESS }), base: H0_J0, fixtures: h0Fixtures },
      { name: "J0's block with his guess on H0's tree, AT_MOST_HALF", arm: withStep7(H0_J0, { feel: FEEL_GUESS_HALF }), base: H0_J0, fixtures: h0Fixtures },
    ];
    /** The tick of the play's first `:feel` (its label's), if any. */
    const feelTickOf = (play: Step7Play): number | undefined => {
      const first = play.records.find((r) => r.kind === "pocketFeel");
      if (first?.kind !== "pocketFeel") return undefined;
      return Number(/\/sight\/t(\d+\.\d)\//.exec(first.payload.roll.rngLabel)![1]);
    };

    it("his guess draws the base's stream dice roll for roll up to its cut, its records the base's before the first :feel; each :feel one record on the sight fork right after the look that registers its man, at most one a rusher a play; no stream family is new, and some plays part after their cut (51)", () => {
      let feels = 0;
      let pushes = 0;
      let cutPlays = 0;
      let snapCompared = 0;
      const parted = new Map<string, number>();
      for (const { name, arm, base, fixtures } of GUESS_ARMS) {
        const baseFamilies = new Set<string>();
        const armFamilies = new Set<string>();
        for (const [fixture, build] of fixtures) {
          for (let i = 0; i < SEEDS; i++) {
            const { state, calls } = build();
            const anon = anonymous(Object.keys(state.players));
            const declared = withDeclaredAlignments(state, calls, arm);
            const seed = `paired-s7-feel-${fixture}-${i}`;
            const guessed = playS7(state, declared, seed, arm);
            const without = playS7(state, declared, seed, base);
            const where = `${name} ${fixture} ${i}`;
            const armRolls = ticked(guessed.events);
            const baseRolls = ticked(without.events);
            // R-4's cut: the base's first roll on or after the first :feel's tick (a roll before the first TICK falls before it).
            const t = feelTickOf(guessed);
            const k = t === undefined ? undefined : baseRolls.findIndex((r) => (r.tick ?? -1) >= t - 1e-9);
            const cut = k === undefined ? undefined : k < 0 ? baseRolls.length : k;
            if (cut !== undefined) cutPlays += 1;
            // A play cut at the snap still compares every roll before its first tick.
            if (cut !== undefined && cut > 0 && t === 0) snapCompared += 1;
            const n = cut ?? Math.max(armRolls.length, baseRolls.length);
            expect(armRolls.slice(0, n).map((r) => [r.label, r.raw]), where).toEqual(baseRolls.slice(0, n).map((r) => [r.label, r.raw]));
            // Its records before the first :feel are the base's (all of them when it draws none).
            const first = guessed.records.findIndex((r) => r.kind === "pocketFeel");
            if (first < 0) expect(guessed.records, where).toEqual(without.records);
            else expect(guessed.records.slice(0, first), where).toEqual(without.records.slice(0, first));
            // Each :feel: one record on the sight fork, one a rusher a play, right after the look that registers him.
            const felt = new Set<string>();
            guessed.records.forEach((r, j) => {
              if (r.kind !== "pocketFeel") return;
              const who = String(r.payload.actors[1]);
              expect(felt.has(who), `${where}: a second :feel for ${who}`).toBe(false);
              felt.add(who);
              expect(r.payload.roll.rngLabel, where).toMatch(FEEL);
              expect(r.payload.roll.rngLabel.endsWith(`/${who}:feel`), where).toBe(true);
              const before = guessed.records[j - 1];
              if (r.payload.rollRef === undefined) {
                // A bull rusher registered at his push window: no look registered him before it.
                pushes += 1;
                const looked = guessed.records.slice(0, j).some((s) => s.kind === "pocketSense" && s.payload.band !== "MISSED" && String(s.payload.actors[1]) === who);
                expect(looked, `${where}: ${who}`).toBe(false);
              } else {
                expect(before?.kind, where).toBe("pocketSense");
                if (before?.kind !== "pocketSense") return;
                expect(before.payload.roll.rngLabel, where).toBe(r.payload.rollRef);
                expect(String(before.payload.actors[1]), where).toBe(who);
                expect(before.at, where).toEqual(r.at);
              }
              feels += 1;
            });
            // The records add the looks' family and this one, on the play's own sight fork; the stream draws no :feel.
            const added = recordRolls(guessed);
            for (const [label] of added) expect(LOOK.test(label) || FEEL.test(label), `${where}: ${label}`).toBe(true);
            const rush = streamRolls(guessed).find(([l]) => l.includes("/rush/"))?.[0];
            if (rush !== undefined) for (const [label] of added) expect(label.slice(0, label.indexOf("/sight/")), where).toBe(rush.slice(0, rush.indexOf("/rush/")));
            for (const r of armRolls) expect(FEEL.test(r.label), `${where}: ${r.label}`).toBe(false);
            // A play that parts from the base has a cut: no reader reads his guess before his first miss is drawn.
            if (JSON.stringify(armRolls.map((r) => [r.label, r.raw])) !== JSON.stringify(baseRolls.map((r) => [r.label, r.raw]))) {
              expect(t, where).toBeDefined();
              parted.set(name, (parted.get(name) ?? 0) + 1);
            }
            for (const r of baseRolls) baseFamilies.add(anon(family(r.label)));
            for (const r of armRolls) armFamilies.add(anon(family(r.label)));
          }
        }
        // His readers draw no die: no stream family of the arm's is new over the base's (a scramble's carrier families aside).
        const newFamilies = [...armFamilies].filter((f) => !f.includes("/carrier/") && !baseFamilies.has(f));
        expect(newFamilies, `${name}: ${JSON.stringify(newFamilies)}`).toEqual([]);
      }
      // MEASURED on these seeds (2026-12-05, step7/build/logs/part-2.12/measure/r4-2/measure.log): 299 `:feel` records,
      // 16 of them at a push window; 234 plays with a cut, 114 of them cut at the snap (348 rolls compared before their
      // first tick); 10, 10, 30 and 27 plays parted from the base, arm by arm in the order above.
      expect(feels).toBeGreaterThan(150);
      expect(pushes).toBeGreaterThan(5);
      expect(cutPlays).toBeGreaterThan(100);
      expect(snapCompared).toBeGreaterThan(50);
      for (const { name } of GUESS_ARMS) expect(parted.get(name) ?? 0, name).toBeGreaterThan(4);
    });

    it("no RollDetail twice in a play, the looks and the misses counted, nor in a game-shaped run, under his guess on each tree; no later part's label but :alarm, :dodge, :contact and :feel (51)", () => {
      const ROUNDS = 8;
      const NOT_YET = /:box(:|$)|:hemmed(:|$)/;
      let plays = 0;
      let feels = 0;
      for (const { name, arm, fixtures } of GUESS_ARMS) {
        const inGame = new Map<string, string>();
        let playNumber = 0;
        let gameId: Parameters<typeof simulatePassPlay>[0]["gameId"] | undefined;
        for (let round = 0; round < ROUNDS; round++) {
          for (const [fixture, build] of fixtures) {
            const { state, calls } = build();
            gameId ??= state.gameId;
            playNumber += 1;
            const at = { ...state, gameId, playNumber };
            const where = `${name} play ${playNumber} (${fixture})`;
            const play = playS7(at, withDeclaredAlignments(at, calls, arm), "s7-whole-step-feel", arm);
            const records = recordRolls(play);
            const labels = [...streamRolls(play), ...records].map(([l]) => l);
            expect(new Set(labels).size, where).toBe(labels.length);
            for (const l of labels) {
              expect(inGame.get(l), `${where}: ${l} first drawn at ${inGame.get(l) ?? "-"}`).toBeUndefined();
              inGame.set(l, where);
              expect(NOT_YET.test(l), `${where}: ${l}`).toBe(false);
            }
            for (const [l] of records) expect(LOOK.test(l) || FEEL.test(l), `${where}: ${l}`).toBe(true);
            for (const [l] of streamRolls(play)) expect(FEEL.test(l), `${where}: ${l}`).toBe(false);
            plays += 1;
            feels += records.filter(([l]) => FEEL.test(l)).length;
          }
        }
      }
      // MEASURED on these seeds (2026-12-05, step7/build/logs/part-2.12/measure/r4-2/measure.log): 432 plays, 106 `:feel`
      // records.
      expect(plays).toBe(ROUNDS * GUESS_ARMS.reduce((n, a) => n + a.fixtures.length, 0));
      expect(feels).toBeGreaterThan(50);
    });

    const BOX = /\/movement\/t\d+\.\d:box$/;
    it("his feel for the tackle box: drawn by hand on a play's own movement fork, one d100 on <play>/movement/t<tick>:box, one a tick, the same face for the same seed, a family no label on 2.12's trees shares; at the truth none; in play only at the hemmed-in pick, so a tree that turns it on plays, and so does JF, which carries the grounding call (52)", () => {
      const withBox = (boxRating: "POCKET_FEEL" | "AWARENESS"): FeelTunables => ({ guess: "TRUTH", boxFeel: "FEEL", boxRating, boxChance: FEEL_CURVE, hemmed: HEMMED_FILED });
      // JF carries the grounding call beside the hemmed-in pick (built since 2.15): it plays, the same play twice.
      for (const [fixture, build] of bullRush) {
        const { state, calls } = build();
        const jf = (): string => JSON.stringify(playS7(state, withDeclaredAlignments(state, calls, JF_TUNABLES), `s7-box-${fixture}`, JF_TUNABLES).events);
        expect(jf(), `JF (${fixture})`).toBe(jf());
      }
      // A tree with the box feel and the hemmed-in pick, its one reader, plays (item 53 counts its dice): every :box is
      // a record, on the tick of a :hemmed CHECK, and none is in the stream.
      let played = 0;
      for (const boxRating of ["POCKET_FEEL", "AWARENESS"] as const) {
        const t = withStep7(J0_TUNABLES, { feel: withBox(boxRating) });
        for (const [fixture, build] of bullRush) {
          const { state, calls } = build();
          const play = playS7(state, withDeclaredAlignments(state, calls, t), `s7-box-${fixture}`, t);
          const stream = streamRolls(play).map(([l]) => l);
          for (const l of stream) expect(BOX.test(l), l).toBe(false);
          for (const [l] of recordRolls(play)) if (BOX.test(l)) expect(stream.includes(l.replace(/:box$/, ":hemmed")), l).toBe(true);
          played += 1;
        }
      }
      expect(played).toBe(2 * bullRush.length);
      // By hand, on the movement fork the pass play makes for a play (`sim/passPlay.ts`): game, play, then `movement`.
      const { state } = bullRush[0]![1]();
      const qb = state.players[String(state.quarterback)]!;
      const movementRng = createRng("s7-box", `game:${String(state.gameId)}`).fork(`play:${state.playNumber}`).fork("movement");
      const drawn = new Map<string, string>();
      for (const boxRating of ["POCKET_FEEL", "AWARENESS"] as const) {
        for (const tick of [0.5, 1.0, 2.5]) {
          const read = boxFeelAt(withBox(boxRating), { tunables: J0_TUNABLES, qb, tick, movementRng });
          const roll = read.check!.roll;
          expect(roll.rngLabel).toBe(`game:${String(state.gameId)}/play:${state.playNumber}/movement/t${tick.toFixed(1)}:box`);
          expect(BOX.test(roll.rngLabel)).toBe(true);
          expect(family(roll.rngLabel)).toBe(`game:${String(state.gameId)}/play:#/movement/t#:box`);
          expect([roll.die, roll.modifiers, roll.total]).toEqual(["d100", [], roll.raw]);
          expect(boxFeelAt(withBox(boxRating), { tunables: J0_TUNABLES, qb, tick, movementRng }).check!.roll).toEqual(roll);
          // Either answer draws the same die on a tick; only the rating it is read against moves.
          const face = `${roll.raw}`;
          expect(drawn.get(roll.rngLabel) ?? face, roll.rngLabel).toBe(face);
          drawn.set(roll.rngLabel, face);
        }
      }
      expect(drawn.size).toBe(3);
      // No label drawn on the step-7 trees, 2.12's arms and their J0s, is in its family.
      let labels = 0;
      for (const { arm, base, fixtures } of GUESS_ARMS) {
        for (const [fixture, build] of fixtures) {
          for (let i = 0; i < 4; i++) {
            const { state: at, calls } = build();
            for (const t of [arm, base]) {
              const play = playS7(at, withDeclaredAlignments(at, calls, t), `s7-box-families-${fixture}-${i}`, t);
              for (const [l] of [...streamRolls(play), ...recordRolls(play)]) {
                expect(BOX.test(l), l).toBe(false);
                labels += 1;
              }
            }
          }
        }
      }
      expect(labels).toBeGreaterThan(0);
      // At the truth no die: the fork is never touched.
      const untouched = new Proxy({} as Rng, {
        get: (_target, key) => {
          throw new Error(`his feel for the box at the truth touched the movement fork (${String(key)})`);
        },
      });
      expect(boxFeelAt({ guess: "TRUTH", boxFeel: "TRUTH" }, { tunables: J0_TUNABLES, qb, tick: 1.0, movementRng: untouched })).toEqual({ band: "INSIDE" });
    });

    const HEMMED = /\/movement\/t\d+\.\d:hemmed$/;
    /** JF2's block without the call: the guess at the truth, his feel for the box under `boxRating`, the pick. */
    const jf2 = (boxRating: "POCKET_FEEL" | "AWARENESS"): FeelTunables => ({ guess: "TRUTH", boxFeel: "FEEL", boxRating, boxChance: FEEL_CURVE, hemmed: HEMMED_FILED });
    /** JF's block without the call: his guess (JF1's), his feel for the box by pocketFeel, the hemmed-in pick. */
    const JF_NO_CALL: FeelTunables = { ...FEEL_GUESS, boxFeel: "FEEL", boxRating: "POCKET_FEEL", boxChance: FEEL_CURVE, hemmed: HEMMED_FILED };
    /** JFT's block without the call: the guess and his feel for the box at the truth, the hemmed-in pick. */
    const JFT_NO_CALL: FeelTunables = { guess: "TRUTH", boxFeel: "TRUTH", hemmed: HEMMED_FILED };
    /**
     * 2.14's trees (item 53): each feel block with the hemmed-in pick and without the call (the grounding answer, plan
     * §2.15, held in `pocketGrounding.test.ts`), on each tree, each against the tree it plays like before its pick; `box` when it draws the
     * box feel.
     */
    const HEMMED_ARMS: readonly { readonly name: string; readonly arm: Tunables; readonly base: Tunables; readonly fixtures: typeof h0Fixtures; readonly box: boolean }[] = (
      [
        ["the shape-S test tree", J0_TUNABLES, JF1_TUNABLES, bullRush],
        ["H0's tree", H0_J0, withStep7(H0_J0, { feel: FEEL_GUESS }), h0Fixtures],
      ] as const
    ).flatMap(([on, j0, jf1, fixtures]) => [
      { name: `JF2 without the call, One rating, on ${on}`, arm: withStep7(j0, { feel: jf2("POCKET_FEEL") }), base: j0, fixtures, box: true },
      { name: `JF2 without the call, Two judgments, on ${on}`, arm: withStep7(j0, { feel: jf2("AWARENESS") }), base: j0, fixtures, box: true },
      { name: `JF without the call on ${on}`, arm: withStep7(j0, { feel: JF_NO_CALL }), base: jf1, fixtures, box: true },
      { name: `JFT without the call on ${on}`, arm: withStep7(j0, { feel: JFT_NO_CALL }), base: j0, fixtures, box: false },
    ]);
    /**
     * Seeds a fixture for item 53's pairing (CHOSEN: the pick comes on 16 of 520 plays a tree on the shape-S test tree
     * and on 10 of 560 on H0's, each count MEASURED below, where the plays are counted and asserted).
     */
    const HEMMED_SEEDS = 40;

    it("the hemmed-in pick draws its base's stream dice roll for roll up to its :hemmed die, its records the base's before it; one :hemmed CHECK in the stream and one :box record a play at most, the :box on the pick's tick just before it and named by it (none under JFT); a play with no pick is its base's; after the pick no stream family is new but :hemmed and the drill's, no record family but :box, and some plays go on otherwise (53)", { timeout: 600_000 }, () => {
      const plays = new Map<string, number>();
      const picks = new Map<string, number>();
      const boxes = new Map<string, number>();
      const changed = new Map<string, number>();
      const fresh = new Map<string, number>();
      const add = (m: Map<string, number>, key: string): void => {
        m.set(key, (m.get(key) ?? 0) + 1);
      };
      for (const { name, arm, base, fixtures, box } of HEMMED_ARMS) {
        const baseFamilies = new Set<string>();
        const armFamilies = new Set<string>();
        const baseRecordFamilies = new Set<string>();
        const armRecordFamilies = new Set<string>();
        for (const [fixture, build] of fixtures) {
          for (let i = 0; i < HEMMED_SEEDS; i++) {
            const { state, calls } = build();
            const anon = anonymous(Object.keys(state.players));
            const declared = withDeclaredAlignments(state, calls, arm);
            const seed = `paired-s7-hemmed-${fixture}-${i}`;
            add(plays, name);
            const hemmed = playS7(state, declared, seed, arm);
            const without = playS7(state, declared, seed, base);
            const where = `${name} ${fixture} ${i}`;
            const armRolls = streamRolls(hemmed);
            const baseRolls = streamRolls(without);
            const boxRecords = hemmed.records.filter((r) => r.kind === "boxFeel");
            // The pick's die is in the stream, the box feel's in the records, each at most once a play.
            expect(armRolls.filter(([l]) => HEMMED.test(l)).length, where).toBeLessThanOrEqual(1);
            expect(boxRecords.length, where).toBeLessThanOrEqual(1);
            for (const [l] of armRolls) expect(BOX.test(l), `${where}: ${l}`).toBe(false);
            for (const [l] of recordRolls(hemmed)) expect(HEMMED.test(l), `${where}: ${l}`).toBe(false);
            const pick = allRolls(hemmed.events).find((r) => HEMMED.test(r.roll.rngLabel));
            if (pick === undefined) {
              // No pick: the play is its base's, roll for roll and record for record.
              expect(armRolls, where).toEqual(baseRolls);
              expect(hemmed.records, where).toEqual(without.records);
              expect(boxRecords.length, where).toBe(0);
            } else {
              add(picks, name);
              const k = armRolls.findIndex(([l]) => HEMMED.test(l));
              expect(armRolls.slice(0, k), where).toEqual(baseRolls.slice(0, k));
              const e = hemmed.events.find((x) => x.seq === pick.seq);
              if (e?.event.type !== "CHECK") throw new Error(`${where}: the :hemmed die is not on a CHECK`);
              expect(e.event.payload.checkKind, where).toBe("pocket_movement");
              const tick = (e.event as { tick?: number }).tick;
              // The records standing before the pick are the base's.
              const before = (records: Step7Play["records"]) => records.filter((r) => r.at.seq < pick.seq);
              expect(before(hemmed.records), where).toEqual(before(without.records));
              if (box) {
                expect(boxRecords.length, where).toBe(1);
                const r = boxRecords[0];
                if (r?.kind !== "boxFeel") throw new Error(`${where}: no box_feel record`);
                expect(r.payload.roll.rngLabel, where).toBe(pick.roll.rngLabel.replace(/:hemmed$/, ":box"));
                expect(e.event.payload.rollRef, where).toBe(r.payload.roll.rngLabel);
                expect(r.at, where).toEqual({ seq: pick.seq, tick });
                add(boxes, name);
              } else {
                expect(boxRecords.length, where).toBe(0);
                expect(e.event.payload.rollRef, where).toBeUndefined();
              }
              // The pick changes the play beyond its own die on some plays (its option's dice, or the base's spent case's).
              if (JSON.stringify(armRolls.filter(([l]) => !HEMMED.test(l))) !== JSON.stringify(baseRolls)) add(changed, name);
            }
            for (const [l] of baseRolls) baseFamilies.add(anon(family(l)));
            for (const [l] of armRolls) armFamilies.add(anon(family(l)));
            for (const [l] of recordRolls(without)) baseRecordFamilies.add(anon(family(l)));
            for (const [l] of recordRolls(hemmed)) armRecordFamilies.add(anon(family(l)));
          }
        }
        // After the pick no stream family of the arm's is new over the base's but the pick's and the drill's (a
        // scramble's carrier families aside), and no record family but the box feel's.
        for (const f of [...armFamilies].filter((x) => !x.includes("/carrier/") && !baseFamilies.has(x))) {
          expect(/\/movement\/t#:hemmed$/.test(f) || /\/movement\/t#:drill:\*$/.test(f), `${name}: ${f}`).toBe(true);
          add(fresh, `${name}: ${f.slice(f.indexOf("/movement/"))}`);
        }
        const newRecordFamilies = [...armRecordFamilies].filter((x) => !baseRecordFamilies.has(x));
        expect(newRecordFamilies.map((f) => f.slice(f.indexOf("/movement/"))), name).toEqual(box ? ["/movement/t#:box"] : []);
      }
      // MEASURED on these seeds (2026-12-05, step7/build/logs/part-2.14/measure/r4-2/measure.log): 16 picks on each tree
      // on the shape-S test tree and 10 on each on H0's, each with its `:box` record but under JFT; the pick changed
      // the play beyond its own die on 14, 15, 14 and 16 of them and on 9, 9, 9 and 10, tree by tree in the order
      // above; the one new family on each tree is the pick's (the drill's is in each base's). The plays, counted and
      // asserted (R21 walled-6), MEASURED on the same seeds (2026-12-05,
      // step7/build/logs/part-2.15/measure/r4-1/measure.log, which prints the counts above unchanged): 520 on each tree on the
      // shape-S test tree and 560 on each on H0's.
      for (const { name, box, fixtures } of HEMMED_ARMS) {
        expect(plays.get(name) ?? 0, name).toBe(HEMMED_SEEDS * fixtures.length);
        expect(picks.get(name) ?? 0, name).toBeGreaterThan(0);
        expect(fresh.get(`${name}: /movement/t#:hemmed`) ?? 0, name).toBe(1);
        if (box) expect(boxes.get(name) ?? 0, name).toBe(picks.get(name) ?? 0);
        expect(changed.get(name) ?? 0, name).toBeGreaterThan(0);
      }
    });

    it("no RollDetail twice in a play, the records' rolls counted with the stream's, nor in a game-shaped run, under the hemmed-in pick on each tree; no label of the call, which these trees do not carry (the officials' :hemmed/officials, item 54) (53)", { timeout: 600_000 }, () => {
      const ROUNDS = 8;
      const CALL_LABEL = /:hemmed\/officials(:|$)/;
      let plays = 0;
      let picked = 0;
      for (const { name, arm, fixtures } of HEMMED_ARMS) {
        const inGame = new Map<string, string>();
        let playNumber = 0;
        let gameId: Parameters<typeof simulatePassPlay>[0]["gameId"] | undefined;
        for (let round = 0; round < ROUNDS; round++) {
          for (const [fixture, build] of fixtures) {
            const { state, calls } = build();
            gameId ??= state.gameId;
            playNumber += 1;
            const at = { ...state, gameId, playNumber };
            const where = `${name} play ${playNumber} (${fixture})`;
            const play = playS7(at, withDeclaredAlignments(at, calls, arm), "s7-whole-step-hemmed", arm);
            const labels = [...streamRolls(play), ...recordRolls(play)].map(([l]) => l);
            expect(new Set(labels).size, where).toBe(labels.length);
            for (const l of labels) {
              expect(inGame.get(l), `${where}: ${l} first drawn at ${inGame.get(l) ?? "-"}`).toBeUndefined();
              inGame.set(l, where);
              expect(CALL_LABEL.test(l), `${where}: ${l}`).toBe(false);
            }
            plays += 1;
            if (labels.some((l) => HEMMED.test(l))) picked += 1;
          }
        }
      }
      // MEASURED on these seeds (2026-12-05, step7/build/logs/part-2.14/measure/r4-2/measure.log): 864 plays, 20 of them
      // with a pick.
      expect(plays).toBe(ROUNDS * HEMMED_ARMS.reduce((n, a) => n + a.fixtures.length, 0));
      expect(picked).toBeGreaterThan(0);
    });

    it("under the whole second half, JF and JF under COUNT on the shape-S test tree and JF's block on H0's tree, every roll family over its tree's J0 is one of the second half's, none the officials' under COUNT (the officials' family is drawn in item 54 and the game half, a wrong throwaway forced; none at rest in these plays, MEASURED), and each of :feel, :box and :hemmed is drawn on each tree, in its plays and in its game-shaped run; no RollDetail twice in a play, the records' rolls counted, nor in a game-shaped run (55)", { timeout: 600_000 }, () => {
      const SECOND_HALF: readonly (readonly [string, RegExp])[] = [
        ["/sight/t#/<id>:feel", /\/sight\/t#\/\*:feel$/],
        ["/movement/t#:box", /\/movement\/t#:box$/],
        ["/movement/t#:hemmed", /\/movement\/t#:hemmed$/],
        ["/movement/t#:hemmed/officials", /\/movement\/t#:hemmed\/officials$/],
      ];
      const OFFICIALS = /:hemmed\/officials$/;
      /** The first three of the second half's families as labels (stream and records), counted in the game-shaped run (R24 r4-1). */
      const GAME_DRAWS: readonly (readonly [string, RegExp])[] = [
        [":feel", /\/sight\/t\d+\.\d\/[^/:]+:feel$/],
        [":box", /\/movement\/t\d+\.\d:box$/],
        [":hemmed", HEMMED],
      ];
      /** Step 6's drill family (2.9 and 2.10 of step 6), which the hemmed-in pick's DRILL draws too: not new to step 7. */
      const DRILL = /\/movement\/t#:drill:\*$/;
      const WHOLE2: readonly { readonly name: string; readonly arm: Tunables; readonly base: Tunables; readonly fixtures: typeof h0Fixtures; readonly call: boolean }[] = [
        { name: "JF on the shape-S test tree", arm: JF_TUNABLES, base: J0_TUNABLES, fixtures: bullRush, call: true },
        { name: "JF under COUNT on the shape-S test tree", arm: withStep7(J0_TUNABLES, { feel: { ...FEEL_FILED, grounding: "COUNT" } }), base: J0_TUNABLES, fixtures: bullRush, call: false },
        { name: "JF's block on H0's tree", arm: withStep7(H0_J0, { feel: FEEL_FILED }), base: H0_J0, fixtures: h0Fixtures, call: true },
      ];
      /**
       * Rounds of the game-shaped run (CHOSEN, R24 r4-1: at 8 rounds, 104 and 112 plays, the hemmed-in pick and the box
       * feel came once a tree, MEASURED, step7/build/logs/engine-docs/commitB/measure/r4-55-game/measure.log:8).
       */
      const ROUNDS = 24;
      /** Each second-half family new over its base tree by tree, keyed `<tree>: <family>`. */
      const drawn = new Map<string, number>();
      /** Each of `GAME_DRAWS` drawn in the game-shaped run, tree by tree, keyed `<tree>: <label>`. */
      const inGameDrawn = new Map<string, number>();
      const counts: string[] = [];
      for (const { name, arm, base, fixtures, call } of WHOLE2) {
        const baseFamilies = new Set<string>();
        const armFamilies = new Set<string>();
        let plays = 0;
        let officials = 0;
        for (const [fixture, build] of fixtures) {
          for (let i = 0; i < HEMMED_SEEDS; i++) {
            const { state, calls } = build();
            const anon = anonymous(Object.keys(state.players));
            const declared = withDeclaredAlignments(state, calls, arm);
            const seed = `whole-second-half-s7-${fixture}-${i}`;
            const play = playS7(state, declared, seed, arm);
            const where = `${name} ${fixture} ${i}`;
            const labels = [...streamRolls(play), ...recordRolls(play)].map(([l]) => l);
            // No RollDetail twice in a play, the records' rolls counted with the stream's.
            expect(new Set(labels).size, where).toBe(labels.length);
            for (const l of labels) {
              armFamilies.add(anon(family(l)));
              if (OFFICIALS.test(l)) officials += 1;
            }
            if (!call) for (const l of labels) expect(OFFICIALS.test(l), `${where}: ${l}`).toBe(false);
            const without = playS7(state, declared, seed, base);
            for (const [l] of [...streamRolls(without), ...recordRolls(without)]) baseFamilies.add(anon(family(l)));
            plays += 1;
          }
        }
        expect(plays, name).toBe(HEMMED_SEEDS * fixtures.length);
        for (const f of armFamilies) {
          if (f.includes("/carrier/") || baseFamilies.has(f) || DRILL.test(f)) continue;
          const half = SECOND_HALF.find(([, re]) => re.test(f));
          expect(half, `${name}: ${f}`).toBeDefined();
          if (!call) expect(OFFICIALS.test(f), `${name}: ${f}`).toBe(false);
          const key = `${name}: ${half![0]}`;
          drawn.set(key, (drawn.get(key) ?? 0) + 1);
        }
        // The game-shaped run: one gameId, the play number rising, one seed (as items 29 to 54 play it).
        const inGame = new Map<string, string>();
        let playNumber = 0;
        let gameId: Parameters<typeof simulatePassPlay>[0]["gameId"] | undefined;
        for (let round = 0; round < ROUNDS; round++) {
          for (const [fixture, build] of fixtures) {
            const { state, calls } = build();
            gameId ??= state.gameId;
            playNumber += 1;
            const at = { ...state, gameId, playNumber };
            const where = `${name} play ${playNumber} (${fixture})`;
            const play = playS7(at, withDeclaredAlignments(at, calls, arm), "s7-whole-second-half", arm);
            const labels = [...streamRolls(play), ...recordRolls(play)].map(([l]) => l);
            expect(new Set(labels).size, where).toBe(labels.length);
            for (const l of labels) {
              expect(inGame.get(l), `${where}: ${l} first drawn at ${inGame.get(l) ?? "-"}`).toBeUndefined();
              inGame.set(l, where);
              if (!call) expect(OFFICIALS.test(l), `${where}: ${l}`).toBe(false);
              const draw = GAME_DRAWS.find(([, re]) => re.test(l));
              if (draw !== undefined) inGameDrawn.set(`${name}: ${draw[0]}`, (inGameDrawn.get(`${name}: ${draw[0]}`) ?? 0) + 1);
            }
          }
        }
        expect(playNumber, name).toBe(ROUNDS * fixtures.length);
        counts.push(`${name}: ${plays} plays, ${officials} officials' rolls; new ${SECOND_HALF.map(([f]) => `${f} ${drawn.get(`${name}: ${f}`) ?? 0}`).join(", ")}; drill in the base ${[...baseFamilies].some((f) => DRILL.test(f))}; game-shaped run of ${playNumber} plays, drawn ${GAME_DRAWS.map(([d]) => `${d} ${inGameDrawn.get(`${name}: ${d}`) ?? 0}`).join(", ")}`);
      }
      console.log(`R-4 item 55: ${counts.join("; ")}`);
      // MEASURED on these seeds (2026-12-06, step7/build/logs/part-feel-checks/measure/r4-55/measure.log): 520, 520 and
      // 560 plays, tree by tree in the order above; each of :feel, :box and :hemmed new over its J0 on each tree; no
      // officials' roll at rest (item 54 draws them, a wrong throwaway forced); the drill's family in each J0.
      for (const { name } of WHOLE2) for (const [f] of SECOND_HALF.slice(0, 3)) expect(drawn.get(`${name}: ${f}`) ?? 0, `${name}: ${f}`).toBeGreaterThan(0);
      // R24 r4-1: each of the three drawn in each tree's game-shaped run too, stream and records together. MEASURED on
      // these seeds (2026-12-06, step7/build/logs/engine-docs/commitB/measure/r4-55-game-24/measure.log:8): in the runs of
      // 312, 312 and 336 plays, :feel 75, 75 and 101, :box 7, 7 and 6, :hemmed 7, 7 and 6, tree by tree in the order above.
      for (const { name } of WHOLE2) for (const [d] of GAME_DRAWS) expect(inGameDrawn.get(`${name}: ${d}`) ?? 0, `${name}: game-shaped ${d}`).toBeGreaterThan(0);
    });
  });
});
