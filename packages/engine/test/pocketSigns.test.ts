/**
 * ADR-089 step 7, plan §2.8: THE RATING SIGNS AND THE TRAIT COUNTED ONCE (arms J7, J1 and J10; AM-20
 * `signs`; ADR:808, :849-855; question 11, Yes): `sim/sight.ts`'s `holdAppealUnderSigns` and its call
 * sites in `sim/passPlay.ts` (today's list at must act, and a table's HOLD row at the alarm and at must
 * act), and `resolve/qbRead.ts`'s `timeBudgetSeconds` with the trait's term left out wherever the sight
 * registration's die carries the trait's +10 (LOOKS and ONE_ROLL). A step-7 tree plays here through the pass play's petitions argument (`playS7`, step 7's
 * petitions granted); the signs alone are ungated.
 *
 * 1. The arithmetic: under the signs poise leaves HOLD's appeal and nothing else, so HOLD moves by
 *    -round((poise - 70)/2): +20 at poise 30, +10 at 50, +5 at 60, 0 at 70 and -10 at 90 (plan §2.8),
 *    on today's must-act list (STAND_IN) and on each table's HOLD row, at the alarm and at must act;
 *    pocketPatience's term, the base and the urgency slope stay; every other option keeps its appeal
 *    (STEP_UP, ESCAPE, THROWAWAY, SIDESTEP, SLIDE_POCKET, the contact choice's FIGHT); poise stays on the
 *    pick's die.
 * 2. The trait counted once: the pocketAwareness trait's 0.5 s budget term is left out wherever the sight
 *    registration's die carries the trait's +10 (`traitTerm: false`): the LOOKS registration and the one
 *    roll (ONE_ROLL, 2.9: alone and arm J10; ruling E). `legacy`, every bundle of steps 1 to 6, FIRST_LOOK
 *    (arm J2), a sight block with no registration (the part-alone arms J3 to J7) and the all-off tree keep
 *    it, one budget a play. Under either registration a play whose every look or roll registers him EARLY
 *    is its base's with the term at 0 (`withoutTraitBudget`), and some such plays part from the base that
 *    keeps it. The
 *    calibration half of the plan's "one test across both packages" is calibration's (its restatement,
 *    `calibration/src/pocket/s2Stream.ts`; plan §3.2).
 * 3. In play: under the signs every must-act list carries the signs' stand-in and every table pick the
 *    signs; a clean pick carries none (it ranks no HOLD), nor does a tree without them; recomputed, each
 *    such list differs from the one without the signs only at STAND_IN, by the amount at that passer's
 *    poise; the pick's die tests poise; at poise 70 a tree with the signs is its tree without them, event
 *    for event; same seed, same stream (rule 4).
 */
import { afterEach, describe, expect, it, vi } from "vitest";

const H = vi.hoisted(() => ({
  budgets: [] as { readonly traitTerm: boolean | undefined; readonly value: number; readonly holder: boolean }[],
  /** Each must act's list the pass play ranks: `resolvePocketMovement`'s (today's) or `rankResponses`' args. */
  lists: [] as { readonly via: "resolve" | "rank"; readonly args: unknown }[],
  tables: [] as unknown[],
  real: {} as {
    rankResponses?: (args: never) => { readonly ranked: readonly { readonly response: string; readonly appeal: number }[] };
    rankApproachTable?: (args: never) => readonly { readonly response: string; readonly appeal: number }[];
  },
}));

vi.mock("../src/resolve/qbRead.js", async (importOriginal) => {
  const real = await importOriginal<typeof import("../src/resolve/qbRead.js")>();
  return {
    ...real,
    timeBudgetSeconds: vi.fn((...args: Parameters<typeof real.timeBudgetSeconds>) => {
      const value = real.timeBudgetSeconds(...args);
      H.budgets.push({ traitTerm: args[3]?.traitTerm, value, holder: args[1].attributes.traits.has("pocketAwareness") });
      return value;
    }),
  };
});
vi.mock("../src/resolve/pocketMovement.js", async (importOriginal) => {
  const real = await importOriginal<typeof import("../src/resolve/pocketMovement.js")>();
  H.real.rankResponses = real.rankResponses as never;
  return {
    ...real,
    resolvePocketMovement: vi.fn((args: Parameters<typeof real.resolvePocketMovement>[0]) => {
      H.lists.push({ via: "resolve", args });
      return real.resolvePocketMovement(args);
    }),
    rankResponses: vi.fn((args: Parameters<typeof real.rankResponses>[0]) => {
      H.lists.push({ via: "rank", args });
      return real.rankResponses(args);
    }),
  };
});
vi.mock("../src/sim/sight.js", async (importOriginal) => {
  const real = await importOriginal<typeof import("../src/sim/sight.js")>();
  H.real.rankApproachTable = real.rankApproachTable as never;
  return {
    ...real,
    rankApproachTable: vi.fn((args: Parameters<typeof real.rankApproachTable>[0]) => {
      H.tables.push(args);
      return real.rankApproachTable(args);
    }),
  };
});

import { getAttr } from "@ff/contracts";
import type { PlayerState, ReadSystem } from "@ff/contracts";
import { ATTR } from "../src/attrs.js";
import type { ThreatApproach } from "../src/events.js";
import { simulatePassPlay } from "../src/index.js";
import { appealFrom, rankResponses } from "../src/resolve/pocketMovement.js";
import type { AppealSpec } from "../src/resolve/pocketMovement.js";
import { timeBudgetSeconds } from "../src/resolve/qbRead.js";
import { holdAppealUnderSigns, rankApproachTable } from "../src/sim/sight.js";
import type { ApproachTableArgs } from "../src/sim/sight.js";
import { DEFAULT_TUNABLES } from "../src/tunables.js";
import type { AlarmTableEntry, SightTunables, Tunables } from "../src/tunables.js";
import type { MatchGameState, PlayCalls } from "../src/types.js";
import { buildScenario, makePlayer } from "./fixtures.js";
import { PASS_FIXTURES, RULE_SETS } from "./pocketTunables.js";
import { frontWithPicture, withPicture } from "./snapFixtures.js";
import { S4L_TUNABLES, S4_TUNABLES } from "./step4Fixtures.js";
import { S5L_TUNABLES, S5_TUNABLES } from "./step5Fixtures.js";
import { S6L_TUNABLES, S6_TUNABLES, withOuts } from "./step6Fixtures.js";
import {
  ALARM_TABLES_FILED,
  ALARM_TABLES_J2,
  ALL_OFF_S7L_TUNABLES,
  CONTACT_CHOICE_FILED,
  FIRST_LOOK,
  J0L_TUNABLES,
  J1L_TUNABLES,
  J2L_TUNABLES,
  J2_TUNABLES,
  J3L_TUNABLES,
  J3_TUNABLES,
  J4L_TUNABLES,
  J4_TUNABLES,
  J5L_TUNABLES,
  J5_TUNABLES,
  J6L_TUNABLES,
  J6_TUNABLES,
  J7L_TUNABLES,
  J7_TUNABLES,
  J10_H0_TUNABLES,
  J10L_TUNABLES,
  LOOKS_FILED,
  OUTS_UNSEEN,
  S7LW_TUNABLES,
  S7_TUNABLES,
  SIGHT_FILED,
  SIGHT_J0_BUILT,
  SIGHT_J7,
  SIGHT_ONE_ROLL,
  playS7,
  withDeclaredAlignments,
  withQbRatings,
  withStep7,
  withoutTraitBudget,
} from "./step7Fixtures.js";

afterEach(() => {
  H.budgets.length = 0;
  H.lists.length = 0;
  H.tables.length = 0;
  vi.mocked(timeBudgetSeconds).mockClear();
  vi.mocked(rankResponses).mockClear();
  vi.mocked(rankApproachTable).mockClear();
});

const T = DEFAULT_TUNABLES;
const STAND_IN: AppealSpec = T.pocketMovement.appeal.standIn;
/** What the signs move HOLD's appeal by at `poise`: the poise term today's HOLD carries, taken out (0, not -0, at 70). */
const amount = (poise: number): number => 0 - Math.round((poise - T.pocketMovement.appealBaseline) / 2);
/** A passer with every rating a pick reads at `v` (and the trait when `trait`). */
const flatQb = (v: number, trait = false): PlayerState =>
  makePlayer(
    `qb-${v}`,
    "Flat Passer",
    "QB",
    { poise: v, pocketPatience: v, awareness: v, mobility: v, improvisation: v, decisionMaking: v },
    trait ? ["pocketAwareness"] : [],
  );
/** A list as response to appeal. */
const byResponse = (ranked: readonly { readonly response: string; readonly appeal: number }[]): Map<string, number> =>
  new Map(ranked.map((r) => [r.response, r.appeal]));
/** The two lists, same rows; each row's appeal under the signs minus without. */
function moved(withSigns: Map<string, number>, without: Map<string, number>): Map<string, number> {
  expect([...withSigns.keys()].sort()).toEqual([...without.keys()].sort());
  return new Map([...withSigns].map(([response, appeal]) => [response, appeal - without.get(response)!]));
}
const POISE_STEPS = [30, 50, 60, 70, 90] as const;
/** AM-20's four tables, by approach. */
const TABLES: readonly (readonly [ThreatApproach, readonly AlarmTableEntry[]])[] = (["PUSH", "ARC", "THROUGH", "FREE"] as const).map((a) => [a, ALARM_TABLES_FILED[a]] as const);
/** Plan §2.8's amounts, HOLD's move at each of `POISE_STEPS` (INFERRED there; exact here). */
const PLAN_AMOUNTS: Readonly<Record<(typeof POISE_STEPS)[number], number>> = { 30: 20, 50: 10, 60: 5, 70: 0, 90: -10 };

type Build = () => { readonly state: MatchGameState; readonly calls: PlayCalls };
/** H0's fixtures: the pass fixtures with the snap picture, and the front with two extra rushers. */
const H0_FIXTURES: readonly (readonly [string, Build])[] = [
  ...PASS_FIXTURES.map(([name, build]) => [
    `${name}, pictured`,
    () => {
      const { state, calls } = build();
      return { state, calls: withPicture(state, calls) };
    },
  ] as const),
  [
    "front +2",
    () => {
      const f = frontWithPicture({ extras: 2 });
      return { state: f.scenario.state, calls: f.calls };
    },
  ],
];
/** The fixtures with no picture: the pass fixtures, which end with the bull rusher. */
const L_FIXTURES: readonly (readonly [string, Build])[] = PASS_FIXTURES;
/** The fixtures with qb1's poise at `poise` (a test value). */
const atPoise = (fixtures: readonly (readonly [string, Build])[], poise: number): readonly (readonly [string, Build])[] =>
  fixtures.map(([name, build]) => [
    `${name}, poise ${poise}`,
    () => {
      const { state, calls } = build();
      return { state: withQbRatings(state, { poise }), calls };
    },
  ] as const);
/** A sight block on `base` with the blocked catcher unseen when unregistered, as the looks need. */
const underLooks = (base: Tunables, sight: SightTunables): Tunables => withStep7(withOuts(base, OUTS_UNSEEN), { sight });

// --- 1. the arithmetic ---------------------------------------------------------------------------------

describe("ADR-089 step 7, 2.8: under the signs poise leaves HOLD's appeal, and nothing else, by -round((poise - 70)/2)", () => {
  it("holdAppealUnderSigns: today's stand-in loses its poise term and keeps its base, pocketPatience's term and its slope; a spec with no poise term comes back as itself", () => {
    const signed = holdAppealUnderSigns(STAND_IN);
    expect(signed).toEqual({ base: STAND_IN.base, terms: [{ attr: "pocketPatience", divisor: 2 }], perUrgencyStep: STAND_IN.perUrgencyStep });
    expect(STAND_IN.terms.map((t) => t.attr)).toEqual(["poise", "pocketPatience"]);
    // Every option but HOLD: today's specs, every table row that is not HOLD, the contact choice's FIGHT.
    const others: AppealSpec[] = [T.pocketMovement.appeal.stepUp, T.pocketMovement.appeal.escape, T.pocketMovement.appeal.throwaway, CONTACT_CHOICE_FILED.fight];
    for (const [, rows] of TABLES) for (const row of rows) if (row.option !== "HOLD") others.push(row.appeal);
    for (const spec of others) expect(holdAppealUnderSigns(spec)).toBe(spec);
    // Each table's HOLD row loses its poise term the same way, at its own base.
    for (const [, rows] of TABLES) {
      for (const row of rows.filter((r) => r.option === "HOLD")) {
        expect(row.appeal.terms.map((t) => t.attr)).toEqual(["poise", "pocketPatience"]);
        expect(holdAppealUnderSigns(row.appeal)).toEqual({ base: row.appeal.base, terms: [{ attr: "pocketPatience", divisor: 2 }], perUrgencyStep: row.appeal.perUrgencyStep });
      }
    }
  });

  it("the amounts: HOLD under the signs minus today's is -round((poise - 70)/2) at every poise 0 to 99 and every urgency, +20 at 30, +10 at 50, +5 at 60, 0 at 70 and -10 at 90; pocketPatience moves it as today", () => {
    for (let v = 0; v <= 99; v++) {
      const qb = makePlayer("qb", "Some Passer", "QB", { poise: v, pocketPatience: 76 });
      for (let urgency = 0; urgency <= 3; urgency++) {
        const diff = appealFrom(T, qb, holdAppealUnderSigns(STAND_IN), urgency) - appealFrom(T, qb, STAND_IN, urgency);
        expect(diff, `poise ${v} urgency ${urgency}`).toBe(amount(v));
      }
    }
    for (const v of POISE_STEPS) expect(amount(v), `poise ${v}`).toBe(PLAN_AMOUNTS[v]);
    // pocketPatience's term stays: under the signs HOLD still rises with it, by its own half.
    const at = (patience: number): number => appealFrom(T, makePlayer("qb", "Some Passer", "QB", { poise: 50, pocketPatience: patience }), holdAppealUnderSigns(STAND_IN), 0);
    expect(at(90) - at(70)).toBe(10);
    expect(at(30) - at(70)).toBe(-20);
  });

  it("today's must-act list (rankResponses): under the signs' stand-in only STAND_IN moves, by the amount, at ratings 30 to 90 and every urgency, the climb lane open or shut", () => {
    for (const v of POISE_STEPS) {
      const qb = flatQb(v);
      for (let urgency = 0; urgency <= 3; urgency++) {
        for (const stepUpsUsed of [0, 2]) {
          const args = { tunables: T, qb, tick: 1.0, threats: [], climbLane: "INTERIOR" as const, stepUpsUsed, throwawayAvailable: true, urgency };
          const diff = moved(byResponse(rankResponses({ ...args, standIn: holdAppealUnderSigns(STAND_IN) }).ranked), byResponse(rankResponses(args).ranked));
          for (const [response, d] of diff) expect(d, `${v} ${urgency} ${stepUpsUsed} ${response}`).toBe(response === "STAND_IN" ? PLAN_AMOUNTS[v] : 0);
        }
      }
    }
  });

  it("each table (rankApproachTable) at the alarm and at must act: under the signs only its HOLD row moves, by the amount; SIDESTEP, SLIDE_POCKET, STEP_UP, ESCAPE and THROWAWAY keep their appeals", () => {
    let rows = 0;
    for (const v of POISE_STEPS) {
      const qb = flatQb(v);
      for (const [approach, table] of TABLES) {
        for (const urgency of [0, 2]) {
          for (const stepUpsUsed of [0, 2]) {
            const args: ApproachTableArgs = {
              tunables: T,
              qb,
              table,
              urgency,
              threats: [],
              climbLane: "INTERIOR",
              stepUpsUsed,
              throwawayAvailable: true,
              // A SIDESTEP against the table's own approach (PUSH has none), and a slide open.
              ...(approach === "PUSH" ? {} : { sidestepAgainst: approach }),
              slideOffered: true,
            };
            const diff = moved(byResponse(rankApproachTable({ ...args, signs: SIGHT_J7.signs! })), byResponse(rankApproachTable(args)));
            expect(diff.has("STAND_IN"), approach).toBe(true);
            for (const [response, d] of diff) {
              expect(d, `${v} ${approach} ${urgency} ${response}`).toBe(response === "STAND_IN" ? PLAN_AMOUNTS[v] : 0);
              rows += 1;
            }
          }
        }
      }
    }
    expect(rows).toBeGreaterThan(200);
  });

  it("poise stays on the pick's die: the pocket_movement check tests poise and awareness, as today", () => {
    expect(T.pocketMovement.checkTerms.map((t) => t.attr)).toEqual(["poise", "awareness"]);
  });
});

// --- 2. the trait counted once -------------------------------------------------------------------------

describe("ADR-089 step 7, 2.8: the trait counted once: its budget term is left out under the LOOKS and ONE_ROLL registrations, whose die carries the trait", () => {
  it("timeBudgetSeconds: for a passer who holds the trait the term is 0.5 s in every read system, and traitTerm false leaves it out; for one who does not, nothing moves", () => {
    const holder = flatQb(70, true);
    const not = flatQb(70);
    for (const system of ["HALF_FIELD", "FULL_FIELD", "CONCEPT"] as const satisfies readonly ReadSystem[]) {
      const kept = timeBudgetSeconds(T, holder, system);
      expect(timeBudgetSeconds(T, holder, system, {}), system).toBe(kept);
      expect(timeBudgetSeconds(T, holder, system, { traitTerm: true }), system).toBe(kept);
      expect(kept - timeBudgetSeconds(T, holder, system, { traitTerm: false }), system).toBeCloseTo(T.qb.pressureSensing.pocketAwarenessBudgetSeconds, 12);
      expect(T.qb.pressureSensing.pocketAwarenessBudgetSeconds).toBe(0.5);
      expect(timeBudgetSeconds(T, not, system, { traitTerm: false }), system).toBe(timeBudgetSeconds(T, not, system));
      // `withoutTraitBudget` is the same budget for the holder, by its own arithmetic.
      expect(timeBudgetSeconds(withoutTraitBudget(T), holder, system), system).toBe(timeBudgetSeconds(T, holder, system, { traitTerm: false }));
    }
  });

  it("in play: legacy, every bundle of steps 1 to 6, FIRST_LOOK (J2), no registration (J3 to J7 alone) and the all-off tree keep the term; J1 and J0 (the LOOKS registration) and the one roll (alone and J10, ONE_ROLL) leave it out; one budget a play", () => {
    const keep: readonly (readonly [string, Tunables, boolean])[] = [
      ...RULE_SETS.map(({ name, tunables }) => [name, tunables, false] as const),
      ["s4", S4_TUNABLES, false],
      ["s4 shape L", S4L_TUNABLES, false],
      ["s5a", S5_TUNABLES, false],
      ["s5a shape L", S5L_TUNABLES, false],
      ["s6", S6_TUNABLES, false],
      ["s6 shape L", S6L_TUNABLES, false],
      ["pocket-1.s7 with no sight block", S7LW_TUNABLES, false],
      ["the all-off tree", ALL_OFF_S7L_TUNABLES, true],
      ["FIRST_LOOK alone", withStep7(S7LW_TUNABLES, { sight: { registration: FIRST_LOOK } }), true],
      ["J2", J2_TUNABLES, true],
      ["J2's block on shape L", J2L_TUNABLES, true],
      ["J3's block", J3L_TUNABLES, true],
      ["J4's block", J4L_TUNABLES, true],
      ["J5's block", J5L_TUNABLES, true],
      ["J6's block", J6L_TUNABLES, true],
      ["J7's block", J7L_TUNABLES, true],
      ["J3", J3_TUNABLES, true],
      ["J4", J4_TUNABLES, true],
      ["J5", J5_TUNABLES, true],
      ["J6", J6_TUNABLES, true],
      ["J7", J7_TUNABLES, true],
    ];
    const drop: readonly (readonly [string, Tunables])[] = [
      ["J1", J1L_TUNABLES],
      ["J1 on H0's tree", underLooks(S7_TUNABLES, { registration: LOOKS_FILED })],
      ["J0", J0L_TUNABLES],
      ["J0's block on H0's tree", underLooks(S7_TUNABLES, SIGHT_FILED)],
      ["the looks with the alarm", underLooks(S7LW_TUNABLES, { registration: LOOKS_FILED, alarm: { tables: ALARM_TABLES_J2 } })],
      ["the one roll alone", withStep7(withOuts(S7LW_TUNABLES, OUTS_UNSEEN), { sight: SIGHT_ONE_ROLL })],
      ["the one roll alone on H0's tree", withStep7(withOuts(S7_TUNABLES, OUTS_UNSEEN), { sight: SIGHT_ONE_ROLL })],
      ["J10", J10L_TUNABLES],
      ["J10 on H0's tree", J10_H0_TUNABLES],
    ];
    const play = (t: Tunables, step7: boolean, seed: string): void => {
      for (const [, build] of PASS_FIXTURES) {
        const { state, calls } = build();
        const pictured = withPicture(state, calls);
        if (step7) playS7(state, withDeclaredAlignments(state, pictured, t), seed, t);
        else simulatePassPlay(state, pictured, seed, t);
      }
    };
    let holders = 0;
    for (const [name, t, step7] of keep) {
      H.budgets.length = 0;
      play(t, step7, `budget-keep-${name}`);
      expect(H.budgets.length, name).toBe(PASS_FIXTURES.length);
      for (const b of H.budgets) {
        expect(b.traitTerm, name).toBeUndefined();
        if (b.holder) holders += 1;
      }
    }
    for (const [name, t] of drop) {
      H.budgets.length = 0;
      play(t, true, `budget-drop-${name}`);
      expect(H.budgets.length, name).toBe(PASS_FIXTURES.length);
      for (const b of H.budgets) expect(b.traitTerm, name).toBe(false);
    }
    // The term is the passer's wherever he holds the trait: qb1 does, on every fixture whose passer he is.
    const holding = PASS_FIXTURES.filter(([, build]) => {
      const { state } = build();
      return state.players[String(state.quarterback)]!.attributes.traits.has("pocketAwareness");
    }).length;
    expect(holding).toBeGreaterThan(0);
    expect(holders).toBe(keep.length * holding);
  });

  it("in play: under the looks a play whose every look registers him EARLY is its base's with the term at 0, event for event, and some such plays part from the base that keeps it", () => {
    const base = withOuts(S7LW_TUNABLES, OUTS_UNSEEN);
    const baseAtZero = withoutTraitBudget(base);
    let early = 0;
    let parted = 0;
    for (const [fixture, build] of L_FIXTURES) {
      for (let i = 0; i < 30; i++) {
        const { state, calls } = build();
        const declared = withDeclaredAlignments(state, calls, J1L_TUNABLES);
        const seed = `trait-once-${fixture}-${i}`;
        const j1 = playS7(state, declared, seed, J1L_TUNABLES);
        if (!j1.records.every((r) => r.kind === "pocketSense" && r.payload.band === "EARLY")) continue;
        const stream = JSON.stringify(j1.events);
        expect(stream, `${fixture} ${i}`).toBe(JSON.stringify(playS7(state, declared, seed, baseAtZero).events));
        if (stream !== JSON.stringify(playS7(state, declared, seed, base).events)) parted += 1;
        early += 1;
      }
    }
    // MEASURED on these seeds (2026-12-03, step7/fix410/build/logs/eng-a/measure/e2-signs.log): 380 plays with every
    // look EARLY, 115 of them parted from the base that keeps the term.
    expect(early).toBeGreaterThan(200);
    expect(parted).toBeGreaterThan(50);
  });

  it("in play: under the one roll (ONE_ROLL, ruling E) a play whose every roll registers him EARLY is its base's with the term at 0, event for event, and some such plays part from the base that keeps it", () => {
    // Ruling G: the one roll on J0's outs block, as every ONE_ROLL tree is, and its base on the same block.
    const base = withOuts(S7LW_TUNABLES, OUTS_UNSEEN);
    const baseAtZero = withoutTraitBudget(base);
    const oneRoll = withStep7(base, { sight: SIGHT_ONE_ROLL });
    let early = 0;
    let rolled = 0;
    let parted = 0;
    for (const [fixture, build] of L_FIXTURES) {
      for (let i = 0; i < 30; i++) {
        const { state, calls } = build();
        const declared = withDeclaredAlignments(state, calls, oneRoll);
        const seed = `trait-once-one-roll-${fixture}-${i}`;
        const play = playS7(state, declared, seed, oneRoll);
        if (!play.records.every((r) => r.kind === "pocketSense" && r.payload.band === "EARLY")) continue;
        const stream = JSON.stringify(play.events);
        expect(stream, `${fixture} ${i}`).toBe(JSON.stringify(playS7(state, declared, seed, baseAtZero).events));
        if (stream !== JSON.stringify(playS7(state, declared, seed, base).events)) parted += 1;
        early += 1;
        if (play.records.length > 0) rolled += 1;
      }
    }
    // MEASURED on these seeds (2026-12-03, step7/fix410/build/logs/eng-a/measure/e2-signs.log): 385 plays with every
    // roll EARLY (73 of them with a roll, the rest with none), 118 of them parted from the base that keeps the term.
    expect(early).toBeGreaterThan(200);
    expect(rolled).toBeGreaterThan(40);
    expect(parted).toBeGreaterThan(55);
  });
});

// --- 3. in play ----------------------------------------------------------------------------------------

describe("ADR-089 step 7, 2.8: the signs in play (J7, J7's block, J0)", () => {
  /** A list's args as the spies took them. */
  interface ListArgs {
    readonly qb: PlayerState;
    readonly urgency?: number;
    readonly standIn?: AppealSpec;
  }
  const SIGNED_STAND_IN = holdAppealUnderSigns(STAND_IN);
  const ARMS: readonly { readonly name: string; readonly tunables: Tunables; readonly fixtures: readonly (readonly [string, Build])[]; readonly signs: boolean }[] = [
    { name: "J7", tunables: J7_TUNABLES, fixtures: H0_FIXTURES, signs: true },
    { name: "J7's block", tunables: J7L_TUNABLES, fixtures: L_FIXTURES, signs: true },
    { name: "J7's block, poise 30", tunables: J7L_TUNABLES, fixtures: atPoise(L_FIXTURES, 30), signs: true },
    { name: "J7's block, poise 90", tunables: J7L_TUNABLES, fixtures: atPoise(L_FIXTURES, 90), signs: true },
    { name: "J0", tunables: J0L_TUNABLES, fixtures: L_FIXTURES, signs: true },
    { name: "J0's block on H0's tree", tunables: underLooks(S7_TUNABLES, SIGHT_FILED), fixtures: H0_FIXTURES, signs: true },
    { name: "H0's tree", tunables: S7_TUNABLES, fixtures: H0_FIXTURES, signs: false },
    { name: "shape L", tunables: S7LW_TUNABLES, fixtures: L_FIXTURES, signs: false },
    { name: "J0's block without the signs", tunables: underLooks(S7LW_TUNABLES, SIGHT_J0_BUILT), fixtures: L_FIXTURES, signs: false },
  ];
  const SEEDS = 15;

  it("under the signs every must-act list carries the signs' stand-in and every table pick the signs; a clean pick none; a tree without the signs none; recomputed, each list differs only at STAND_IN, by the amount at his poise", () => {
    const seen = { lists: 0, tables: 0, clean: 0, movedLists: 0, movedTables: 0 };
    for (const { name, tunables, fixtures, signs } of ARMS) {
      for (const [fixture, build] of fixtures) {
        for (let i = 0; i < SEEDS; i++) {
          H.lists.length = 0;
          H.tables.length = 0;
          const { state, calls } = build();
          playS7(state, withDeclaredAlignments(state, calls, tunables), `signs-${fixture}-${i}`, tunables);
          const where = `${name} ${fixture} ${i}`;
          for (const { via, args } of H.lists) {
            const a = args as ListArgs;
            // The clean pick (and the clean slide's list) states urgency 0 and ranks no HOLD: never the signs' stand-in.
            if (via === "rank" && a.urgency === 0) {
              expect(a.standIn, where).toBeUndefined();
              seen.clean += 1;
              continue;
            }
            expect(a.urgency, where).toBeUndefined();
            if (!signs) {
              expect(a.standIn, where).toBeUndefined();
              continue;
            }
            expect(a.standIn, where).toEqual(SIGNED_STAND_IN);
            const poise = getAttr(a.qb.attributes.values, ATTR.poise);
            const real = H.real.rankResponses!;
            const diff = moved(byResponse(real(a as never).ranked), byResponse(real({ ...a, standIn: undefined } as never).ranked));
            for (const [response, d] of diff) expect(d, `${where} ${response}`).toBe(response === "STAND_IN" ? amount(poise) : 0);
            if (amount(poise) !== 0) seen.movedLists += 1;
            seen.lists += 1;
          }
          for (const args of H.tables) {
            const a = args as ApproachTableArgs;
            if (!signs) {
              expect(a.signs, where).toBeUndefined();
              continue;
            }
            expect(a.signs, where).toEqual(SIGHT_J7.signs);
            const poise = getAttr(a.qb.attributes.values, ATTR.poise);
            const real = H.real.rankApproachTable!;
            const diff = moved(byResponse(real(a as never)), byResponse(real({ ...a, signs: undefined } as never)));
            for (const [response, d] of diff) expect(d, `${where} ${response}`).toBe(response === "STAND_IN" ? amount(poise) : 0);
            if (diff.has("STAND_IN") && amount(poise) !== 0) seen.movedTables += 1;
            seen.tables += 1;
          }
        }
      }
    }
    // MEASURED on these seeds (2026-12-03, step7/fix410/build/logs/eng-a/measure/e2-signs.log): 189 must-act lists and
    // 92 table picks under the signs, every one of them moved (no passer here stands at poise 70), and 611 clean lists.
    expect(seen.lists).toBeGreaterThan(100);
    expect(seen.tables).toBeGreaterThan(50);
    expect(seen.clean).toBeGreaterThan(300);
    expect(seen.movedLists).toBeGreaterThan(100);
    expect(seen.movedTables).toBeGreaterThan(50);
  });

  it("the pick's die tests poise under the signs: every pocket_movement check names poise and awareness, poise's modifier on its roll", () => {
    let checks = 0;
    for (const { name, tunables, fixtures, signs } of ARMS) {
      if (!signs) continue;
      for (const [fixture, build] of fixtures) {
        for (let i = 0; i < 5; i++) {
          const { state, calls } = build();
          const play = playS7(state, withDeclaredAlignments(state, calls, tunables), `signs-die-${fixture}-${i}`, tunables);
          for (const e of play.events) {
            if (e.event.type !== "CHECK" || e.event.payload.checkKind !== "pocket_movement") continue;
            const label = e.event.payload.roll?.rngLabel ?? "";
            expect(e.event.payload.testsAttrs, `${name} ${fixture} ${i} ${label}`).toEqual([ATTR.poise, ATTR.awareness]);
            expect(e.event.payload.roll?.modifiers.some((m) => m.attr === ATTR.poise), `${name} ${fixture} ${i} ${label}`).toBe(true);
            checks += 1;
          }
        }
      }
    }
    // MEASURED on these seeds (2026-12-03, step7/fix410/build/logs/eng-a/measure/e2-signs.log): 261 pocket_movement
    // checks (71 :movement, 16 :alarm, 125 :clean, 44 :deadline and 5 :contact).
    expect(checks).toBeGreaterThan(130);
  });

  it("at poise 70 the signs move no appeal: J7 is H0's play, J7's block the step-7 test tree's and J0 its block without the signs, event for event, its records too; at poise 30 and 90 some plays part", () => {
    const pairs: readonly (readonly [string, Tunables, Tunables, readonly (readonly [string, Build])[]])[] = [
      ["J7", J7_TUNABLES, S7_TUNABLES, H0_FIXTURES],
      ["J7's block", J7L_TUNABLES, S7LW_TUNABLES, L_FIXTURES],
      ["J0", J0L_TUNABLES, underLooks(S7LW_TUNABLES, SIGHT_J0_BUILT), L_FIXTURES],
    ];
    // 40 seeds (CHOSEN): on the first 10, J7 parted from H0's play at poise 30 on none (MEASURED, 2026-12-03,
    // step7/fix410/build/logs/eng-a/measure/after-e2.log).
    const seeds = 40;
    const parted = new Map<string, number>();
    let same = 0;
    for (const [name, arm, base, fixtures] of pairs) {
      for (const poise of [70, 30, 90]) {
        for (const [fixture, build] of atPoise(fixtures, poise)) {
          for (let i = 0; i < seeds; i++) {
            const { state, calls } = build();
            const declared = withDeclaredAlignments(state, calls, arm);
            const seed = `signs-poise-${fixture}-${i}`;
            const signed = playS7(state, declared, seed, arm);
            const without = playS7(state, declared, seed, base);
            const equal = JSON.stringify(signed.events) === JSON.stringify(without.events);
            if (poise === 70) {
              expect(equal, `${name} ${fixture} ${i}`).toBe(true);
              expect(signed.records, `${name} ${fixture} ${i}`).toEqual(without.records);
              same += 1;
            } else if (!equal) {
              const key = name + "@" + poise;
              parted.set(key, (parted.get(key) ?? 0) + 1);
            }
          }
        }
      }
    }
    // MEASURED on these seeds (2026-12-03, step7/fix410/build/logs/eng-a/measure/e2-signs.log): 1,600 plays at poise
    // 70, each its base's; parted at poise 30: J7 6, J7's block 50, J0 14 (70 in all); at 90: J7 80, J7's block 4,
    // J0 1 (85 in all).
    expect(same).toBe(seeds * (H0_FIXTURES.length + 2 * L_FIXTURES.length));
    for (const [poise, floor] of [
      [30, 35],
      [90, 40],
    ] as const) {
      const pooled = pairs.reduce((n, [name]) => n + (parted.get(name + "@" + poise) ?? 0), 0);
      expect(pooled, JSON.stringify([...parted])).toBeGreaterThan(floor);
      // A pooled count would pass a poise at which J7 parts on none, so J7 has a floor of its own.
      expect(parted.get("J7@" + poise) ?? 0, JSON.stringify([...parted])).toBeGreaterThan(0);
    }
  });

  it("same seed, same stream (rule 4): J7, J7's block and J0, the records too", () => {
    for (const [tunables, fixtures] of [
      [J7_TUNABLES, H0_FIXTURES],
      [J7L_TUNABLES, L_FIXTURES],
      [J0L_TUNABLES, L_FIXTURES],
    ] as const) {
      for (const [fixture, build] of fixtures) {
        const { state, calls } = build();
        const declared = withDeclaredAlignments(state, calls, tunables);
        const a = playS7(state, declared, `signs-again-${fixture}`, tunables);
        const b = playS7(state, declared, `signs-again-${fixture}`, tunables);
        expect(JSON.stringify(a.events), fixture).toBe(JSON.stringify(b.events));
        expect(a.records, fixture).toEqual(b.records);
      }
    }
  });

  it("the signs alone are ungated: J7's block plays under the build's own petitions and is its granted play, event for event, each must-act list it ranks carrying the signs' stand-in", () => {
    const { state, calls } = buildScenario();
    let signed = 0;
    // 60 seeds (CHOSEN): on the first 5, the build's own play ranked no must-act list (MEASURED, 2026-12-03,
    // step7/fix410/build/logs/eng-a/measure/after-e2.log).
    for (let i = 0; i < 60; i++) {
      H.lists.length = 0;
      H.tables.length = 0;
      const own = simulatePassPlay(state, calls, `signs-own-${i}`, J7L_TUNABLES).events;
      // The build's own play reads the signs: each must-act list it ranks (the clean pick's aside) carries their stand-in.
      for (const { via, args } of H.lists) {
        const a = args as ListArgs;
        if (via === "rank" && a.urgency === 0) continue;
        expect(a.standIn, String(i)).toEqual(SIGNED_STAND_IN);
        signed += 1;
      }
      expect(JSON.stringify(own)).toBe(JSON.stringify(playS7(state, calls, `signs-own-${i}`, J7L_TUNABLES).events));
    }
    // MEASURED on these seeds (2026-12-03, step7/fix410/build/logs/eng-a/measure/e2-signs.log): 3 must-act lists, each
    // with the signs' stand-in.
    expect(signed).toBeGreaterThan(0);
  });
});
