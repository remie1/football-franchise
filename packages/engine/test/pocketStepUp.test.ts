/**
 * ADR-089 step 7, PART 2.6 (step-7 plan §2.6; ADR:833, :843, :1096; D22; AM-20 `stepUp`; critique 2 item
 * 7): THE STEP-UP SIZED BY THE DROP, behind `pocket.sight` with `stepUpSizing` (arm J5, the sizing alone,
 * on H0's tree and as a block on the shape-S test tree, S7W, which reads the INTERIOR lane; the sizing
 * under the looks, where a step-up can meet a THROUGH man he has not registered; the looks at a hard
 * stand-in target with the sizing, alone and with the sidestep). pocket-1.s7 and every filed step-7 arm
 * run H0's tree with the FRONT lane (calibration's `step7OverlayWith` spreads the s5a overlay's
 * `climbLane` FRONT).
 *
 * 1. Its parts, as pure arithmetic: the size (`stepUpDelaySeconds`: the card's drop over 7 yards a second,
 *    to the tenth, so 0.7 s at 5.0 yards and 1.0 s at 7.0, today's constant); the walk (`stepUpWalkOf`:
 *    every pair of approach and alignment, registered or not, dodged or not, against the plan's own
 *    words); the cut at the clock (`stepUpDelayed`); the next tick (`stepUpNextTick`). The FRONT lane
 *    and a man he dodged (`climbLaneOpen` with `behind`) are in `climbLaneFront.test.ts`.
 * 2. In play, read off the stream, the walk's calls and the book through pass-through spies (nothing
 *    changed): at each STEP_UP every man live at it whose threat its own tick did not create is walked
 *    once, by the plan's table, and the run of RUSH_THREATs right after the decision is the walk's own,
 *    man for man, and nothing else; the size by the card's drop; the cut at the clock, so no step-up
 *    retires a man (with a corpus of its own, the two fixtures whose late threats reach the clock);
 *    no walk on the creation tick; every pair of approach and alignment met at a step-up
 *    walked or not as the table says (the rare pairs reached by turning the approach card's answers in
 *    a test, `threatApproachOf` spied; INTERIOR ARC only so, as no row of the approach card gives an
 *    INTERIOR man ARC, approach.ts about :60 and :84); STEP_UP only with the climb lane open; an ARC
 *    man climbed under comes back from BEHIND with his pressure reset; `proof:no-sack-after-step-up`
 *    (`s7.stepUpSack`), the walk's half; J5 is H0 up to its first STEP_UP; the gate; the same stream
 *    twice (rule 4).
 *
 * The counts each test asserts a floor for are MEASURED on these seeds when the test was written (the
 * stage note, part-2.6.md, gives them).
 */
import { afterEach, describe, expect, it, vi } from "vitest";

/** What the pass play asked of the parts, in the order it asked (pass-through spies), and a test's turn of the approach card's answers. */
const H = vi.hoisted(() => ({
  books: [] as unknown[],
  walks: [] as unknown[],
  /** The card's rushers of the play being played, whom the book is asked about at each walk. */
  men: [] as unknown[],
  relabel: undefined as undefined | ((natural: string, alignment: string) => string),
}));

vi.mock("../src/sim/sight.js", async (importOriginal) => {
  const real = await importOriginal<typeof import("../src/sim/sight.js")>();
  const SightBook = vi.fn((args: import("../src/sim/sight.js").SightBookArgs) => {
    const book = new real.SightBook(args);
    H.books.push(book);
    return book;
  });
  return {
    ...real,
    SightBook,
    stepUpWalkOf: vi.fn((...a: Parameters<typeof real.stepUpWalkOf>) => {
      const result = real.stepUpWalkOf(...a);
      const book = H.books.at(-1) as import("../src/sim/sight.js").SightBook | undefined;
      const sees = book === undefined ? undefined : new Map(H.men.map((m) => [String(m), book.sees(m as import("@ff/contracts").PlayerId)]));
      H.walks.push({ man: a[1], result, sees });
      return result;
    }),
  };
});
vi.mock("../src/resolve/approach.js", async (importOriginal) => {
  const real = await importOriginal<typeof import("../src/resolve/approach.js")>();
  return {
    ...real,
    threatApproachOf: vi.fn((...a: Parameters<typeof real.threatApproachOf>) => {
      const natural = real.threatApproachOf(...a);
      return (H.relabel === undefined ? natural : H.relabel(natural, a[0].alignment)) as typeof natural;
    }),
  };
});

import { playerId } from "@ff/contracts";
import type { MatchEventEnvelope } from "@ff/contracts";
import type { ThreatApproach } from "../src/events.js";
import { simulatePassPlay } from "../src/index.js";
import { fromOf } from "../src/resolve/approach.js";
import type { RushThreat } from "../src/resolve/rushThreat.js";
import { simulatePassPlayWith } from "../src/sim/passPlay.js";
import { stepUpDelaySeconds, stepUpDelayed, stepUpNextTick, stepUpWalkOf } from "../src/sim/sight.js";
import type { StepUpMan, StepUpWalkKind } from "../src/sim/sight.js";
import { DEFAULT_TUNABLES } from "../src/tunables.js";
import type { Tunables } from "../src/tunables.js";
import type { MatchGameState, PlayCalls, RushAlignment } from "../src/types.js";
import { buildScenario } from "./fixtures.js";
import { PASS_FIXTURES } from "./pocketTunables.js";
import { frontWithPicture, withPicture } from "./snapFixtures.js";
import { withOuts } from "./step6Fixtures.js";
import {
  GRANTED_S7,
  J5W_TUNABLES,
  J5_TUNABLES,
  LOOKS_FILED,
  OUTS_UNSEEN,
  S7W_TUNABLES,
  S7_TUNABLES,
  SIDESTEP_FILED,
  SIGHT_LOOKS,
  SIGHT_LOOKS_STEP_UP,
  STEP_UP_SIZING_FILED,
  recorder7,
  withDeclaredAlignments,
  withStep7,
} from "./step7Fixtures.js";
import type { Step7Record } from "./step7Fixtures.js";

afterEach(() => {
  H.books.length = 0;
  H.walks.length = 0;
  H.men = [];
  H.relabel = undefined;
});

type Kind = StepUpWalkKind;

/**
 * The plan's table (§2.6), in its words, the oracle the walk is checked against: "every live ARC man
 * (INTERIOR ARC men included ...) and, as today, every other EDGE man who is not THROUGH" DELAYED; "an
 * unregistered THROUGH man, EDGE or INTERIOR, comes to the next tick"; "an INTERIOR man who is neither ARC
 * nor THROUGH is not walked". A registered THROUGH man is not walked (he shuts the FRONT lane, so only the
 * INTERIOR lane, by alignment, lets a step-up meet an EDGE one), nor is a THROUGH man he dodged, who comes
 * from BEHIND (ADR:375): the build's readings, part-2.6.md. A threat with no approach walks by alignment.
 */
function planned(man: { readonly approach: ThreatApproach | undefined; readonly alignment: RushAlignment; readonly registered: boolean; readonly behind: boolean }): Kind {
  if (man.approach === "ARC") return "DELAY";
  if (man.approach === "THROUGH") return man.registered || man.behind ? "NONE" : "NEXT_TICK";
  return man.alignment === "EDGE" ? "DELAY" : "NONE";
}

/** The size the plan names for the two drops it names (REAL from the playbook, ADR:594): 0.7 s in shotgun, 1.0 s under center. */
const SIZE_BY_DROP: ReadonlyMap<number, number> = new Map([
  [5.0, 0.7],
  [7.0, 1.0],
]);
const round1 = (x: number): number => Number(x.toFixed(1));
const near = (a: number, b: number): boolean => Math.abs(a - b) < 1e-9;

// --- 1. the parts ---------------------------------------------------------------------------------------

describe("ADR-089 step 7, 2.6: the step-up sized by the drop, as pure arithmetic", () => {
  const T = J5_TUNABLES;
  const threat = (etaTick: number, approach: ThreatApproach = "ARC"): RushThreat =>
    ({ rusher: playerId("de1"), etaTick, alignment: "EDGE", wonAtTick: 1.0, rollRef: "g/rush/t1.0/de1:rep", approach }) as unknown as RushThreat;

  it("stepUpDelaySeconds: the card's drop over 7 yards a second, to the tenth: 0.7 s in shotgun (5.0 yards), 1.0 s under center (7.0 yards, today's constant); a drop that is no number of yards is refused", () => {
    expect(STEP_UP_SIZING_FILED.yardsPerSecond).toBe(7);
    expect(stepUpDelaySeconds(STEP_UP_SIZING_FILED, 5.0)).toBe(0.7);
    expect(stepUpDelaySeconds(STEP_UP_SIZING_FILED, 7.0)).toBe(1.0);
    expect(stepUpDelaySeconds(STEP_UP_SIZING_FILED, 7.0)).toBe(DEFAULT_TUNABLES.pocketMovement.stepUp.edgeThreatDelaySeconds);
    for (const [yards, seconds] of [
      [0, 0],
      [3.0, 0.4],
      [3.5, 0.5],
      [6.0, 0.9],
      [8.0, 1.1],
      [9.0, 1.3],
      [10.5, 1.5],
    ] as const) {
      expect(stepUpDelaySeconds(STEP_UP_SIZING_FILED, yards), `${yards} yards`).toBe(seconds);
    }
    for (const yards of [Number.NaN, -1, Number.POSITIVE_INFINITY]) {
      expect(() => stepUpDelaySeconds(STEP_UP_SIZING_FILED, yards)).toThrow(`a step-up sized by a drop of ${String(yards)} yards`);
    }
    // Every hand-built card drops 5.0 yards (shotgun), so the fixture corpus walks at 0.7 s unless a test sets 7.0.
    expect(buildScenario().calls.offense.dropDepthYards).toBe(5.0);
  });

  it("stepUpWalkOf: every pair of approach and alignment, registered or not, dodged or not, as the plan words it (every ARC man DELAYED, INTERIOR ARC included; every other EDGE man who is not THROUGH DELAYED; a THROUGH man he has not registered to the next tick; an INTERIOR man neither ARC nor THROUGH not walked), but for the build's own reading: a THROUGH man he dodged, who comes from behind him and whom the plan's words bring to the next tick, is left where he is (ADR:833 and :375)", () => {
    // [approach, alignment, registered, not registered], a man he has not dodged.
    const TABLE: readonly (readonly [ThreatApproach, RushAlignment, Kind, Kind])[] = [
      ["ARC", "EDGE", "DELAY", "DELAY"],
      ["ARC", "INTERIOR", "DELAY", "DELAY"],
      ["FREE", "EDGE", "DELAY", "DELAY"],
      ["PUSH", "EDGE", "DELAY", "DELAY"],
      ["THROUGH", "EDGE", "NONE", "NEXT_TICK"],
      ["THROUGH", "INTERIOR", "NONE", "NEXT_TICK"],
      ["FREE", "INTERIOR", "NONE", "NONE"],
      ["PUSH", "INTERIOR", "NONE", "NONE"],
    ];
    let rows = 0;
    for (const [approach, alignment, registeredKind, unregisteredKind] of TABLE) {
      for (const registered of [true, false]) {
        for (const behind of [false, true]) {
          // A man he dodged comes from BEHIND: the climb is not into him, so a THROUGH man is not brought on.
          const want: Kind = approach === "THROUGH" && behind ? "NONE" : registered ? registeredKind : unregisteredKind;
          const man: StepUpMan = { approach, alignment, registered, behind };
          expect(stepUpWalkOf(STEP_UP_SIZING_FILED, man), JSON.stringify(man)).toBe(want);
          expect(planned(man), JSON.stringify(man)).toBe(want);
          rows += 1;
        }
      }
    }
    expect(rows).toBe(32);
    // A threat no rule labels walks by its alignment, as today (none arises under the sight block).
    for (const registered of [true, false]) {
      expect(stepUpWalkOf(STEP_UP_SIZING_FILED, { approach: undefined, alignment: "EDGE", registered, behind: false })).toBe("DELAY");
      expect(stepUpWalkOf(STEP_UP_SIZING_FILED, { approach: undefined, alignment: "INTERIOR", registered, behind: false })).toBe("NONE");
    }
  });

  it("stepUpDelayed: the sized delay on the tenth, cut to end at the clock's last tick (clock.maxTick) so no walked man is carried past it; the same record when the delay or the cut leaves him where he was; every other field his own", () => {
    const max = T.clock.maxTick;
    expect(max).toBe(6);
    expect(stepUpDelayed(threat(3.0), 0.7, max).etaTick).toBe(3.7);
    expect(stepUpDelayed(threat(3.0), 1.0, max).etaTick).toBe(4.0);
    // 2.3 + 0.7 is 2.9999999999999996 in floating point: the walk keeps the tenth.
    expect(stepUpDelayed(threat(2.3), 0.7, max).etaTick).toBe(3.0);
    // The cut: an arrival the delay would carry past 6.0 ends at 6.0.
    expect(stepUpDelayed(threat(5.6), 0.7, max).etaTick).toBe(6.0);
    expect(stepUpDelayed(threat(5.5), 1.0, max).etaTick).toBe(6.0);
    expect(stepUpDelayed(threat(5.3), 0.7, max).etaTick).toBe(6.0);
    expect(stepUpDelayed(threat(5.2), 0.7, max).etaTick).toBe(5.9);
    const atClock = threat(6.0);
    expect(stepUpDelayed(atClock, 0.7, max)).toBe(atClock);
    const still = threat(2.0);
    expect(stepUpDelayed(still, 0, max)).toBe(still);
    const moved = stepUpDelayed(threat(2.3, "PUSH"), 0.7, max);
    expect({ ...moved, etaTick: 2.3 }).toEqual(threat(2.3, "PUSH"));
  });

  it("stepUpNextTick: a THROUGH man stepped into comes to the next tick (one tick step), only when that is sooner than his own arrival; every other field his own", () => {
    const step = T.clock.tickStepSeconds;
    expect(step).toBe(0.5);
    expect(stepUpNextTick(threat(3.0, "THROUGH"), 1.5, step)).toEqual({ ...threat(3.0, "THROUGH"), etaTick: 2.0 });
    expect(stepUpNextTick(threat(4.2, "THROUGH"), 2.5, step).etaTick).toBe(3.0);
    const next = threat(2.0, "THROUGH");
    expect(stepUpNextTick(next, 1.5, step)).toBe(next);
    const sooner = threat(1.9, "THROUGH");
    expect(stepUpNextTick(sooner, 1.5, step)).toBe(sooner);
  });
});

// --- the corpus ---------------------------------------------------------------------------------------

type Build = () => { readonly state: MatchGameState; readonly calls: PlayCalls };
type Fixtures = readonly (readonly [string, Build])[];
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
/** H0's fixtures (H0's tree needs the snap picture). */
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
/** Shape S with the push window (no picture): the fixtures, the bull rusher among them. */
const S_FIXTURES: Fixtures = PASS_FIXTURES;
/** `fixtures` with the card's drop at `yards` (every hand-built card drops 5.0). */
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

interface Arm {
  readonly name: string;
  readonly tunables: Tunables;
  /** The same tree without the sizing. */
  readonly base: Tunables;
  readonly fixtures: Fixtures;
  /** Registration by looks: the walk reads the book; without it every threat counts as registered. */
  readonly looks: boolean;
  /** The climb lane the tree reads (`pocket.climbLane`): FRONT on H0's tree (as on every filed step-7 arm), INTERIOR (today's, by alignment) on the shape-S test tree. */
  readonly lane: "FRONT" | "INTERIOR";
}
/** The looks at a hard stand-in target (100, a test value), so that looks miss and men run on unregistered. */
const HARD = { ...LOOKS_FILED, target: 100 };
const sighted = (tree: Tunables, sight: object): Tunables => withStep7(withOuts(tree, OUTS_UNSEEN), { sight });
const J5_ARM: Arm = { name: "J5 on H0's tree", tunables: J5_TUNABLES, base: S7_TUNABLES, fixtures: H0_FIXTURES, looks: false, lane: "FRONT" };
const J5W_ARM: Arm = { name: "J5's block on the shape-S test tree (INTERIOR lane)", tunables: J5W_TUNABLES, base: S7W_TUNABLES, fixtures: S_FIXTURES, looks: false, lane: "INTERIOR" };
const LOOKS_ARM: Arm = {
  name: "the looks with the sizing on H0's tree",
  tunables: sighted(S7_TUNABLES, SIGHT_LOOKS_STEP_UP),
  base: sighted(S7_TUNABLES, SIGHT_LOOKS),
  fixtures: H0_FIXTURES,
  looks: true,
  lane: "FRONT",
};
const HARD_ARM: Arm = {
  name: "the looks at a hard target with the sizing on H0's tree",
  tunables: sighted(S7_TUNABLES, { ...SIGHT_LOOKS_STEP_UP, registration: HARD }),
  base: sighted(S7_TUNABLES, { registration: HARD }),
  fixtures: H0_FIXTURES,
  looks: true,
  lane: "FRONT",
};
const HARD_W_ARM: Arm = {
  name: "the looks at a hard target with the sizing on the shape-S test tree (INTERIOR lane)",
  tunables: sighted(S7W_TUNABLES, { ...SIGHT_LOOKS_STEP_UP, registration: HARD }),
  base: sighted(S7W_TUNABLES, { registration: HARD }),
  fixtures: S_FIXTURES,
  looks: true,
  lane: "INTERIOR",
};
const HARD_W_SS_ARM: Arm = {
  name: "the looks at a hard target with the sizing and the sidestep on the shape-S test tree (INTERIOR lane)",
  tunables: sighted(S7W_TUNABLES, { ...SIGHT_LOOKS_STEP_UP, registration: HARD, sidestep: SIDESTEP_FILED }),
  base: sighted(S7W_TUNABLES, { registration: HARD, sidestep: SIDESTEP_FILED }),
  fixtures: S_FIXTURES,
  looks: true,
  lane: "INTERIOR",
};
const UNDER_CENTER: readonly Arm[] = [
  { ...J5_ARM, name: "J5 on H0's tree, under center", fixtures: atDrop(H0_FIXTURES, 7.0) },
  { ...J5W_ARM, name: "J5's block on the shape-S test tree (INTERIOR lane), under center", fixtures: atDrop(S_FIXTURES, 7.0) },
];
/** The arms played as built. */
const ARMS: readonly Arm[] = [J5_ARM, J5W_ARM, LOOKS_ARM, HARD_ARM, HARD_W_ARM, HARD_W_SS_ARM, ...UNDER_CENTER];
/** The arms played again with the approach card's answers turned (`relabelFor`). */
const RELABELLED: readonly Arm[] = [J5_ARM, J5W_ARM, HARD_ARM, HARD_W_ARM, HARD_W_SS_ARM];
const SEEDS = 40;

/** One `stepUpWalkOf` call: the man as the walk read him, its answer, and whom the book saw then. */
interface WalkCall {
  readonly man: StepUpMan;
  readonly result: Kind;
  readonly sees: ReadonlyMap<string, boolean> | undefined;
}
interface Played {
  readonly arm: Arm;
  readonly where: string;
  readonly fixture: string;
  readonly seed: string;
  readonly build: Build;
  readonly drop: number;
  readonly relabelled: boolean;
  readonly events: readonly MatchEventEnvelope[];
  readonly records: readonly Step7Record[];
  readonly walks: readonly WalkCall[];
}

const APPROACHES: readonly ThreatApproach[] = ["ARC", "THROUGH", "FREE", "PUSH"];
/**
 * A test's turn of the approach card's answers for seed `i`: each answer moved along ARC, THROUGH, FREE,
 * PUSH by the seed (and two more for an INTERIOR man), so that every approach meets every alignment
 * across the seeds, INTERIOR ARC (which the card never gives) among them. Every threat of the play still
 * carries one approach from its creation on, and every rule reads that one; nothing else is changed.
 */
const relabelFor =
  (i: number) =>
  (natural: string, alignment: string): string =>
    APPROACHES[(i + APPROACHES.indexOf(natural as ThreatApproach) + (alignment === "EDGE" ? 0 : 2)) % APPROACHES.length]!;

/** One play under step 7's petitions, its alignments declared, the walk's calls and the book read at each. */
function played(arm: Arm, fixture: string, build: Build, seed: string, relabel?: number): Played {
  H.books.length = 0;
  H.walks.length = 0;
  const { state, calls } = build();
  const declared = withDeclaredAlignments(state, calls, arm.tunables);
  H.men = declared.defense.rush.map((r) => r.rusher);
  H.relabel = relabel === undefined ? undefined : relabelFor(relabel);
  const r = recorder7();
  try {
    const { events } = simulatePassPlayWith(state, declared, seed, arm.tunables, { petitions: GRANTED_S7, step7Recorder: r });
    return {
      arm,
      where: `${arm.name} ${fixture} ${seed}${relabel === undefined ? "" : ", relabelled"}`,
      fixture,
      seed,
      build,
      drop: declared.offense.dropDepthYards,
      relabelled: relabel !== undefined,
      events,
      records: [...r.records],
      walks: [...(H.walks as WalkCall[])],
    };
  } finally {
    H.relabel = undefined;
  }
}

let naturalCache: readonly Played[] | undefined;
/** Every arm's plays as built, once (about 4,300 plays). */
function natural(): readonly Played[] {
  naturalCache ??= ARMS.flatMap((arm) => arm.fixtures.flatMap(([fixture, build]) => Array.from({ length: SEEDS }, (_, i) => played(arm, fixture, build, `step-up-${i}`))));
  return naturalCache;
}
let relabelledCache: readonly Played[] | undefined;
/** The relabelled arms' plays, once (about 2,700 plays; the fixture's name is in the seed, so the turns fall on different plays fixture by fixture). */
function relabelled(): readonly Played[] {
  relabelledCache ??= RELABELLED.flatMap((arm) =>
    arm.fixtures.flatMap(([fixture, build]) => Array.from({ length: SEEDS }, (_, i) => played(arm, fixture, build, `step-up-turned-${fixture}-${i}`, i))),
  );
  return relabelledCache;
}
/**
 * The clock's cut is rare on the fixtures: an arrival must stand within one size of clock.maxTick when he
 * steps up, which the bull rusher's and the stalled pocket's late threats on the shape-S test tree reach
 * (none on H0's tree in 200 seeds a fixture, MEASURED). These two fixtures, on the shape-S test tree,
 * shotgun and under center, the sizing alone and under the looks at the hard target, 200 seeds each.
 */
const CUT_FIXTURES: Fixtures = S_FIXTURES.filter(([name]) => name === "bull rush" || name === "stalled pocket");
const CUT_ARMS: readonly Arm[] = [
  { ...J5W_ARM, fixtures: CUT_FIXTURES },
  { ...J5W_ARM, name: "J5's block on the shape-S test tree (INTERIOR lane), under center", fixtures: atDrop(CUT_FIXTURES, 7.0) },
  { ...HARD_W_ARM, name: "the looks at a hard target with the sizing on the shape-S test tree (INTERIOR lane), under center", fixtures: atDrop(CUT_FIXTURES, 7.0) },
];
const CUT_SEEDS = 200;
let cutCache: readonly Played[] | undefined;
/** The cut corpus's plays, once (1,200 plays). */
function cutCorpus(): readonly Played[] {
  cutCache ??= CUT_ARMS.flatMap((arm) => arm.fixtures.flatMap(([fixture, build]) => Array.from({ length: CUT_SEEDS }, (_, i) => played(arm, fixture, build, `step-up-${i}`))));
  return cutCache;
}
const baseCache = new Map<string, readonly MatchEventEnvelope[]>();
/** The same play on the arm's tree without the sizing (as built, never relabelled). */
function baseOf(p: Played): readonly MatchEventEnvelope[] {
  let events = baseCache.get(p.where);
  if (events === undefined) {
    const { state, calls } = p.build();
    const declared = withDeclaredAlignments(state, calls, p.arm.base);
    events = simulatePassPlayWith(state, declared, p.seed, p.arm.base, { petitions: GRANTED_S7, step7Recorder: recorder7() }).events;
    baseCache.set(p.where, events);
  }
  return events;
}

// --- reading the stream -------------------------------------------------------------------------------

/** Each event's tick (an event without one stands on the last TICK's). */
function ticksOf(events: readonly MatchEventEnvelope[]): number[] {
  let tick = 0;
  return events.map((e) => {
    if (e.event.type === "TICK") tick = e.event.payload.tick;
    return (e.event as { tick?: number }).tick ?? tick;
  });
}

interface Publication {
  readonly index: number;
  readonly tick: number;
  readonly rusher: string;
  readonly state: string;
  readonly etaTick: number;
  readonly rollRef: string;
  readonly approach: ThreatApproach | undefined;
  readonly alignment: RushAlignment;
}
function publicationsOf(events: readonly MatchEventEnvelope[]): Publication[] {
  const ticks = ticksOf(events);
  return events.flatMap((e, index) =>
    e.event.type === "RUSH_THREAT"
      ? [
          {
            index,
            tick: ticks[index]!,
            rusher: String(e.event.payload.rusher),
            state: e.event.payload.state,
            etaTick: e.event.payload.etaTick,
            rollRef: e.event.payload.rollRef,
            approach: e.event.payload.approach as ThreatApproach | undefined,
            alignment: e.event.payload.alignment,
          },
        ]
      : [],
  );
}

/** A won dodge's DELAYED names the `:dodge` CHECK; the record he keeps carries his own rollRef (F-04). */
const DODGED = /:dodge$/;

/** One man live at a STEP_UP, as his publications state him. */
interface LiveMan {
  readonly rusher: string;
  readonly approach: ThreatApproach | undefined;
  readonly alignment: RushAlignment;
  readonly etaTick: number;
  /** The threat's own rollRef: his last publication's, a won dodge's DELAYED passed over. */
  readonly rollRef: string;
  /** He won a SIDESTEP against this man earlier in the play: the man comes from BEHIND. */
  readonly behind: boolean;
}
/** One STEP_UP, what stood at it, and the run of RUSH_THREATs right after its decision. */
interface Climb {
  readonly index: number;
  readonly seq: number;
  readonly tick: number;
  /** Every man live at it whose threat its own tick did not create: the men the walk reads. */
  readonly men: readonly LiveMan[];
  /** Every man live at it whose threat its own tick's line battle created. */
  readonly created: readonly LiveMan[];
  readonly run: readonly Publication[];
}
/** Each STEP_UP of a play (a `QB_DECISION` STEP_UP is published by the climb, before its consequences). */
function climbsOf(events: readonly MatchEventEnvelope[]): Climb[] {
  const ticks = ticksOf(events);
  const pubs = publicationsOf(events);
  const out: Climb[] = [];
  events.forEach((e, index) => {
    if (e.event.type !== "QB_DECISION" || e.event.payload.choice !== "STEP_UP") return;
    const tick = ticks[index]!;
    const byMan = new Map<string, Publication[]>();
    for (const p of pubs) if (p.index < index) byMan.set(p.rusher, [...(byMan.get(p.rusher) ?? []), p]);
    const men: LiveMan[] = [];
    const created: LiveMan[] = [];
    for (const [rusher, list] of byMan) {
      const last = list.at(-1)!;
      if ((last.state !== "TRAVELLING" && last.state !== "DELAYED") || !(last.etaTick > tick)) continue;
      const own = [...list].reverse().find((p) => !DODGED.test(p.rollRef))!;
      const man: LiveMan = {
        rusher,
        approach: last.approach,
        alignment: last.alignment,
        etaTick: last.etaTick,
        rollRef: own.rollRef,
        behind: list.some((p) => p.state === "DELAYED" && DODGED.test(p.rollRef)),
      };
      // Created on this tick: a TRAVELLING on it with no live record before (none, or a RESET).
      const createdHere = list.some((p, k) => near(p.tick, tick) && p.state === "TRAVELLING" && (k === 0 || list[k - 1]!.state === "RESET"));
      (createdHere ? created : men).push(man);
    }
    const run: Publication[] = [];
    for (let i = index + 1; i < events.length && events[i]!.event.type === "RUSH_THREAT"; i++) run.push(pubs.find((p) => p.index === i)!);
    out.push({ index, seq: e.seq, tick, men, created, run });
  });
  return out;
}

/** One man the walk read at a STEP_UP, with what it did. */
interface Walked {
  readonly climb: Climb;
  readonly man: LiveMan;
  readonly registered: boolean;
  readonly kind: Kind;
  /** His publication in the step-up's run, if the walk moved him. */
  readonly published: Publication | undefined;
  /** A DELAY the clock's last tick cut short (his arrival plus the size past it). */
  readonly cut: boolean;
}

/**
 * Every STEP_UP of a play under the sizing, checked man by man against the plan's table: the walk read each
 * man live at it whose threat its tick did not create, once (its calls, in any order, are those men with
 * their registration as the book stood and their dodges), and the run right after the decision is the
 * walk's publications and nothing else: a DELAY by the card's size, cut to end at clock.maxTick (published
 * DELAYED unless the cut leaves him where he was), a NEXT_TICK to the tick after (published TRAVELLING unless
 * he is already due by then), each keeping the threat's own rollRef. Returns the men walked.
 */
function walksOf(p: Played): Walked[] {
  const size = SIZE_BY_DROP.get(p.drop);
  if (size === undefined) throw new Error(`${p.where}: a drop of ${p.drop} yards the plan does not name`);
  const maxTick = p.arm.tunables.clock.maxTick;
  const step = p.arm.tunables.clock.tickStepSeconds;
  const out: Walked[] = [];
  let next = 0;
  for (const climb of climbsOf(p.events)) {
    const at = `${p.where} STEP_UP t${climb.tick.toFixed(1)}`;
    const calls = p.walks.slice(next, next + climb.men.length);
    next += calls.length;
    expect(calls.length, `${at}: one walk call a man`).toBe(climb.men.length);
    const sees = calls[0]?.sees;
    const byRusher = new Map(climb.run.map((x) => [x.rusher, x]));
    expect(byRusher.size, `${at}: no man twice in the run`).toBe(climb.run.length);
    const wanted: string[] = [];
    let moved = 0;
    for (const man of climb.men) {
      let registered = true;
      if (p.arm.looks) {
        const seen = sees?.get(man.rusher);
        expect(seen, `${at}: the book on ${man.rusher}`).toBeDefined();
        registered = seen === true;
      }
      const kind = planned({ ...man, registered });
      wanted.push(JSON.stringify([man.alignment, man.approach, registered, man.behind, kind]));
      const pub = byRusher.get(man.rusher);
      const stated = pub === undefined ? undefined : { state: pub.state, etaTick: pub.etaTick, rollRef: pub.rollRef };
      let cut = false;
      if (kind === "DELAY") {
        const eta = Math.min(maxTick, round1(man.etaTick + size));
        cut = round1(man.etaTick + size) > maxTick;
        if (eta > man.etaTick) {
          expect(stated, `${at}: ${man.rusher} DELAYED`).toEqual({ state: "DELAYED", etaTick: eta, rollRef: man.rollRef });
          moved += 1;
        } else {
          expect(stated, `${at}: ${man.rusher} already at the clock`).toBeUndefined();
        }
      } else if (kind === "NEXT_TICK") {
        const eta = round1(climb.tick + step);
        if (eta < man.etaTick) {
          expect(stated, `${at}: ${man.rusher} to the next tick`).toEqual({ state: "TRAVELLING", etaTick: eta, rollRef: man.rollRef });
          moved += 1;
        } else {
          expect(stated, `${at}: ${man.rusher} already due by the next tick`).toBeUndefined();
        }
      } else {
        expect(stated, `${at}: ${man.rusher} not walked`).toBeUndefined();
      }
      out.push({ climb, man, registered, kind, published: pub, cut });
    }
    // Nothing else in the run: no man created on its tick, no RESET, no one the table leaves alone.
    expect(climb.run.length, `${at}: ${JSON.stringify(climb.run)}`).toBe(moved);
    const got = calls.map((c) => JSON.stringify([c.man.alignment, c.man.approach, c.man.registered, c.man.behind, c.result]));
    expect([...got].sort(), at).toEqual([...wanted].sort());
  }
  expect(next, `${p.where}: every walk call belongs to a STEP_UP`).toBe(p.walks.length);
  return out;
}

const QB_HITS = (events: readonly MatchEventEnvelope[]) =>
  events.flatMap((e, index) => (e.event.type === "QB_HIT" ? [{ index, rusher: String(e.event.payload.rusher), from: e.event.payload.from, phase: e.event.payload.phase }] : []));

/** The play's end: the horizon coverage sack (no QB_HIT SACK, no throw or throwaway, no pursuit, today's sack yards and runoff). */
function horizonSack(events: readonly MatchEventEnvelope[], t: Tunables): boolean {
  const types = new Set(events.map((e) => e.event.type));
  if (types.has("THROW") || types.has("THROWAWAY") || types.has("QB_PURSUIT")) return false;
  if (events.some((e) => e.event.type === "QB_HIT" && e.event.payload.phase === "SACK")) return false;
  const result = events.find((e) => e.event.type === "PLAY_RESULT");
  if (result?.event.type !== "PLAY_RESULT") return false;
  const p = result.event.payload;
  return p.yards === -t.result.sackYardsLost && near(p.clockRunoff, t.clock.maxTick + t.result.clockRunoff.sack);
}

// --- 2. in play ---------------------------------------------------------------------------------------

describe("ADR-089 step 7, 2.6: the step-up sized by the drop in play (J5, its block on the shape-S test tree, under the looks)", () => {
  it("at each STEP_UP every man live at it whose threat its tick did not create is walked once by the plan's table, and the run right after the decision is the walk's own publications, man for man, and nothing else", () => {
    const counts = { plays: 0, climbs: 0, read: 0, moved: 0, delayed: 0, nextTick: 0, none: 0 };
    for (const p of [...natural(), ...relabelled()]) {
      counts.plays += 1;
      counts.climbs += climbsOf(p.events).length;
      for (const w of walksOf(p)) {
        counts.read += 1;
        if (w.published !== undefined) counts.moved += 1;
        if (w.kind === "DELAY") counts.delayed += 1;
        else if (w.kind === "NEXT_TICK") counts.nextTick += 1;
        else counts.none += 1;
      }
      // The sizing alone writes no step-7 record (no look, no SLIDE_POCKET, no SIDESTEP).
      if (!p.arm.looks) expect(p.records, p.where).toEqual([]);
    }
    // MEASURED: 7,000 plays, 1,138 STEP_UPs, 249 men read, 181 moved (162 DELAY, 30 NEXT_TICK, 57 NONE).
    expect(counts.climbs).toBeGreaterThan(500);
    expect(counts.moved).toBeGreaterThan(90);
    expect(counts.delayed).toBeGreaterThan(80);
    expect(counts.nextTick).toBeGreaterThan(15);
    expect(counts.none).toBeGreaterThan(25);
  });

  it("the size by the drop: a walked man is DELAYED 0.7 s on a shotgun card (5.0 yards) and 1.0 s under center (7.0 yards), unless the clock cuts it; without the leaf every EDGE threat is DELAYED 1.0 s whatever the card", () => {
    const bySize = new Map<string, number>();
    for (const p of natural()) {
      const size = SIZE_BY_DROP.get(p.drop)!;
      for (const w of walksOf(p)) {
        if (w.kind !== "DELAY" || w.published === undefined || w.cut) continue;
        expect(round1(w.published.etaTick - w.man.etaTick), p.where).toBe(size);
        bySize.set(`${p.drop}:${size}`, (bySize.get(`${p.drop}:${size}`) ?? 0) + 1);
      }
    }
    // Without the leaf (the same plays on the trees without the sizing): today's constant, whatever the drop.
    let today = 0;
    for (const p of natural()) {
      if (p.arm !== J5_ARM && p.arm !== UNDER_CENTER[0]) continue;
      const events = baseOf(p);
      for (const climb of climbsOf(events)) {
        for (const pub of climb.run) {
          if (pub.state !== "DELAYED") continue;
          const before = publicationsOf(events).filter((x) => x.index < climb.index && x.rusher === pub.rusher).at(-1)!;
          expect(pub.alignment, p.where).toBe("EDGE");
          expect(round1(pub.etaTick - before.etaTick), p.where).toBe(DEFAULT_TUNABLES.pocketMovement.stepUp.edgeThreatDelaySeconds);
          today += 1;
        }
      }
    }
    // MEASURED: 44 at 0.7 s, 15 at 1.0 s; 14 of today's.
    expect(bySize.get("5:0.7") ?? 0).toBeGreaterThan(20);
    expect(bySize.get("7:1") ?? 0).toBeGreaterThan(7);
    expect(today).toBeGreaterThan(7);
  });

  it("the cut at the clock: a walk that would carry an arrival past clock.maxTick ends it there, and no step-up retires a man under the leaf (no RESET in any step-up's run); today's walk carries men past it and retires them", () => {
    let cut = 0;
    let atClock = 0;
    let resetsUnderLeaf = 0;
    for (const p of [...natural(), ...relabelled(), ...cutCorpus()]) {
      for (const w of walksOf(p)) {
        if (!w.cut) continue;
        cut += 1;
        if (w.published === undefined) atClock += 1;
        else expect(w.published.etaTick, p.where).toBe(p.arm.tunables.clock.maxTick);
      }
      for (const climb of climbsOf(p.events)) {
        for (const pub of climb.run) {
          expect(pub.etaTick, p.where).toBeLessThanOrEqual(p.arm.tunables.clock.maxTick);
          if (pub.state === "RESET") resetsUnderLeaf += 1;
        }
      }
    }
    expect(resetsUnderLeaf).toBe(0);
    // Today's walk on the cut corpus's plays: an EDGE man carried past the clock is retired right there (RESET).
    let retiredToday = 0;
    for (const p of cutCorpus()) for (const climb of climbsOf(baseOf(p))) retiredToday += climb.run.filter((x) => x.state === "RESET").length;
    // MEASURED: 12 cut (none already at the clock), 15 retired by today's walk.
    expect(cut).toBeGreaterThan(5);
    expect(retiredToday).toBeGreaterThan(5);
  });

  it("no walk on the creation tick: a man whose threat the step-up's own tick created is neither read by the walk nor published by it; today's walk delays such an EDGE man", () => {
    let created = 0;
    for (const p of [...natural(), ...relabelled()]) {
      for (const climb of climbsOf(p.events)) {
        created += climb.created.length;
        for (const man of climb.created) expect(climb.run.some((x) => x.rusher === man.rusher), `${p.where}: ${man.rusher}`).toBe(false);
      }
      walksOf(p);
    }
    let delayedToday = 0;
    for (const p of natural()) {
      if (p.arm !== J5_ARM && p.arm !== J5W_ARM) continue;
      for (const climb of climbsOf(baseOf(p))) {
        for (const man of climb.created) if (man.alignment === "EDGE" && climb.run.some((x) => x.rusher === man.rusher && x.state === "DELAYED")) delayedToday += 1;
      }
    }
    // MEASURED: 40 created on a step-up's tick, 2 of them delayed by today's walk.
    expect(created).toBeGreaterThan(20);
    expect(delayedToday).toBeGreaterThan(0);
  });

  it("every pair of approach and alignment met at a step-up is walked or not as the plan's table says, the rare pairs reached by turning the approach card's answers (INTERIOR ARC only so: no row of the approach card gives an INTERIOR man ARC); a registered man who shuts the lane is never met", () => {
    const cells = new Map<string, number>();
    for (const p of [...natural(), ...relabelled()]) {
      for (const w of walksOf(p)) {
        const key = `${w.man.alignment} ${w.man.approach ?? "-"} ${w.registered ? "registered" : "unregistered"}${w.man.behind ? " dodged" : ""} ${w.kind}`;
        cells.set(key, (cells.get(key) ?? 0) + 1);
      }
    }
    const MET = [
      "EDGE ARC registered DELAY",
      "EDGE ARC unregistered DELAY",
      "INTERIOR ARC registered DELAY",
      "INTERIOR ARC unregistered DELAY",
      "EDGE FREE registered DELAY",
      "EDGE FREE unregistered DELAY",
      "EDGE PUSH registered DELAY",
      "EDGE PUSH unregistered DELAY",
      "EDGE THROUGH unregistered NEXT_TICK",
      "INTERIOR THROUGH unregistered NEXT_TICK",
      "EDGE THROUGH registered NONE",
      "INTERIOR FREE unregistered NONE",
      "INTERIOR PUSH unregistered NONE",
      "INTERIOR THROUGH unregistered dodged NONE",
    ];
    // MEASURED: every one met, the rarest (EDGE FREE either way, EDGE THROUGH unregistered) 2 to 4 times; a dodged
    // THROUGH man he has not registered again, left where he is (the build's reading, readings item 19), 3 times,
    // 2 as built and 1 turned, all on the hard looks with the sidestep (2026-12-03, logs/part-half-checks-again/
    // third/walk1-cells.log).
    for (const cell of MET) expect(cells.get(cell) ?? 0, cell).toBeGreaterThan(0);
    // A registered INTERIOR man who is not ARC shuts the lane under both rules (FRONT by his from-class,
    // INTERIOR by his alignment), so no step-up meets him.
    for (const cell of cells.keys()) expect(/^INTERIOR (THROUGH|FREE|PUSH) registered (DELAY|NEXT_TICK|NONE)$/.test(cell), cell).toBe(false);
  });

  it("STEP_UP only with the climb lane open: under FRONT no registered FRONT threat among the men it reads (a man he dodged comes from BEHIND and shuts none), under INTERIOR no registered INTERIOR threat", () => {
    let read = 0;
    for (const p of [...natural(), ...relabelled()]) {
      for (const w of walksOf(p)) {
        if (!w.registered) continue;
        read += 1;
        if (p.arm.lane === "FRONT") {
          expect(!w.man.behind && w.man.approach !== undefined && fromOf(w.man.approach, w.man.alignment) === "FRONT", `${p.where}: ${w.man.rusher}`).toBe(false);
        } else {
          expect(w.man.alignment, `${p.where}: ${w.man.rusher}`).toBe("EDGE");
        }
      }
    }
    // MEASURED: 120.
    expect(read).toBeGreaterThan(50);
  });

  it("an ARC man climbed under comes back from BEHIND: every later QB_HIT by a man the walk DELAYED as ARC states from BEHIND", () => {
    let hits = 0;
    for (const p of [...natural(), ...relabelled()]) {
      const walked = walksOf(p).filter((w) => w.kind === "DELAY" && w.man.approach === "ARC");
      for (const hit of QB_HITS(p.events)) {
        const w = walked.find((x) => x.man.rusher === hit.rusher && x.climb.index < hit.index);
        if (w === undefined) continue;
        expect(hit.from, p.where).toBe("BEHIND");
        hits += 1;
      }
    }
    // MEASURED: 15.
    expect(hits).toBeGreaterThan(5);
  });

  it("his pressure is reset when the walk delays him (stepUp.resetsEdgePressure, as today): with the reset off a play is the same up to its first step-up that walked a man, and some plays part after it", () => {
    // The tunables' type holds the literal true (they are `as const`); false is a test value, hence the cast.
    const noReset = (t: Tunables): Tunables =>
      ({ ...t, pocketMovement: { ...t.pocketMovement, stepUp: { ...t.pocketMovement.stepUp, resetsEdgePressure: false } } }) as unknown as Tunables;
    const arm: Arm = { ...J5_ARM, tunables: noReset(J5_TUNABLES), name: "J5 on H0's tree, no pressure reset" };
    let parted = 0;
    let same = 0;
    for (const p of natural()) {
      if (p.arm !== J5_ARM) continue;
      const q = played(arm, p.fixture, p.build, p.seed);
      const first = walksOf(p).find((w) => w.kind === "DELAY");
      if (first === undefined) {
        expect(JSON.stringify(q.events), p.where).toBe(JSON.stringify(p.events));
        same += 1;
        continue;
      }
      const upTo = first.climb.index + 1 + first.climb.run.length;
      expect(JSON.stringify(q.events.slice(0, upTo)), p.where).toBe(JSON.stringify(p.events.slice(0, upTo)));
      if (JSON.stringify(q.events) !== JSON.stringify(p.events)) parted += 1;
    }
    // MEASURED: 555 the same, 3 parted.
    expect(same).toBeGreaterThan(250);
    expect(parted).toBeGreaterThan(0);
  });

  it("proof:no-sack-after-step-up (s7.stepUpSack), the walk's half: under the leaf no step-up retires a man or carries his arrival past the clock, so a man it walked is still due on the play's clock; the horizon coverage sacks after a step-up are the base's own", () => {
    let walkedToClock = 0;
    let sacksLeaf = 0;
    let sacksBase = 0;
    let notInBase = 0;
    for (const p of [...natural(), ...cutCorpus()]) {
      if (p.arm !== J5_ARM && p.arm !== J5W_ARM && p.arm !== UNDER_CENTER[0] && p.arm !== UNDER_CENTER[1] && !CUT_ARMS.includes(p.arm)) continue;
      const climbs = climbsOf(p.events);
      for (const w of walksOf(p)) {
        if (w.published !== undefined) expect(w.published.etaTick, p.where).toBeLessThanOrEqual(p.arm.tunables.clock.maxTick);
        if (w.cut) walkedToClock += 1;
      }
      for (const climb of climbs) expect(climb.run.some((x) => x.state === "RESET"), p.where).toBe(false);
      const base = baseOf(p);
      const leafSack = climbs.length > 0 && horizonSack(p.events, p.arm.tunables);
      const baseSack = climbsOf(base).length > 0 && horizonSack(base, p.arm.base);
      if (leafSack) sacksLeaf += 1;
      if (baseSack) sacksBase += 1;
      if (leafSack && !baseSack) notInBase += 1;
    }
    // MEASURED: 168 under the leaf, 178 in the base, none the base lacks; 12 walked to the clock. The base's own
    // are why the clause cannot be read as no such sack at all on H0's tree (the stage note, part-2.6.md).
    expect(notInBase).toBe(0);
    expect(sacksLeaf).toBeLessThanOrEqual(sacksBase);
    expect(sacksBase).toBeGreaterThan(50);
    expect(walkedToClock).toBeGreaterThan(5);
  });

  it("J5 is H0 up to its first STEP_UP, event for event, and its block on the shape-S test tree that tree, and the looks with the sizing the looks alone, records included; a play with no STEP_UP is its base's whole", () => {
    let whole = 0;
    let prefix = 0;
    let parted = 0;
    for (const p of natural()) {
      if (p.arm !== J5_ARM && p.arm !== J5W_ARM && p.arm !== LOOKS_ARM) continue;
      const base = baseOf(p);
      const first = p.events.findIndex((e) => e.event.type === "QB_DECISION" && e.event.payload.choice === "STEP_UP");
      if (first < 0) {
        expect(JSON.stringify(p.events), p.where).toBe(JSON.stringify(base));
        whole += 1;
        continue;
      }
      expect(JSON.stringify(p.events.slice(0, first + 1)), p.where).toBe(JSON.stringify(base.slice(0, first + 1)));
      if (JSON.stringify(p.events) !== JSON.stringify(base)) parted += 1;
      prefix += 1;
    }
    // The looks' records up to the first STEP_UP are the looks alone's.
    for (const p of natural()) {
      if (p.arm !== LOOKS_ARM) continue;
      const first = p.events.find((e) => e.event.type === "QB_DECISION" && e.event.payload.choice === "STEP_UP");
      const { state, calls } = p.build();
      const r = recorder7();
      simulatePassPlayWith(state, withDeclaredAlignments(state, calls, p.arm.base), p.seed, p.arm.base, { petitions: GRANTED_S7, step7Recorder: r });
      const upTo = (records: readonly Step7Record[]) => (first === undefined ? records : records.filter((x) => x.at.seq <= first.seq));
      expect(JSON.stringify(upTo(p.records)), p.where).toBe(JSON.stringify(upTo(r.records)));
    }
    // MEASURED: 1,414 whole, 226 to the first STEP_UP, 19 of them parted after it.
    expect(whole).toBeGreaterThan(700);
    expect(prefix).toBeGreaterThan(100);
    expect(parted).toBeGreaterThan(8);
  });

  it("the gate: the sizing alone asks for no petition (J5 and its block play through simulatePassPlay, with no recorder, the same stream); under the looks it waits for P13, as the looks do (P21 first under the build's own petitions)", () => {
    for (const arm of [J5_ARM, J5W_ARM, UNDER_CENTER[0]!]) {
      for (const [fixture, build] of arm.fixtures.slice(0, 5)) {
        const { state, calls } = build();
        const declared = withDeclaredAlignments(state, calls, arm.tunables);
        const open = simulatePassPlay(state, declared, `gate-${fixture}`, arm.tunables).events;
        expect(JSON.stringify(open), `${arm.name} ${fixture}`).toBe(JSON.stringify(played(arm, fixture, build, `gate-${fixture}`).events));
      }
    }
    const { state, calls } = buildScenario();
    const declared = withDeclaredAlignments(state, withPicture(state, calls), LOOKS_ARM.tunables);
    // The build's own petitions: the looks' tree carries the blocked catcher unseen, which the gate refuses by P21 before P13.
    expect(() => simulatePassPlay(state, declared, "gate", LOOKS_ARM.tunables)).toThrow(/refused until petition P21 is in contracts/);
    const r = recorder7();
    expect(() => simulatePassPlayWith(state, declared, "gate", LOOKS_ARM.tunables, { petitions: { ...GRANTED_S7, P13: false }, step7Recorder: r })).toThrow(
      "the registration LOOKS (pocket.sight.registration) is refused until petition P13 is in contracts",
    );
    expect(r.records).toEqual([]);
  });

  it("the same stream and the same records twice (rule 4)", () => {
    for (const arm of [...ARMS, ...RELABELLED]) {
      for (const [fixture, build] of arm.fixtures.slice(0, 4)) {
        for (const [seed, turn] of [["twice-a", undefined], ["twice-b", 3]] as const) {
          const a = played(arm, fixture, build, seed, turn);
          const b = played(arm, fixture, build, seed, turn);
          expect(JSON.stringify(b.events), a.where).toBe(JSON.stringify(a.events));
          expect(JSON.stringify(b.records), a.where).toBe(JSON.stringify(a.records));
          expect(JSON.stringify(b.walks), a.where).toBe(JSON.stringify(a.walks));
        }
      }
    }
  });
});
