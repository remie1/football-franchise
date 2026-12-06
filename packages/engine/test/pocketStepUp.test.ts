/**
 * ADR-089 step 7, PART 2.6 (step-7 plan §2.6; ADR:833, :843, :1096; D22; AM-20 `stepUp`; critique 2 item
 * 7): THE STEP-UP SIZED BY THE DROP, behind `pocket.sight` with `stepUpSizing` (arm J5, the sizing alone,
 * on H0's tree and as a block on the shape-S test tree, S7W, which reads the INTERIOR lane; the sizing
 * under the looks, where a step-up can meet a THROUGH man he has not registered, alone and with the
 * sidestep on H0's tree, where a man he dodged comes from BEHIND and shuts no lane; the looks at a hard
 * stand-in target with the sizing, alone and with the sidestep). pocket-1.s7 and every filed step-7 arm
 * run H0's tree with the FRONT lane (calibration's `step7OverlayWith` spreads the s5a overlay's
 * `climbLane` FRONT).
 *
 * 1. Its parts, as pure arithmetic: the size (`stepUpDelaySeconds`: the card's drop over 7 yards a second,
 *    to the tenth, so 0.7 s at 5.0 yards and 1.0 s at 7.0, today's constant); the walk (`stepUpWalkOf`:
 *    every pair of approach and alignment, registered or not, dodged or not, against the plan's own
 *    words); the cut at the clock (`stepUpDelayed`); the next tick (`stepUpNextTick`). The FRONT lane
 *    and a man he dodged (`climbLaneOpen` with `behind`) are in `climbLaneFront.test.ts`.
 * 2. In play, read off the stream, the walk's calls, the pressure updates and the book through
 *    pass-through spies (nothing changed but a test's step-up size in one corpus, `stepUpDelaySeconds`
 *    spied): at each STEP_UP every man live at it whose threat its own tick did not create is walked
 *    once, by the plan's table, and the run of RUSH_THREATs right after the decision is the walk's own,
 *    man for man, and nothing else; the size by the card's drop; the cut at the clock, so no step-up
 *    retires a man (with a corpus of its own, the two fixtures whose late threats reach the clock, also
 *    played at a size no card gives); no walk on the creation tick, and the look a created ARC man gets
 *    under the looks; every pair of approach and alignment met at a step-up
 *    walked or not as the table says (the rare pairs reached by turning the approach card's answers in
 *    a test, `threatApproachOf` spied; INTERIOR ARC only so, as no row of the approach card gives an
 *    INTERIOR man ARC, approach.ts about :60 and :84); STEP_UP only with the climb lane open; an ARC
 *    man climbed under comes back from BEHIND; the walk resets the pressure of every man it DELAYs and
 *    of no other, and with the reset off a play parts only after it; `proof:no-sack-after-step-up`
 *    (`s7.stepUpSack`), the walk's half; J5 is H0 up to its first STEP_UP; the gate; the same stream
 *    twice (rule 4).
 *
 * The counts each test asserts a floor for are MEASURED on these seeds (first in the stage note,
 * part-2.6.md); each count's comment gives the date and the kept log it was last measured in.
 */
import { afterEach, describe, expect, it, vi } from "vitest";

/** What the pass play asked of the parts, in the order it asked (pass-through spies), and a test's turn of the approach card's answers. */
const H = vi.hoisted(() => ({
  books: [] as unknown[],
  walks: [] as unknown[],
  /** The card's rushers of the play being played, whom the book is asked about at each walk. */
  men: [] as unknown[],
  relabel: undefined as undefined | ((natural: string, alignment: string) => string),
  /** The pressure updates and the walk's calls, in the order the pass play made them (`{ kind: "pressure" }` and `{ kind: "walk" }`). */
  timeline: [] as unknown[],
  /** A test's step-up size in seconds in place of the card's (`stepUpDelaySeconds`), for the corpus played at a size no card gives (`sizedCorpus`). */
  size: undefined as undefined | number,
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
      H.timeline.push({ kind: "walk" });
      return result;
    }),
    stepUpDelaySeconds: vi.fn((...a: Parameters<typeof real.stepUpDelaySeconds>) => H.size ?? real.stepUpDelaySeconds(...a)),
  };
});
vi.mock("../src/resolve/pocket.js", async (importOriginal) => {
  const real = await importOriginal<typeof import("../src/resolve/pocket.js")>();
  return {
    ...real,
    advancePressure: vi.fn((current: number, update: Parameters<typeof real.advancePressure>[1]) => {
      const result = real.advancePressure(current, update);
      H.timeline.push({ kind: "pressure", rusher: String((update as unknown as { check: { actors: readonly unknown[] } }).check.actors[0]), current, result });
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
import type { Step7Recorder, ThreatApproach } from "../src/events.js";
import { simulatePassPlay } from "../src/index.js";
import { fromOf } from "../src/resolve/approach.js";
import type { RushThreat } from "../src/resolve/rushThreat.js";
import { simulatePassPlayWith } from "../src/sim/passPlay.js";
import { stepUpDelaySeconds, stepUpDelayed, stepUpNextTick, stepUpWalkOf } from "../src/sim/sight.js";
import type { SightBook, StepUpMan, StepUpWalkKind } from "../src/sim/sight.js";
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
  H.timeline.length = 0;
  H.size = undefined;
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

  it("stepUpWalkOf: every pair of approach and alignment, registered or not, dodged or not, as the plan words it (every ARC man DELAYED, INTERIOR ARC included; every other EDGE man who is not THROUGH DELAYED; a THROUGH man he has not registered to the next tick; an INTERIOR man neither ARC nor THROUGH not walked), but for the build's own reading: a THROUGH man he dodged and has not registered again, whom the plan's words bring to the next tick, is left where he is, since he comes from behind him (ADR:833 and :375)", () => {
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
  /** A registration that rolls (in this corpus only the looks; it has no ONE_ROLL arm): the walk reads the book; without one every threat counts as registered. */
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
/**
 * The looks (LOOKS_FILED, at the stand-in target) with the sizing and the sidestep on H0's tree: the FRONT lane,
 * where a man he dodged comes from BEHIND and shuts no lane, so a step-up can meet him registered or not (the
 * side review of 2.6, walk-6).
 */
const SS_ARM: Arm = {
  name: "the looks with the sizing and the sidestep on H0's tree",
  tunables: sighted(S7_TUNABLES, { ...SIGHT_LOOKS_STEP_UP, sidestep: SIDESTEP_FILED }),
  base: sighted(S7_TUNABLES, { ...SIGHT_LOOKS, sidestep: SIDESTEP_FILED }),
  fixtures: H0_FIXTURES,
  looks: true,
  lane: "FRONT",
};
const UNDER_CENTER: readonly Arm[] = [
  { ...J5_ARM, name: "J5 on H0's tree, under center", fixtures: atDrop(H0_FIXTURES, 7.0) },
  { ...J5W_ARM, name: "J5's block on the shape-S test tree (INTERIOR lane), under center", fixtures: atDrop(S_FIXTURES, 7.0) },
];
/** The arms played as built. */
const ARMS: readonly Arm[] = [J5_ARM, J5W_ARM, LOOKS_ARM, HARD_ARM, HARD_W_ARM, HARD_W_SS_ARM, SS_ARM, ...UNDER_CENTER];
/** The arms played again with the approach card's answers turned (`relabelFor`). */
const RELABELED: readonly Arm[] = [J5_ARM, J5W_ARM, HARD_ARM, HARD_W_ARM, HARD_W_SS_ARM, SS_ARM];
const SEEDS = 40;

/** One `stepUpWalkOf` call: the man as the walk read him, its answer, and whom the book saw then. */
interface WalkCall {
  readonly man: StepUpMan;
  readonly result: Kind;
  readonly sees: ReadonlyMap<string, boolean> | undefined;
}
/** One entry of the play's timeline: a pressure update (`advancePressure`, the man's counter before and after) or one walk call. */
type TimelineEntry = { readonly kind: "pressure"; readonly rusher: string; readonly current: number; readonly result: number } | { readonly kind: "walk" };
interface Played {
  readonly arm: Arm;
  readonly where: string;
  readonly fixture: string;
  readonly seed: string;
  readonly build: Build;
  readonly drop: number;
  /** A test's step-up size (`H.size`) the play was played at, in place of the card's; undefined for the card's own. */
  readonly size: number | undefined;
  readonly relabeled: boolean;
  readonly events: readonly MatchEventEnvelope[];
  readonly records: readonly Step7Record[];
  readonly walks: readonly WalkCall[];
  readonly timeline: readonly TimelineEntry[];
  /** At each `:return` look's record, whether the book saw him then. */
  readonly atReturn: readonly { readonly label: string; readonly sees: boolean }[];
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

/**
 * One play under step 7's petitions, its alignments declared, the walk's calls and the book read at each, the
 * pressure updates and walk calls in order, and the book read at each `:return` look. `H.size`, when a test sets
 * it, stands in for the card's step-up size.
 */
function played(arm: Arm, fixture: string, build: Build, seed: string, relabel?: number): Played {
  H.books.length = 0;
  H.walks.length = 0;
  H.timeline.length = 0;
  const { state, calls } = build();
  const declared = withDeclaredAlignments(state, calls, arm.tunables);
  H.men = declared.defense.rush.map((r) => r.rusher);
  H.relabel = relabel === undefined ? undefined : relabelFor(relabel);
  const r = recorder7();
  const atReturn: { label: string; sees: boolean }[] = [];
  const recorder: Step7Recorder = {
    ...r,
    pocketSense: (payload, at) => {
      r.pocketSense(payload, at);
      if (payload.roll.rngLabel.endsWith(":return")) atReturn.push({ label: payload.roll.rngLabel, sees: (H.books.at(-1) as SightBook).sees(payload.actors[1]!) });
    },
  };
  const size = H.size;
  try {
    const { events } = simulatePassPlayWith(state, declared, seed, arm.tunables, { petitions: GRANTED_S7, step7Recorder: recorder });
    return {
      arm,
      where: `${arm.name} ${fixture} ${seed}${relabel === undefined ? "" : ", relabeled"}${size === undefined ? "" : `, sized ${size.toFixed(1)} s`}`,
      fixture,
      seed,
      build,
      drop: declared.offense.dropDepthYards,
      size,
      relabeled: relabel !== undefined,
      events,
      records: [...r.records],
      walks: [...(H.walks as WalkCall[])],
      timeline: [...(H.timeline as TimelineEntry[])],
      atReturn,
    };
  } finally {
    H.relabel = undefined;
  }
}

let naturalCache: readonly Played[] | undefined;
/** Every arm's plays as built, once (4,880 plays: SEEDS, 40 a fixture, CHOSEN; the plays INFERRED by arithmetic). */
function natural(): readonly Played[] {
  naturalCache ??= ARMS.flatMap((arm) => arm.fixtures.flatMap(([fixture, build]) => Array.from({ length: SEEDS }, (_, i) => played(arm, fixture, build, `step-up-${i}`))));
  return naturalCache;
}
let relabeledCache: readonly Played[] | undefined;
/** The relabeled arms' plays, once (3,240 plays: SEEDS, 40 a fixture, CHOSEN; the plays INFERRED by arithmetic; the fixture's name is in the seed, so the turns fall on different plays fixture by fixture). */
function relabeled(): readonly Played[] {
  relabeledCache ??= RELABELED.flatMap((arm) =>
    arm.fixtures.flatMap(([fixture, build]) => Array.from({ length: SEEDS }, (_, i) => played(arm, fixture, build, `step-up-turned-${fixture}-${i}`, i))),
  );
  return relabeledCache;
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
/** The cut corpus's plays, once (1,200 plays: CUT_SEEDS, 200 a fixture, CHOSEN; INFERRED arithmetic). */
function cutCorpus(): readonly Played[] {
  cutCache ??= CUT_ARMS.flatMap((arm) => arm.fixtures.flatMap(([fixture, build]) => Array.from({ length: CUT_SEEDS }, (_, i) => played(arm, fixture, build, `step-up-${i}`))));
  return cutCache;
}
/**
 * A step-up size no card gives (6.0 s, CHOSEN, a test value; `stepUpDelaySeconds` spied), so that every DELAY
 * is cut to end at clock.maxTick (the side review of 2.6, size-3). It was chosen so that a second step-up
 * would meet men the first had carried to the clock, and it meets none (MEASURED, 2026-12-03): 0 on these
 * plays (step7/fix410/build/logs/eng-b/measure/e5-stepup-2.log), and 0 on J5's fixtures on H0's tree, the
 * fallback, and on five more of this file's arms, at 6.0 s and 200 seeds a fixture
 * (step7/fix410/build/logs/eng-b/mutant/e5-scan-size.log). In the eight plays with two step-ups read in
 * step7/fix410/build/logs/eng-b/mutant/e5-scan-size2.log, every man the first step-up carried to the clock
 * won a rep before the second, and that rep's sooner arrival replaced the clock's (`soonerThreat`). The cut
 * test meets its man already at the clock on a relabeled play at the card's size.
 */
const TEST_SIZE = 6.0;
let sizedCache: readonly Played[] | undefined;
/** The cut corpus's arms and fixtures played at `TEST_SIZE`, once (1,200 plays: CUT_SEEDS, 200 a fixture, CHOSEN; INFERRED arithmetic). */
function sizedCorpus(): readonly Played[] {
  if (sizedCache === undefined) {
    H.size = TEST_SIZE;
    try {
      sizedCache = CUT_ARMS.flatMap((arm) => arm.fixtures.flatMap(([fixture, build]) => Array.from({ length: CUT_SEEDS }, (_, i) => played(arm, fixture, build, `step-up-${i}`))));
    } finally {
      H.size = undefined;
    }
  }
  return sizedCache;
}
const baseCache = new Map<string, readonly MatchEventEnvelope[]>();
/** The same play on the arm's tree without the sizing (as built, never relabeled). */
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
 * walk's publications and nothing else: a DELAY by the card's size (or the test's, `p.size`), cut to end at
 * clock.maxTick (published DELAYED unless the cut leaves him where he was), a NEXT_TICK to the tick after
 * (published TRAVELLING unless he is already due by then), each keeping the threat's own rollRef. Returns the
 * men walked.
 */
function walksOf(p: Played): Walked[] {
  const size = p.size ?? SIZE_BY_DROP.get(p.drop);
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
    for (const p of [...natural(), ...relabeled()]) {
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
    // MEASURED (2026-12-03, step7/fix410/build/logs/eng-b/measure/e5-stepup-2.log): 8,120 plays, 1,498 STEP_UPs, 302
    // men read, 222 moved (204 DELAY, 30 NEXT_TICK, 68 NONE).
    expect(counts.climbs).toBeGreaterThan(700);
    expect(counts.moved).toBeGreaterThan(110);
    expect(counts.delayed).toBeGreaterThan(100);
    expect(counts.nextTick).toBeGreaterThan(15);
    expect(counts.none).toBeGreaterThan(30);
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
    // MEASURED (2026-12-03, step7/fix410/build/logs/eng-b/measure/e5-stepup-2.log): 54 at 0.7 s, 15 at 1.0 s; 14 of
    // today's.
    expect(bySize.get("5:0.7") ?? 0).toBeGreaterThan(25);
    expect(bySize.get("7:1") ?? 0).toBeGreaterThan(7);
    expect(today).toBeGreaterThan(7);
  });

  it("the cut at the clock: a walk that would carry an arrival past clock.maxTick ends it there, at the card's size and at a test's 6.0 s, a man it meets already at the clock is left where he is and not published, and no step-up retires a man under the leaf (no RESET in any step-up's run); today's walk carries men past it and retires them", () => {
    let cut = 0;
    let cutAtTestSize = 0;
    let atClock = 0;
    let resetsUnderLeaf = 0;
    for (const p of [...natural(), ...relabeled(), ...cutCorpus(), ...sizedCorpus()]) {
      for (const w of walksOf(p)) {
        if (!w.cut) continue;
        if (p.size === undefined) cut += 1;
        else cutAtTestSize += 1;
        // walksOf has held that a man already at the clock is not published (no DELAYED that moves nothing).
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
    // MEASURED (2026-12-03, step7/fix410/build/logs/eng-b/measure/e5-stepup-2.log): 10 cut at the card's size,
    // 9 in the cut corpus and 1 on a relabeled play of the looks with the sizing and the sidestep on H0's tree,
    // already at the clock (an EDGE man, FREE as turned, whom his won rep on the tick before had timed at the
    // clock; the walk's DELAY left him there; that man and play are also in
    // step7/fix410/build/logs/eng-b/mutant/e5-scan-atclock.log, its line 6 the play relabeled de1 and its line 15 his
    // TRAVELLING record); 79 cut at the test's 6.0 s, none already at the clock (see `TEST_SIZE`); 11 retired by
    // today's walk.
    expect(cut).toBeGreaterThan(5);
    expect(cutAtTestSize).toBeGreaterThan(40);
    expect(atClock).toBeGreaterThan(0);
    expect(retiredToday).toBeGreaterThan(5);
  });

  it("no walk on the creation tick: a man whose threat the step-up's own tick created is neither read by the walk nor published by it; today's walk delays such an EDGE man", () => {
    let created = 0;
    for (const p of [...natural(), ...relabeled()]) {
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
    // MEASURED (2026-12-03, step7/fix410/build/logs/eng-b/measure/e5-stepup-2.log): 73 created on a step-up's tick, 2
    // delayed by today's walk.
    expect(created).toBeGreaterThan(35);
    expect(delayedToday).toBeGreaterThan(0);
  });

  it("an ARC man the step-up's own tick created is not walked, but under the looks he still comes round behind: his :return look on the step-up's tick, after the decision, from BEHIND, unregistered when it is drawn; or none, when he had his BEAT look on that tick already (AM-4 rule.looks.return)", () => {
    let returns = 0;
    let lookedAlready = 0;
    for (const p of [...natural(), ...relabeled()]) {
      if (!p.arm.looks) continue;
      for (const climb of climbsOf(p.events)) {
        for (const man of climb.created) {
          if (man.approach !== "ARC") continue;
          const at = `${p.where} STEP_UP t${climb.tick.toFixed(1)}: ${man.rusher}`;
          const label = `/sight/t${climb.tick.toFixed(1)}/${man.rusher}:return`;
          const look = p.records.find((r) => r.kind === "pocketSense" && r.payload.roll.rngLabel.endsWith(label));
          if (look?.kind === "pocketSense") {
            expect(look.at.tick, at).toBe(climb.tick);
            expect(look.at.seq, at).toBeGreaterThan(climb.seq);
            expect(look.payload.roll.modifiers, at).toContainEqual({ source: "from BEHIND (look)", value: LOOKS_FILED.fromTerm.BEHIND });
            // Unregistered when the look is drawn: the book did not see him then.
            expect(p.atReturn.find((x) => x.label.endsWith(label))?.sees, at).toBe(false);
            returns += 1;
          } else {
            // No :return: he had a look on this tick already, the BEAT look the line battle that created him drew,
            // before the step-up (a man registered before his creation draws none, and then gets his :return).
            const beat = p.records.find((r) => r.kind === "pocketSense" && r.payload.roll.rngLabel.endsWith(`/sight/t${climb.tick.toFixed(1)}/${man.rusher}:sense`));
            expect(beat, at).toBeDefined();
            expect(beat!.at.seq, at).toBeLessThan(climb.seq);
            lookedAlready += 1;
          }
        }
      }
    }
    // MEASURED (2026-12-03, step7/fix410/build/logs/eng-b/measure/e5-stepup-2.log): 34 had their BEAT look on the
    // step-up's tick already, on every looks arm (4 on the looks with the sizing, 6 on the hard looks on H0's
    // tree, 8 on each of the three arms with the sidestep or on the shape-S test tree, as built and turned), and
    // none drew a :return look, so the first branch is met on no play here and `returns` is not floored. A
    // :return look needs a man the book had registered before his threat was created (registered on an earlier
    // threat, reset, and winning again on the step-up's tick: a registered man draws no BEAT look), and these
    // seeds meet none (MEASURED, 2026-12-03, step7/fix410/build/logs/eng-b/mutant/e5-scan-return2.log: no man
    // won a rep again after a RESET on a step-up's tick in 12,300 plays of the looks with the sizing on both
    // trees and with the sidestep, 300 seeds a fixture, every other one relabeled; 13 to 18 an arm did on other
    // ticks).
    expect(lookedAlready, `${returns} :return looks`).toBeGreaterThan(15);
  });

  it("every pair of approach and alignment met at a step-up is walked or not as the plan's table says, the rare pairs reached by turning the approach card's answers (INTERIOR ARC only so: no row of the approach card gives an INTERIOR man ARC); a registered man who shuts the lane is never met", () => {
    const cells = new Map<string, number>();
    /** The same cells on the looks with the sizing and the sidestep on H0's tree alone (`SS_ARM`), as built and turned. */
    const onSidestepFront = new Map<string, number>();
    for (const p of [...natural(), ...relabeled()]) {
      for (const w of walksOf(p)) {
        const key = `${w.man.alignment} ${w.man.approach ?? "-"} ${w.registered ? "registered" : "unregistered"}${w.man.behind ? " dodged" : ""} ${w.kind}`;
        cells.set(key, (cells.get(key) ?? 0) + 1);
        if (p.arm === SS_ARM) onSidestepFront.set(key, (onSidestepFront.get(key) ?? 0) + 1);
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
    // MEASURED (2026-12-03, step7/fix410/build/logs/eng-b/measure/e5-stepup-2.log): every one met, the rarest
    // (EDGE FREE either way, EDGE PUSH and EDGE THROUGH unregistered, INTERIOR PUSH unregistered) 2 to 4 times; a
    // dodged THROUGH man he has not registered again, left where he is (the build's reading, readings item 19),
    // 3 times, 2 as built and 1 turned, all on the hard looks with the sidestep on the shape-S test tree.
    for (const cell of MET) expect(cells.get(cell) ?? 0, cell).toBeGreaterThan(0);
    // A registered INTERIOR man who is not ARC shuts the lane under both rules (FRONT by his from-class,
    // INTERIOR by his alignment), so no step-up meets him.
    for (const cell of cells.keys()) expect(/^INTERIOR (THROUGH|FREE|PUSH) registered (DELAY|NEXT_TICK|NONE)$/.test(cell), cell).toBe(false);
    // On H0's tree with the sidestep (the FRONT lane) a man he dodged comes from BEHIND and shuts no lane, so a
    // step-up can meet him registered or not; the walk leaves a THROUGH man he dodged where he is, and an INTERIOR
    // man who is neither ARC nor THROUGH too. The six dodged cells that lane opens, one by one, on the looks with
    // the sizing and the sidestep on H0's tree (MEASURED, 2026-12-03,
    // step7/fix410/build/logs/eng-b/measure/e5-stepup-2.log):
    // - INTERIOR THROUGH registered dodged NONE: 8 (7 as built, 1 turned), floored below;
    // - INTERIOR FREE registered dodged NONE: 3 (all turned), floored below;
    // - EDGE THROUGH registered dodged NONE: not met on this arm (met once, turned, on the hard looks with the
    //   sidestep on the shape-S test tree);
    // - INTERIOR PUSH registered dodged NONE: not met on this arm;
    // - EDGE THROUGH unregistered dodged NONE: not met on this arm;
    // - INTERIOR THROUGH unregistered dodged NONE: not met on this arm (met 3 times on the hard looks with the
    //   sidestep on the shape-S test tree, in MET above).
    for (const cell of ["INTERIOR THROUGH registered dodged NONE", "INTERIOR FREE registered dodged NONE"]) {
      expect(onSidestepFront.get(cell) ?? 0, `${SS_ARM.name}: ${cell}`).toBeGreaterThan(0);
    }
  });

  it("STEP_UP only with the climb lane open: under FRONT no registered FRONT threat among the men it reads (a man he dodged comes from BEHIND and shuts none), under INTERIOR no registered INTERIOR threat", () => {
    let read = 0;
    for (const p of [...natural(), ...relabeled()]) {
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
    // MEASURED (2026-12-03, step7/fix410/build/logs/eng-b/measure/e5-stepup-2.log): 167.
    expect(read).toBeGreaterThan(80);
  });

  it("an ARC man climbed under comes back from BEHIND: every later QB_HIT by a man the walk DELAYED as ARC states from BEHIND", () => {
    let hits = 0;
    for (const p of [...natural(), ...relabeled()]) {
      const walked = walksOf(p).filter((w) => w.kind === "DELAY" && w.man.approach === "ARC");
      for (const hit of QB_HITS(p.events)) {
        const w = walked.find((x) => x.man.rusher === hit.rusher && x.climb.index < hit.index);
        if (w === undefined) continue;
        expect(hit.from, p.where).toBe("BEHIND");
        hits += 1;
      }
    }
    // MEASURED (2026-12-03, step7/fix410/build/logs/eng-b/measure/e5-stepup-2.log): 18.
    expect(hits).toBeGreaterThan(8);
  });

  it("the walk resets the pressure of every man it DELAYs, and of no other, on every arm the file plays", () => {
    // The play's timeline holds each pressure update (advancePressure: the man's counter before and after) and
    // each walk call, in the order the pass play made them. A model of every man's counter follows it: each
    // update must start from the model's value; when a step-up's walk calls are in, a man the walk DELAYED has
    // his counter set to 0 (stepUp.resetsEdgePressure), and a man it brought to the next tick or left alone
    // keeps his. A walked man counts once his next update has checked the model, and only if his counter was
    // above 0 at the walk (else a reset and no reset read the same).
    const counts = { DELAY: 0, NEXT_TICK: 0, NONE: 0, interiorArcDelay: 0, delayNotMoved: 0 };
    for (const p of [...natural(), ...relabeled(), ...cutCorpus(), ...sizedCorpus()]) {
      const resets = p.arm.tunables.pocketMovement.stepUp.resetsEdgePressure;
      const walked = walksOf(p);
      const groups = climbsOf(p.events)
        .map((c) => walked.filter((w) => w.climb.index === c.index))
        .filter((g) => g.length > 0);
      let g = 0;
      let k = 0;
      const running = new Map<string, number>();
      const pending = new Map<string, { readonly kind: Kind; readonly before: number; readonly interiorArc: boolean; readonly moved: boolean }>();
      for (const e of p.timeline) {
        if (e.kind === "walk") {
          const group = groups[g];
          if (group === undefined) throw new Error(`${p.where}: a walk call no STEP_UP accounts for`);
          if (k === 0) {
            for (const w of group) {
              const before = running.get(w.man.rusher) ?? 0;
              if (w.kind === "DELAY" && resets) running.set(w.man.rusher, 0);
              pending.set(w.man.rusher, { kind: w.kind, before, interiorArc: w.man.alignment === "INTERIOR" && w.man.approach === "ARC", moved: w.published !== undefined });
            }
          }
          k += 1;
          if (k === group.length) {
            g += 1;
            k = 0;
          }
          continue;
        }
        expect(e.current, `${p.where}: ${e.rusher}'s pressure`).toBe(running.get(e.rusher) ?? 0);
        running.set(e.rusher, e.result);
        const q = pending.get(e.rusher);
        if (q === undefined) continue;
        pending.delete(e.rusher);
        if (!(q.before > 0)) continue;
        counts[q.kind] += 1;
        if (q.kind === "DELAY" && q.interiorArc) counts.interiorArcDelay += 1;
        if (q.kind === "DELAY" && !q.moved) counts.delayNotMoved += 1;
      }
      expect(g, `${p.where}: every step-up's walk calls on the timeline`).toBe(groups.length);
    }
    // MEASURED (2026-12-03, step7/fix410/build/logs/eng-b/measure/e5-stepup-2.log): with his counter above 0 at the
    // walk, 276 DELAYed (146 as built, 51 turned, 13 of those INTERIOR ARC, and 79 at the test's 6.0 s), 18 brought
    // to the next tick and 33 left alone. 1 DELAY moved nothing and still reset him: the man already at the clock
    // in the cut test, on a relabeled play at the card's size. The 6.0 s corpus has none, as it meets no man
    // already at the clock (see `TEST_SIZE`).
    expect(counts.DELAY).toBeGreaterThan(130);
    expect(counts.NEXT_TICK).toBeGreaterThan(8);
    expect(counts.NONE).toBeGreaterThan(15);
    expect(counts.interiorArcDelay).toBeGreaterThan(6);
    expect(counts.delayNotMoved).toBeGreaterThan(0);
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
    // MEASURED (2026-12-03, step7/fix410/build/logs/eng-b/measure/e5-stepup-2.log): 555 the same, 3 parted.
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
    // MEASURED (2026-12-03, step7/fix410/build/logs/eng-b/measure/e5-stepup-2.log): 174 under the leaf, 181 in the
    // base, none the base lacks; 9 walked to the clock. The base's own are why the clause cannot be read as no
    // such sack at all on H0's tree (the stage note, part-2.6.md).
    expect(notInBase).toBe(0);
    expect(sacksLeaf).toBeLessThanOrEqual(sacksBase);
    expect(sacksBase).toBeGreaterThan(90);
    expect(walkedToClock).toBeGreaterThan(4);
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
    // MEASURED (2026-12-03, step7/fix410/build/logs/eng-b/measure/e5-stepup-2.log): 1,392 whole, 248 to the first
    // STEP_UP, 20 of them parted after it.
    expect(whole).toBeGreaterThan(700);
    expect(prefix).toBeGreaterThan(120);
    expect(parted).toBeGreaterThan(10);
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
    expect(() => simulatePassPlay(state, declared, "gate", LOOKS_ARM.tunables)).toThrow(/refused until petition P21 is lifted/);
    const r = recorder7();
    expect(() => simulatePassPlayWith(state, declared, "gate", LOOKS_ARM.tunables, { petitions: { ...GRANTED_S7, P13: false }, step7Recorder: r })).toThrow(
      "the registration LOOKS (pocket.sight.registration) is refused until petition P13 is lifted",
    );
    expect(r.records).toEqual([]);
  });

  it("the same stream and the same records twice (rule 4)", () => {
    for (const arm of [...ARMS, ...RELABELED]) {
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
