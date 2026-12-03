/**
 * ADR-089 step 7, THE RACE'S BOUND AT THE DECISION TICK, BEHIND THE SIZING LEAF (`resolve/motion.ts`
 * `throwingHit`'s `afterTick`; contracts' `QB_HIT`: a THROWING hit's tick is the decision tick, "and its
 * contact comes after it").
 *
 * The step-up sized by the drop (plan §2.6, AM-20 `stepUp`) walks a man by 0.7 s in shotgun (CHOSEN), so
 * it can move him off the half-second grid: his contact time can fall at or before a later decision tick
 * while the grid has not yet ARRIVED him. Under the sizing leaf (`stepUpSizing`), and only there, such a
 * man races no throw on that tick (the bound). Ruling D: the bound compares seconds, since the contract's
 * "comes after it" is said of `contactSeconds` as published; the release stays in whole milliseconds.
 * Off the walk every contact sits at his etaTick or in (etaTick - 0.5, etaTick] (`contactClocks.test.ts`),
 * so without the leaf the race is step 4's, line for line. Compared in whole milliseconds on every rule
 * set, the bound moved `POCKET_1_S5A_PINS`' F2 and F4 on the gen league, each by a THROWING hit whose
 * contact fell in its tick's own millisecond though after the tick (MEASURED, the step-7 build's
 * part-2.8.md): men the walk never moved. Read through pass-through spies on `throwingHit` and on the
 * walk's two moves (`stepUpDelayed`, `stepUpNextTick`); nothing is changed.
 *
 * 1. It changes no earlier stream: on the step-4 to step-6 fixture corpora (each step's design with the
 *    snap picture, shape S and shape L; step 4's motion alone) and on step 7's trees without the sizing
 *    (each built part alone on H0's tree and as a block on the shape-S test tree, S7W, which reads the
 *    INTERIOR lane; the looks; the looks at a hard target; and every built part but the sizing
 *    together), every throw's race runs without the bound. On the seeds played here these fixtures meet
 *    no man not ARRIVED at a throw with his contact at or before its tick in seconds (0, MEASURED). A
 *    man in the tick's own millisecond and after it in seconds races, as he always has: such men are
 *    counted apart (printed, MEASURED), and two fixture plays that meet one are played by their own
 *    suites' seeds (build/probe2: R-4 items 27 and 28's part-alone arms on s5a, and pocketSlide's
 *    slide-sooner arms).
 * 2. On J5's, J0's and J10's shotgun plays and on every step-7 tree with the sizing every throw's race
 *    runs with the bound: every THROWING hit's contact is after its tick in seconds and at or before its
 *    THROW's `releaseSeconds` in whole milliseconds; every man the bound skips is a man the walk moved;
 *    the throws where it skipped one are counted (printed, MEASURED), with floors on J5's lopsided rush.
 *    Under center (1.0 s, on the grid) it skips no one (0, MEASURED).
 *
 * The counts each test prints or asserts are MEASURED on these seeds (the stage notes, part-2.8.md and
 * part-half-checks.md, give them).
 */
import { afterEach, describe, expect, it, vi } from "vitest";

/** One man in one throw's race, as `throwingHit` was given him. */
interface RaceMan {
  readonly rusher: string;
  /** His contact time as `throwingHit` was given it, in seconds, and in whole milliseconds. */
  readonly contactSeconds: number;
  readonly contactMs: number;
  readonly arrived: boolean;
  /** The step-up's walk moved him earlier in the play (`stepUpDelayed` or `stepUpNextTick` gave a new record). */
  readonly walked: boolean;
}
/** One call of `throwingHit`: one aimed throw from the pocket. */
interface Race {
  /** The decision tick, in seconds, and in whole milliseconds. */
  readonly decisionSeconds: number;
  readonly decisionMs: number;
  readonly leavesMs: number;
  /** The pass play asked for the bound (`afterTick`), as it does only under the sizing leaf. */
  readonly bounded: boolean;
  readonly men: readonly RaceMan[];
  readonly hit: string | undefined;
}

const H = vi.hoisted(() => ({ races: [] as Race[], walked: new Set<string>() }));

vi.mock("../src/resolve/motion.js", async (importOriginal) => {
  const real = await importOriginal<typeof import("../src/resolve/motion.js")>();
  return {
    ...real,
    throwingHit: vi.fn((...a: Parameters<typeof real.throwingHit>) => {
      const [entrants, decisionSeconds, rhoSeconds, , options] = a;
      const hit = real.throwingHit(...a);
      H.races.push({
        decisionSeconds,
        decisionMs: real.toMilliseconds(decisionSeconds),
        leavesMs: real.toMilliseconds(decisionSeconds + rhoSeconds),
        bounded: options?.afterTick === true,
        men: entrants.map((e) => ({
          rusher: String(e.rusher),
          contactSeconds: e.contactSeconds,
          contactMs: real.toMilliseconds(e.contactSeconds),
          arrived: e.arrived,
          walked: H.walked.has(String(e.rusher)),
        })),
        hit: hit === undefined ? undefined : String(hit.rusher),
      });
      return hit;
    }),
  };
});
vi.mock("../src/sim/sight.js", async (importOriginal) => {
  const real = await importOriginal<typeof import("../src/sim/sight.js")>();
  return {
    ...real,
    stepUpDelayed: vi.fn((...a: Parameters<typeof real.stepUpDelayed>) => {
      const after = real.stepUpDelayed(...a);
      if (after !== a[0]) H.walked.add(String(a[0].rusher));
      return after;
    }),
    stepUpNextTick: vi.fn((...a: Parameters<typeof real.stepUpNextTick>) => {
      const after = real.stepUpNextTick(...a);
      if (after !== a[0]) H.walked.add(String(a[0].rusher));
      return after;
    }),
  };
});

import { playerId } from "@ff/contracts";
import type { MatchEventEnvelope } from "@ff/contracts";
import { toMilliseconds } from "../src/resolve/motion.js";
import { simulatePassPlayWith } from "../src/sim/passPlay.js";
import type { ContractPetitions } from "../src/sim/pocketRules.js";
import type { Tunables } from "../src/tunables.js";
import type { MatchGameState, PlayCalls } from "../src/types.js";
import { PASS_FIXTURES } from "./pocketTunables.js";
import { frontWithPicture, withPicture } from "./snapFixtures.js";
import { S4L_TUNABLES, S4M_TUNABLES, S4S_TUNABLES, S4_TUNABLES, step4RecordsOf } from "./step4Fixtures.js";
import { S5L_TUNABLES, S5S_TUNABLES, S5_TUNABLES } from "./step5Fixtures.js";
import { GRANTED_S6, S6L_TUNABLES, S6S_TUNABLES, S6_TUNABLES, outsParts, withOuts } from "./step6Fixtures.js";
import {
  GRANTED_S7,
  J0_TUNABLES,
  J10_H0_TUNABLES,
  J10_TUNABLES,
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
  LOOKS_FILED,
  OUTS_UNSEEN,
  S7W_TUNABLES,
  S7_TUNABLES,
  SIDESTEP_FILED,
  SIGHT_J0_BUILT,
  SIGHT_J0_BUILT_NO_CHOICE,
  SIGHT_LOOKS,
  SIGHT_LOOKS_SLIDE,
  SIGHT_LOOKS_STEP_UP,
  recorder7,
  withDeclaredAlignments,
  withStep7,
  withTraitSecondsBack,
} from "./step7Fixtures.js";

afterEach(() => {
  H.races.length = 0;
  H.walked.clear();
});

type Build = () => { readonly state: MatchGameState; readonly calls: PlayCalls };
type Fixtures = readonly (readonly [string, Build])[];
const plain: Fixtures = PASS_FIXTURES.map(([name, build]) => [name, () => build()] as const);
const pictured: Fixtures = PASS_FIXTURES.map(
  ([name, build]) =>
    [
      `${name}, pictured`,
      () => {
        const { state, calls } = build();
        return { state, calls: withPicture(state, calls) };
      },
    ] as const,
);
/** H0's fixtures (H0's tree needs the snap picture), with the stunt H0's tests add. */
const H0_FIXTURES: Fixtures = [
  ...pictured,
  [
    "front +2, a stunt",
    () => {
      const f = frontWithPicture({ extras: 2, stunts: [{ penetrator: playerId("dt1"), looper: playerId("de1"), complexity: "T_E" }] });
      return { state: f.scenario.state, calls: f.calls };
    },
  ],
];
/** `fixtures` with the card's drop at `yards` (every hand-built card drops 5.0, shotgun). */
const atDrop = (fixtures: Fixtures, yards: number): Fixtures =>
  fixtures.map(
    ([name, build]) =>
      [
        `${name}, a ${yards.toFixed(1)}-yard drop`,
        () => {
          const { state, calls } = build();
          return { state, calls: { ...calls, offense: { ...calls.offense, dropDepthYards: yards } } };
        },
      ] as const,
  );

interface Tree {
  readonly name: string;
  readonly tunables: Tunables;
  readonly fixtures: Fixtures;
  readonly petitions: ContractPetitions;
  /** Step 7's trees: every rusher's alignment declared, as step 7's tests play them. */
  readonly declared: boolean;
}
const earlier = (name: string, tunables: Tunables, fixtures: Fixtures): Tree => ({ name, tunables, fixtures, petitions: GRANTED_S6, declared: false });
const step7 = (name: string, tunables: Tunables, fixtures: Fixtures): Tree => ({ name, tunables, fixtures, petitions: GRANTED_S7, declared: true });
/** A sight block on `tree` with `pocket.outs.caughtSeen` UNSEEN_IF_UNREGISTERED, as the looks need. */
const sighted = (tree: Tunables, sight: object): Tunables => withStep7(withOuts(tree, OUTS_UNSEEN), { sight });
/** The looks at a hard stand-in target (100, a test value), so that looks miss and men run on unregistered. */
const HARD = { ...LOOKS_FILED, target: 100 };
const withoutSizing = (sight: object): object => Object.fromEntries(Object.entries(sight).filter(([key]) => key !== "stepUpSizing"));

/** The step-4 to step-6 fixture corpora, each tree with the motion block (the race runs only under it). */
const EARLIER: readonly Tree[] = [
  earlier("step 4's design", S4_TUNABLES, pictured),
  earlier("step 4, shape S", S4S_TUNABLES, plain),
  earlier("step 4, shape L", S4L_TUNABLES, plain),
  earlier("step 4, the motion alone", S4M_TUNABLES, plain),
  earlier("step 5a's design", S5_TUNABLES, pictured),
  earlier("step 5a, shape S", S5S_TUNABLES, plain),
  earlier("step 5a, shape L", S5L_TUNABLES, plain),
  earlier("step 6's design", S6_TUNABLES, pictured),
  earlier("step 6, shape S", S6S_TUNABLES, plain),
  earlier("step 6, shape L", S6L_TUNABLES, plain),
];
/** Step 7's trees without the sizing. */
const UNSIZED: readonly Tree[] = [
  step7("H0's tree", S7_TUNABLES, H0_FIXTURES),
  step7("the shape-S test tree", S7W_TUNABLES, plain),
  step7("J1, the looks", J1_TUNABLES, plain),
  step7("the looks on H0's tree", sighted(S7_TUNABLES, SIGHT_LOOKS), H0_FIXTURES),
  step7("the looks at a hard target on H0's tree", sighted(S7_TUNABLES, { registration: HARD }), H0_FIXTURES),
  step7("the looks at a hard target with the sidestep on the shape-S test tree", sighted(S7W_TUNABLES, { registration: HARD, sidestep: SIDESTEP_FILED }), plain),
  step7("J2", J2_TUNABLES, H0_FIXTURES),
  step7("J2's block on the shape-S test tree", J2W_TUNABLES, plain),
  step7("J3", J3_TUNABLES, H0_FIXTURES),
  step7("J3's block on the shape-S test tree", J3W_TUNABLES, plain),
  step7("the alarm with the sidestep", J2S_TUNABLES, H0_FIXTURES),
  step7("the alarm with the sidestep on the shape-S test tree", J2SW_TUNABLES, plain),
  step7("J4", J4_TUNABLES, H0_FIXTURES),
  step7("J4's block on the shape-S test tree", J4W_TUNABLES, plain),
  step7("the alarm with the won rep and the slide", J2RW_TUNABLES, H0_FIXTURES),
  step7("the alarm with the won rep and the slide on the shape-S test tree", J2RWW_TUNABLES, plain),
  step7("J6", J6_TUNABLES, H0_FIXTURES),
  step7("J6's block on the shape-S test tree", J6W_TUNABLES, plain),
  step7("J7", J7_TUNABLES, H0_FIXTURES),
  step7("J7's block on the shape-S test tree", J7W_TUNABLES, plain),
  step7("every built part but the sizing", sighted(S7W_TUNABLES, withoutSizing(SIGHT_J0_BUILT)), plain),
];
/** J5's shotgun plays (every hand-built card drops 5.0 yards). */
const J5_SHOTGUN = step7("J5, shotgun", J5_TUNABLES, H0_FIXTURES);
/** Every step-7 tree with the sizing, shotgun. */
const SIZED: readonly Tree[] = [
  J5_SHOTGUN,
  step7("J5's block on the shape-S test tree, shotgun", J5W_TUNABLES, plain),
  step7("the looks with the sizing on H0's tree", sighted(S7_TUNABLES, SIGHT_LOOKS_STEP_UP), H0_FIXTURES),
  step7("the looks at a hard target with the sizing on H0's tree", sighted(S7_TUNABLES, { ...SIGHT_LOOKS_STEP_UP, registration: HARD }), H0_FIXTURES),
  step7("the looks at a hard target with the sizing on the shape-S test tree", sighted(S7W_TUNABLES, { ...SIGHT_LOOKS_STEP_UP, registration: HARD }), plain),
  step7(
    "the looks at a hard target with the sizing and the sidestep on the shape-S test tree",
    sighted(S7W_TUNABLES, { ...SIGHT_LOOKS_STEP_UP, registration: HARD, sidestep: SIDESTEP_FILED }),
    plain,
  ),
  step7("every built part", sighted(S7W_TUNABLES, SIGHT_J0_BUILT), plain),
  step7("every built part but the contact choice", sighted(S7W_TUNABLES, SIGHT_J0_BUILT_NO_CHOICE), plain),
  step7("J0, shotgun", J0_TUNABLES, plain),
  step7("J10, shotgun", J10_TUNABLES, plain),
  step7("J10 on H0's tree, shotgun", J10_H0_TUNABLES, H0_FIXTURES),
];
/**
 * The fixture seeds added for the bound: the corpus above meets no man it skips (0 throws of 4,210 at 40
 * seeds (4,212 before ruling G), 0 of 3,079 on the eight sized trees older than J0's and J10's, MEASURED,
 * part-half-checks.md, re-read 2026-12-03 in logs/part-half-checks-again/run4/STEP7.log; 3,102 on those
 * eight when part 2.8 measured them, readings item 29), and
 * 400 seeds of every fixture meet one on 1 to 3 throws a tree, the lopsided rush's edge man on two of them
 * (MEASURED, part-2.8.md). So J5's trees play the lopsided rush at 100 seeds of their own.
 */
const lopsided = (fixtures: Fixtures): Fixtures => fixtures.filter(([name]) => name.startsWith("lopsided rush"));
const J5_LOPSIDED = step7("J5, shotgun, the lopsided rush", J5_TUNABLES, lopsided(H0_FIXTURES));
const J5W_LOPSIDED = step7("J5's block on the shape-S test tree, shotgun, the lopsided rush", J5W_TUNABLES, lopsided(plain));
const BOUND: readonly Tree[] = [J5_LOPSIDED, J5W_LOPSIDED];
const BOUND_SEEDS = 100;
/** The same sized trees under center (a 7.0-yard drop, 1.0 s: on the grid). */
const underCenter = (t: Tree): Tree => ({ ...t, name: `${t.name.replace(", shotgun", "")}, under center`, fixtures: atDrop(t.fixtures, 7.0) });
const UNDER_CENTER: readonly Tree[] = SIZED.map(underCenter);
const BOUND_UNDER_CENTER: readonly Tree[] = BOUND.map(underCenter);

/** `t` with the step-up's two climbs used from the snap (`pocketSlide.test.ts`'s `noClimbs`). */
function noClimbs(t: Tunables): Tunables {
  // The tunables' type holds the literal 2 (they are `as const`); 0 is a test value, hence the cast.
  return { ...t, pocketMovement: { ...t.pocketMovement, stepUp: { ...t.pocketMovement.stepUp, maxPerPlay: 0 } } } as unknown as Tunables;
}
/** The fixtures whose card gives each man a side (`pocketSlide.test.ts`'s slide-sooner fixtures). */
const sided = (fixtures: Fixtures): Fixtures => fixtures.filter(([name]) => name.startsWith("front") || name.startsWith("lopsided rush"));
/** R-4's step-3 fixture with a blitzer's twist (`rollAccounting.test.ts`'s `step3Fixtures`). */
const BLITZER_TWIST: Fixtures = [
  [
    "front +2, a blitzer's twist",
    () => {
      const f = frontWithPicture({ extras: 2, stunts: [{ penetrator: playerId("blz0"), looper: playerId("de1"), complexity: "T_E" }] });
      return { state: f.scenario.state, calls: f.calls };
    },
  ],
];
/**
 * The two fixture plays build/probe2 found (the side review of 2.8), each by its own suite's seed: on
 * trees without the sizing, a THROWING race met a man not ARRIVED in the decision tick's own millisecond
 * and after it in seconds. R-4 items 27 and 28 (`rollAccounting.test.ts`): s5a's tree and its arm with
 * the throwaway rule alone, blz0 at 2.0004770656010766 s at the tick 2.0. `pocketSlide.test.ts`'s
 * slide-sooner arms (the looks at a hard target with the slide and no climbs, the trait's half second
 * back; every sided fixture, as the seed names no fixture): de-wreck at 2.0003988592197337 s at the tick
 * 2.0 on the arm on the shape-S test tree (MEASURED, build/probe2/spy.txt; the arm on H0's tree meets no
 * such man at this seed, MEASURED).
 */
const PROBE2_S5A_SEED = "paired-s6-the throwaway rule-front +2, a blitzer's twist-10";
const PROBE2_SLIDE_SEED = "slide-sooner-83";
const PROBE2: readonly (readonly [Tree, string])[] = [
  [earlier("s5a's design", S5_TUNABLES, BLITZER_TWIST), PROBE2_S5A_SEED],
  [earlier("s5a's design with the throwaway rule alone", withOuts(S5_TUNABLES, outsParts({ throwawayRule: true })), BLITZER_TWIST), PROBE2_S5A_SEED],
  [step7("slide-sooner's arm on H0's tree", withTraitSecondsBack(noClimbs(sighted(S7_TUNABLES, { ...SIGHT_LOOKS_SLIDE, registration: HARD }))), sided(H0_FIXTURES)), PROBE2_SLIDE_SEED],
  [step7("slide-sooner's arm on the shape-S test tree", withTraitSecondsBack(noClimbs(sighted(S7W_TUNABLES, { ...SIGHT_LOOKS_SLIDE, registration: HARD }))), sided(plain)), PROBE2_SLIDE_SEED],
];

const EARLIER_SEEDS = 30;
const STEP7_SEEDS = 40;
const seedsOf = (n: number): readonly string[] => Array.from({ length: n }, (_, i) => `race-bound-${i}`);

interface Played {
  readonly where: string;
  readonly events: readonly MatchEventEnvelope[];
  readonly races: readonly Race[];
}

function playTree(tree: Tree, seeds: readonly string[]): Played[] {
  const out: Played[] = [];
  for (const [fixture, build] of tree.fixtures) {
    for (const seed of seeds) {
      H.races.length = 0;
      H.walked.clear();
      const { state, calls } = build();
      const played = tree.declared ? withDeclaredAlignments(state, calls, tree.tunables) : calls;
      const { events } = simulatePassPlayWith(state, played, seed, tree.tunables, { petitions: tree.petitions, step7Recorder: recorder7() });
      out.push({ where: `${tree.name}, ${fixture}, ${seed}`, events, races: [...H.races] });
    }
  }
  return out;
}

const cache = new Map<Tree, readonly Played[]>();
const plays = (tree: Tree, seeds: number | readonly string[]): readonly Played[] => {
  let p = cache.get(tree);
  if (p === undefined) {
    p = playTree(tree, typeof seeds === "number" ? seedsOf(seeds) : seeds);
    cache.set(tree, p);
  }
  return p;
};

/**
 * The men at one throw not ARRIVED whose contact is at or before the decision tick, in seconds: the
 * men the bound skips when the race runs with it.
 */
const skipped = (race: Race): readonly RaceMan[] => race.men.filter((m) => !m.arrived && m.contactSeconds <= race.decisionSeconds);
/** The men at one throw not ARRIVED whose contact is in the tick's own millisecond and after it in seconds: they race. */
const sameMsAfter = (race: Race): readonly RaceMan[] =>
  race.men.filter((m) => !m.arrived && m.contactSeconds > race.decisionSeconds && m.contactMs <= race.decisionMs);

interface Tally {
  readonly races: number;
  readonly bounded: number;
  readonly skipped: number;
  readonly sameMsAfter: number;
}
function tally(ps: readonly Played[]): Tally {
  let races = 0;
  let bounded = 0;
  let skips = 0;
  let after = 0;
  for (const p of ps) {
    for (const race of p.races) {
      races += 1;
      if (race.bounded) bounded += 1;
      skips += skipped(race).length;
      after += sameMsAfter(race).length;
    }
  }
  return { races, bounded, skipped: skips, sameMsAfter: after };
}
const show = (name: string, t: Tally): string => `${name}: ${t.races} races, ${t.bounded} bounded, ${t.skipped} at or before the tick, ${t.sameMsAfter} in its millisecond after it`;

describe("ADR-089 step 7: the race's bound rides on the sizing leaf, so no earlier stream moves", () => {
  it("on the step-4 to step-6 fixture corpora every throw's race runs without the bound, step 4's race; on these seeds no man not ARRIVED has his contact at or before the tick in seconds (0, MEASURED)", () => {
    for (const tree of EARLIER) {
      const t = tally(plays(tree, EARLIER_SEEDS));
      console.log(`[race bound, earlier] ${show(tree.name, t)}`);
      expect(t.races, tree.name).toBeGreaterThan(0);
      expect(t.bounded, tree.name).toBe(0);
      expect(t.skipped, tree.name).toBe(0);
    }
  });

  it("on step 7's trees without the sizing every throw's race runs without the bound; on these seeds no such man either (0, MEASURED)", () => {
    for (const tree of UNSIZED) {
      const t = tally(plays(tree, STEP7_SEEDS));
      console.log(`[race bound, unsized] ${show(tree.name, t)}`);
      expect(t.races, tree.name).toBeGreaterThan(0);
      expect(t.bounded, tree.name).toBe(0);
      expect(t.skipped, tree.name).toBe(0);
    }
  });

  it("build/probe2's two plays, by their own seeds: a man in the tick's own millisecond and after it in seconds races with no bound and is the THROWING hit, as on every tree without the sizing (blz0 and de-wreck, MEASURED)", () => {
    const met = new Set<string>();
    let after = 0;
    for (const [tree, seed] of PROBE2) {
      const ps = plays(tree, [seed]);
      const t = tally(ps);
      console.log(`[race bound, probe2] ${show(tree.name, t)}`);
      expect(t.bounded, tree.name).toBe(0);
      expect(t.skipped, tree.name).toBe(0);
      after += t.sameMsAfter;
      for (const p of ps) {
        for (const race of p.races) {
          for (const m of sameMsAfter(race)) {
            met.add(`${m.rusher} ${m.contactSeconds} at ${race.decisionSeconds}`);
            // Inside the release (his whole millisecond is the tick's), and no man before him: he is the hit, or a man in the same millisecond ahead of him on the grid.
            expect(race.hit, p.where).toBeDefined();
            expect(race.men.find((x) => x.rusher === race.hit)?.contactMs, p.where).toBe(race.decisionMs);
          }
        }
      }
    }
    // MEASURED: blz0 on s5a's tree and on its arm (one man each), de-wreck on the slide-sooner arm on
    // the shape-S test tree: 3 men.
    expect([...met].sort()).toEqual(["blz0 2.0004770656010766 at 2", "de-wreck 2.0003988592197337 at 2"]);
    expect(after).toBeGreaterThanOrEqual(2);
  });
});

describe("ADR-089 step 7: the race's bound on the trees with the sizing", () => {
  it("on J5's, J0's and J10's shotgun plays and on every step-7 tree with the sizing every throw's race runs with the bound: every THROWING hit's contact is after its tick in seconds and at or before its THROW's release in whole milliseconds", () => {
    let throwing = 0;
    for (const [tree, seeds] of [...SIZED.map((t) => [t, STEP7_SEEDS] as const), ...BOUND.map((t) => [t, BOUND_SEEDS] as const)]) {
      const t = tally(plays(tree, seeds));
      expect(t.races, tree.name).toBeGreaterThan(0);
      expect(t.bounded, tree.name).toBe(t.races);
      for (const p of plays(tree, seeds)) {
        const records = step4RecordsOf(p.events);
        for (const r of records) {
          if (r.kind !== "QB_HIT" || r.payload.phase !== "THROWING") continue;
          throwing += 1;
          const release = records.find((x) => x.kind === "RELEASE" && x.at.seq > r.at.seq);
          expect(release, p.where).toBeDefined();
          expect(r.payload.contactSeconds, p.where).toBeGreaterThan(r.at.tick as number);
          expect(toMilliseconds(r.payload.contactSeconds), p.where).toBeLessThanOrEqual(toMilliseconds(release!.payload as number));
        }
      }
    }
    expect(throwing).toBeGreaterThan(0);
  });

  it("on these fixtures every man the bound skips is a man the walk moved, and the hit is then the earliest man after the tick or nobody; the throws with a skip are counted (MEASURED), with floors on J5's lopsided rush", () => {
    const counts = new Map<string, { throws: number; withSkip: number; skippedMen: number; hitAfter: number; sameMsAfter: number }>();
    for (const [tree, seeds] of [...SIZED.map((t) => [t, STEP7_SEEDS] as const), ...BOUND.map((t) => [t, BOUND_SEEDS] as const)]) {
      const c = { throws: 0, withSkip: 0, skippedMen: 0, hitAfter: 0, sameMsAfter: 0 };
      for (const p of plays(tree, seeds)) {
        for (const race of p.races) {
          c.throws += 1;
          c.sameMsAfter += sameMsAfter(race).length;
          const s = skipped(race);
          if (s.length === 0) continue;
          c.withSkip += 1;
          c.skippedMen += s.length;
          for (const m of s) expect(m.walked, `${p.where}: ${m.rusher}`).toBe(true);
          // The hit, if any, is the earliest man not ARRIVED after the tick (in seconds) and inside the release (whole milliseconds).
          const inside = race.men.filter((m) => !m.arrived && m.contactSeconds > race.decisionSeconds && m.contactMs <= race.leavesMs);
          if (inside.length === 0) expect(race.hit, p.where).toBeUndefined();
          else {
            c.hitAfter += 1;
            const earliest = Math.min(...inside.map((m) => m.contactMs));
            expect(inside.find((m) => m.rusher === race.hit)?.contactMs, p.where).toBe(earliest);
          }
        }
      }
      counts.set(tree.name, c);
      console.log(`[race bound, sized] ${tree.name}: ${c.throws} throws, ${c.withSkip} with a skip, ${c.skippedMen} men skipped, ${c.hitAfter} hit after, ${c.sameMsAfter} in the tick's millisecond after it`);
    }
    // MEASURED (part-half-checks.md; re-read 2026-12-03 in logs/part-half-checks-again/run4/STEP7.log): at 40
    // seeds no throw on the sized trees skips a man (J0's 370 throws, J10's 370 and J10's 391 on H0's tree, 393
    // before ruling G, among them), and none meets a man in the tick's millisecond after
    // it; at 100 seeds J5's lopsided rush skips one man on 2 throws (floored at 1) and its block on
    // the shape-S test tree one on 1, each with no THROWING hit after.
    expect(counts.get(J5_LOPSIDED.name)!.withSkip).toBeGreaterThanOrEqual(1);
    expect(counts.get(J5W_LOPSIDED.name)!.withSkip).toBeGreaterThanOrEqual(1);
  });

  it("under center (a 7.0-yard drop, 1.0 s) the race runs with the bound and it skips no one on the same trees and seeds (0, MEASURED)", () => {
    for (const [tree, seeds] of [...UNDER_CENTER.map((t) => [t, STEP7_SEEDS] as const), ...BOUND_UNDER_CENTER.map((t) => [t, BOUND_SEEDS] as const)]) {
      const t = tally(plays(tree, seeds));
      console.log(`[race bound, under center] ${show(tree.name, t)}`);
      expect(t.races, tree.name).toBeGreaterThan(0);
      expect(t.bounded, tree.name).toBe(t.races);
      expect(t.skipped, tree.name).toBe(0);
    }
  });
});
