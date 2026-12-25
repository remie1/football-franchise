/**
 * ADR-089 step 4: `pocket-1.s4` AND TODAY'S LINE PLUS CONTACT (KIND T), AND THEIR GATES
 * (`src/pocket/rules.ts`; plan §1.1, §1.2, §9 commit 4).
 *
 *  1. The design's two blocks are plan §1.1's values (b 5, the three tilts on at +20, +10, +10, the
 *     shed delays 0.5 s and 1.0 s, the second arrival at 15, the contest after the throw; rho0 0.3,
 *     rhoD 400, the continuous reading), frozen; the overlay is `pocket-1.s3`'s plus the two blocks;
 *     `STEP4_BLOCKS` follow step 3's; the closed sets are the engine's.
 *  2. `pocket-1.s4` is built as `pocket-1.s3` is plus the two blocks: stamped at the recorded
 *     literal `POCKET_1_S4_DIGEST`, every leaf but the two blocks' equal to `pocket-1.s3`'s; its save
 *     name is `pocket-1.s4@<digest>` and loads back. `DEFAULT_TUNABLES` and the s1 to s3 bundles
 *     carry neither key (an `in` check), and their digests are unchanged.
 *  3. The names: no name before `pocket-1.s4` carries a step-4 block, legacy carries none; under
 *     `pocket-1.s4` any subset of the step-4 blocks on either clock is a bundle at its own digest.
 *  4. Kind T: the card and the contact block and nothing else, stamped `pocket-1.s4` at its own
 *     digest; every other tree with no block clock is refused with its reason.
 *  5. The dials: each refusal the engine makes, made here first with the engine's words, and the
 *     engine (played through its barrel) refuses the same hand-stamped tree with the same words.
 *  6. The gates: calibration's P6, P7 and P8 are the engine's (read from its source), all true since
 *     the lift; `checkStamp` passes every step-4 tree, and a calibration game under `pocket-1.s4` or
 *     kind T plays and writes the step-4 records; a test's own petitions, withheld, shut the joint
 *     gate (`step4Refusal`, `checkStamp`). The command line offers `pocket-1.s4` and never T.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { applyTunablePatch, createMatchState, DEFAULT_TUNABLES, simulateGame, type Tunables } from "@ff/engine";
import { describe, expect, it } from "vitest";
import { frozenCallerPair } from "../src/caller/frozen.js";
import { FROZEN_FOURTH_DOWN, FROZEN_TENDENCIES } from "../src/caller/frozenTendencies.js";
import { buildFixture } from "../src/harness/schedule.js";
import { goldenFixtures } from "../src/pocket/corpus.js";
import {
  checkStamp,
  CONTACT_ORDERS,
  ENGINE_RULES,
  EngineRulesError,
  isTodaysLinePlusContact,
  MOTION_READINGS,
  overlayDigestOf,
  P6_IN_CONTRACTS,
  P7_IN_CONTRACTS,
  P8_IN_CONTRACTS,
  POCKET_1_S2_FORCING,
  POCKET_1_S2_LEAVES,
  POCKET_1_S3_CLIMB_LANE,
  POCKET_1_S3_FREE_RUN,
  POCKET_1_S3_LATE_BLOCK,
  POCKET_1_S4_CONTACT,
  POCKET_1_S4_MOTION,
  POCKET_1_S4_RULES,
  POCKET_BLOCKS,
  rulesTunables,
  STEP4_BLOCKS,
  withOverlay,
  type PocketContact,
  type PocketMotion,
  type PocketOverlay,
} from "../src/pocket/rules.js";
import { S1_L_OVERLAY, S3_L_OVERLAY, S4_L_OVERLAY } from "./blockClockTrees.js";
/** Recorded at this build: kind T on `DEFAULT_TUNABLES` with the design's contact block (untouched tilts). */
const RECORDED_T_DESIGN_CONTACT_DIGEST = "fnv1a:511437ed";

const card = S1_L_OVERLAY.approach!;
/** DEFAULT_TUNABLES with Half and Follows, the base `pocket-1.s2` to `pocket-1.s4` are stamped on. */
const horizons = (): Tunables => POCKET_1_S2_LEAVES.reduce(applyTunablePatch, DEFAULT_TUNABLES);
/** The same dials stamped by hand with a right digest. */
const byHand = (unstamped: Tunables, name: string): Tunables => ({ ...unstamped, engineRules: { name, overlayDigest: overlayDigestOf(unstamped) } });
/** Kind T on `base`: the card and the contact block, under `pocket-1.s4`. */
const kindT = (contact: PocketContact = POCKET_1_S4_CONTACT, base: Tunables = DEFAULT_TUNABLES): Tunables =>
  withOverlay(base, POCKET_1_S4_RULES, { approach: card, pocket: { contact } });
/** The untilted contact block (D3's and D8's): every tilt off. */
const UNTILTED: PocketContact = {
  ...POCKET_1_S4_CONTACT,
  tilts: {
    pushBlocked: { ...POCKET_1_S4_CONTACT.tilts.pushBlocked, on: false },
    freeRun: { ...POCKET_1_S4_CONTACT.tilts.freeRun, on: false },
    behindNever: { ...POCKET_1_S4_CONTACT.tilts.behindNever, on: false },
  },
};

/** Every leaf of a tree, by dotted path. */
function leaves(node: unknown, path = ""): Map<string, unknown> {
  const out = new Map<string, unknown>();
  if (typeof node !== "object" || node === null) {
    out.set(path, node);
    return out;
  }
  for (const [k, v] of Object.entries(node)) for (const [p, x] of leaves(v, path === "" ? k : `${path}.${k}`)) out.set(p, x);
  return out;
}

/** Every object of a tree, by path. */
function nodes(value: unknown, path = "$"): [string, unknown][] {
  if (typeof value !== "object" || value === null) return [];
  return [[path, value], ...Object.entries(value).flatMap(([k, v]) => nodes(v, `${path}.${k}`))];
}

/** Golden flat game 0 played straight through the engine's barrel, with no calibration check. */
function playThroughEngine(tunables: Tunables): unknown {
  const { index, fixtures, seeds } = goldenFixtures("flat");
  const built = buildFixture(index, fixtures[0]!);
  const pair = frozenCallerPair({
    tendencies: FROZEN_TENDENCIES,
    fourthDown: FROZEN_FOURTH_DOWN,
    homeDepthChart: built.homeDepthChart,
    awayDepthChart: built.awayDepthChart,
    callerVersion: "v7",
  });
  const coordinates = { season: built.fixture.season, week: built.fixture.week, home: built.fixture.home, away: built.fixture.away };
  return simulateGame(createMatchState(coordinates, built.snapshot, tunables), { coordinates, snapshot: built.snapshot, callers: { home: pair.home, away: pair.away } }, seeds[0]!, tunables);
}

/** The error a thunk throws (fails the test if it throws none). */
function thrown(run: () => unknown): Error {
  try {
    run();
  } catch (e) {
    return e as Error;
  }
  throw new Error("expected a throw");
}

describe("pocket-1.s4's blocks (plan §1.1)", () => {
  it("are the design's: b 5, the tilts on at +20, +10, +10, sheds 0.5 s and 1.0 s, the second arrival at 15, the contest after the throw; rho0 0.3, rhoD 400, continuous", () => {
    expect(POCKET_1_S4_RULES).toBe("pocket-1.s4");
    expect(POCKET_1_S4_CONTACT).toEqual({
      boundary: 5,
      tilts: { pushBlocked: { on: true, quarterbackBonus: 20 }, freeRun: { on: true, rusherBonus: 10 }, behindNever: { on: true, rusherBonus: 10 } },
      shedDelaySeconds: 0.5,
      pushShedDelaySeconds: 1.0,
      secondArrival: { target: 15 },
      order: "CONTEST_AFTER_THROW",
    });
    expect(POCKET_1_S4_MOTION).toEqual({ rho0: 0.3, rhoD: 400, reading: "CONTINUOUS" });
    expect(S4_L_OVERLAY).toEqual({ ...S3_L_OVERLAY, pocket: { climbLane: POCKET_1_S3_CLIMB_LANE, contact: POCKET_1_S4_CONTACT }, throwExec: { motion: POCKET_1_S4_MOTION } });
    for (const [path, node] of nodes(S4_L_OVERLAY)) expect(Object.isFrozen(node), path).toBe(true);
    // pocket-1.s3's overlay is untouched.
    expect(S3_L_OVERLAY).toEqual({ ...S1_L_OVERLAY, blitzPickup: { freeRun: POCKET_1_S3_FREE_RUN, lateBlock: POCKET_1_S3_LATE_BLOCK }, pocket: { climbLane: "FRONT" } });
    expect([...STEP4_BLOCKS]).toEqual(["pocket.contact", "throwExec.motion"]);
    // By name (step 5's block follows step 4's, step 5's plan §1.2).
    expect([...POCKET_BLOCKS].filter((block) => (STEP4_BLOCKS as readonly string[]).includes(block))).toEqual([...STEP4_BLOCKS]);
    expect([...POCKET_BLOCKS].indexOf("pocket.contact")).toBe([...POCKET_BLOCKS].indexOf("pocket.climbLane") + 1);
    expect([...CONTACT_ORDERS]).toEqual(["CONTEST_AFTER_THROW", "CONTEST_BEFORE_THROW"]);
    expect([...MOTION_READINGS]).toEqual(["CONTINUOUS", "GRID"]);
  });
});

describe("the step-4 blocks under each name (plan §1.1)", () => {
  const s4With = (blocks: Pick<PocketOverlay, "pocket" | "throwExec">, name: "pocket-1.s1" | "pocket-1.s2" | "pocket-1.s3" | "pocket-1.s4", clocks: PocketOverlay = S1_L_OVERLAY): Tunables =>
    withOverlay(horizons(), name, { ...clocks, ...blocks }, name === "pocket-1.s1" ? undefined : POCKET_1_S2_FORCING);

  it("refuses either block under pocket-1.s1, .s2 and .s3, and under legacy", () => {
    for (const name of ["pocket-1.s1", "pocket-1.s2", "pocket-1.s3"] as const) {
      for (const [blocks, list] of [
        [{ pocket: { contact: POCKET_1_S4_CONTACT } }, "pocket.contact"],
        [{ throwExec: { motion: POCKET_1_S4_MOTION } }, "throwExec.motion"],
        [{ pocket: { contact: POCKET_1_S4_CONTACT }, throwExec: { motion: POCKET_1_S4_MOTION } }, "pocket.contact, throwExec.motion"],
      ] as const) {
        const message = `withOverlay(${name}): ${name} carries no step-4 block (${list}); contact by approach and the throwing motion are pocket-1.s4's (ADR-089 step 4)`;
        expect(() => s4With(blocks, name), `${name} ${list}`).toThrow(EngineRulesError);
        expect(() => s4With(blocks, name), `${name} ${list}`).toThrow(message);
      }
    }
    const withContact = { ...DEFAULT_TUNABLES, pocket: { ...DEFAULT_TUNABLES.pocket, contact: POCKET_1_S4_CONTACT } } as Tunables;
    expect(() => checkStamp(withContact, "legacy", "w")).toThrow("w: the run names engine rules legacy, but the tunables carry pocket.contact with no rules stamp");
    const withMotion = { ...DEFAULT_TUNABLES, throwExec: { ...DEFAULT_TUNABLES.throwExec, motion: POCKET_1_S4_MOTION } } as Tunables;
    expect(() => checkStamp(withMotion, "legacy", "w")).toThrow("w: the run names engine rules legacy, but the tunables carry throwExec.motion with no rules stamp");
    // A base already carrying a step-4 block is refused, as for every block.
    expect(() => withOverlay(withContact, "pocket-1.s4", S1_L_OVERLAY)).toThrow("withOverlay(pocket-1.s4): the base already carries pocket.contact; a bundle's blocks come from its overlay");
    expect(() => withOverlay(horizons(), "pocket-1.s4", { ...S1_L_OVERLAY, throwExec: { lane: {} } } as never)).toThrow(
      "withOverlay(pocket-1.s4): the overlay names throwExec.lane, which is not a pocket-1 block (motion)",
    );
  });
});

describe("kind T, today's line plus contact (plan §1.2)", () => {
  it("is the card and the contact block alone, under pocket-1.s4 at its own digest, and nothing else", () => {
    const t = kindT();
    expect(t.engineRules).toEqual({ name: "pocket-1.s4", overlayDigest: RECORDED_T_DESIGN_CONTACT_DIGEST });
    expect(isTodaysLinePlusContact(t)).toBe(true);
    expect(t.passRush.repClock).toBeUndefined();
    expect(t.passRush.approach).toEqual(card);
    expect(t.pocket.contact).toEqual(POCKET_1_S4_CONTACT);
    expect("forcing" in t.pocket || "climbLane" in t.pocket || "motion" in t.throwExec || "freeRun" in t.blitzPickup || "lateBlock" in t.blitzPickup).toBe(false);
    // Every leaf but the card, the contact block and the stamp is DEFAULT_TUNABLES' (D3 is A0 plus contact).
    const base = leaves(DEFAULT_TUNABLES);
    const moved = [...leaves(t)].filter(([p, v]) => base.get(p) !== v).map(([p]) => p);
    expect(moved.every((p) => p.startsWith("passRush.approach.") || p.startsWith("pocket.contact.") || p.startsWith("engineRules.")), moved.join(", ")).toBe(true);
    // D3 (untilted, on A0) and D4 (untilted, on A14's hold) are each their own digest.
    const hold = [
      { tunableId: "qb.timeBudget.baseSeconds", currentValue: 2.5, proposedValue: 4.5, evidence: "test", expectedEffect: "test" },
    ].reduce(applyTunablePatch, DEFAULT_TUNABLES);
    const d3 = kindT(UNTILTED);
    const d4 = kindT(UNTILTED, hold);
    expect(new Set([t, d3, d4].map((x) => x.engineRules?.overlayDigest)).size).toBe(3);
    for (const x of [d3, d4]) expect(isTodaysLinePlusContact(x)).toBe(true);
    // No other tree is kind T.
    for (const rules of ENGINE_RULES) expect(isTodaysLinePlusContact(rulesTunables(rules)), rules).toBe(false);
  });

  it("refuses every other tree with no block clock, with its reason", () => {
    const at = (m: string): string => `withOverlay(pocket-1.s4): ${m}`;
    const cases: [string, () => unknown, string][] = [
      ["T with must act per rusher", () => withOverlay(horizons(), "pocket-1.s4", { approach: card, pocket: { contact: POCKET_1_S4_CONTACT } }, POCKET_1_S2_FORCING),
        at("today's line plus contact (kind T) plays step 1's forcing rule and carries no forcing block (pocket.forcing); must act per rusher needs a block clock")],
      ["T with a step-3 block", () => withOverlay(DEFAULT_TUNABLES, "pocket-1.s4", { approach: card, pocket: { contact: POCKET_1_S4_CONTACT, climbLane: "FRONT" } }),
        at("today's line plus contact (kind T) carries no step-3 block (pocket.climbLane): each needs a block clock")],
      ["T with the free-run clock", () => withOverlay(DEFAULT_TUNABLES, "pocket-1.s4", { approach: card, pocket: { contact: POCKET_1_S4_CONTACT }, blitzPickup: { freeRun: POCKET_1_S3_FREE_RUN } }),
        at("today's line plus contact (kind T) carries no step-3 block (blitzPickup.freeRun): each needs a block clock")],
      ["T with the motion", () => withOverlay(DEFAULT_TUNABLES, "pocket-1.s4", { approach: card, pocket: { contact: POCKET_1_S4_CONTACT }, throwExec: { motion: POCKET_1_S4_MOTION } }),
        at("the throwing motion (throwExec.motion) without a block clock (passRush.repClock); today's line plus contact (kind T) runs the contact alone")],
      ["the motion alone with no clock", () => withOverlay(DEFAULT_TUNABLES, "pocket-1.s4", { approach: card, throwExec: { motion: POCKET_1_S4_MOTION } }),
        at("the throwing motion (throwExec.motion) without a block clock (passRush.repClock); today's line plus contact (kind T) runs the contact alone")],
      ["the contact with no card and no clock", () => withOverlay(DEFAULT_TUNABLES, "pocket-1.s4", { pocket: { contact: POCKET_1_S4_CONTACT } }),
        at("the contact block (pocket.contact) without a block clock needs the approach card (passRush.approach): today's line plus contact (kind T) labels every threat by the card's margin-only PUSH row")],
      ["the card alone under pocket-1.s4", () => withOverlay(DEFAULT_TUNABLES, "pocket-1.s4", { approach: card }), at("a pocket-1 bundle needs a block clock (passRush.repClock)")],
      ["T under pocket-1.s3", () => withOverlay(DEFAULT_TUNABLES, "pocket-1.s3", { approach: card, pocket: { contact: POCKET_1_S4_CONTACT } }),
        "withOverlay(pocket-1.s3): a pocket-1 bundle needs a block clock (passRush.repClock)"],
    ];
    for (const [label, run, message] of cases) {
      expect(run, label).toThrow(EngineRulesError);
      expect(run, label).toThrow(message);
    }
    // checkStamp refuses the same hand-stamped trees with the same reasons.
    const t = kindT();
    const withForcing = byHand({ ...t, engineRules: undefined, pocket: { ...t.pocket, forcing: POCKET_1_S2_FORCING } } as unknown as Tunables, "pocket-1.s4");
    expect(() => checkStamp(withForcing, "pocket-1.s4", "runOneGame")).toThrow(
      "runOneGame: today's line plus contact (kind T) plays step 1's forcing rule and carries no forcing block (pocket.forcing); must act per rusher needs a block clock",
    );
  });
});

describe("the step-4 dials, as the engine's (plan §1.1)", () => {
  /** pocket-1.s4's whole tree by hand, less the stamp, with the two blocks given. */
  const unstampedS4 = (contact: unknown, motion: unknown): Tunables => {
    const b = withOverlay(horizons(), "pocket-1.s4", S4_L_OVERLAY, POCKET_1_S2_FORCING);
    return {
      ...b,
      engineRules: undefined,
      pocket: { ...b.pocket, contact },
      throwExec: { ...b.throwExec, motion },
    } as unknown as Tunables;
  };
  const c = (over: Readonly<Record<string, unknown>>): unknown => ({ ...POCKET_1_S4_CONTACT, ...over });
  const tilt = (name: string, value: unknown): unknown => c({ tilts: { ...POCKET_1_S4_CONTACT.tilts, [name]: value } });
  const m = (over: Readonly<Record<string, unknown>>): unknown => ({ ...POCKET_1_S4_MOTION, ...over });
  const cases: [string, unknown, unknown, string][] = [
    ["b not whole", c({ boundary: 5.5 }), POCKET_1_S4_MOTION, "pocket.contact.boundary must be a whole number (the d100 margins and the closed forms are whole numbers), got 5.5"],
    ["tilts not an object", c({ tilts: "on" }), POCKET_1_S4_MOTION, "pocket.contact.tilts must be an object { pushBlocked, freeRun, behindNever }, got on"],
    ["a tilt missing", tilt("freeRun", undefined), POCKET_1_S4_MOTION, "pocket.contact.tilts.freeRun must be an object { on, rusherBonus }, got undefined"],
    ["a tilt's on not a boolean", tilt("pushBlocked", { on: 1, quarterbackBonus: 20 }), POCKET_1_S4_MOTION, "pocket.contact.tilts.pushBlocked.on must be true or false, got 1"],
    ["a tilt's size below 0", tilt("behindNever", { on: true, rusherBonus: -10 }), POCKET_1_S4_MOTION, "pocket.contact.tilts.behindNever.rusherBonus must be a finite number, 0 or more, got -10"],
    ["a shed delay off the tenth", c({ shedDelaySeconds: 0.25 }), POCKET_1_S4_MOTION, "pocket.contact.shedDelaySeconds must be a whole number of tenths of a second (a delayed etaTick is published in tenths), got 0.25"],
    ["a push shed delay below 0", c({ pushShedDelaySeconds: -1 }), POCKET_1_S4_MOTION, "pocket.contact.pushShedDelaySeconds must be a finite number, 0 or more, got -1"],
    ["the second arrival a word", c({ secondArrival: "OFF" }), POCKET_1_S4_MOTION, 'pocket.contact.secondArrival must be "RATED" or an object { target }, got OFF'],
    ["the second arrival's target above 100", c({ secondArrival: { target: 101 } }), POCKET_1_S4_MOTION, "pocket.contact.secondArrival.target must lie from 0 to 100 (a d100 above it is a sack), got 101"],
    ["the second arrival's target not whole", c({ secondArrival: { target: 15.5 } }), POCKET_1_S4_MOTION, "pocket.contact.secondArrival.target must be a whole number (the d100 margins and the closed forms are whole numbers), got 15.5"],
    ["the order", c({ order: "CONTEST_DURING_THROW" }), POCKET_1_S4_MOTION, "the contact order (pocket.contact.order) is CONTEST_DURING_THROW, which is not one of CONTEST_AFTER_THROW, CONTEST_BEFORE_THROW"],
    ["rho0 0", POCKET_1_S4_CONTACT, m({ rho0: 0 }), "throwExec.motion.rho0 must be a finite number above 0, got 0"],
    ["rhoD below 0", POCKET_1_S4_CONTACT, m({ rhoD: -400 }), "throwExec.motion.rhoD must be a finite number above 0, got -400"],
    ["the reading", POCKET_1_S4_CONTACT, m({ reading: "TICK" }), "the motion's arrival reading (throwExec.motion.reading) is TICK, which is not one of CONTINUOUS, GRID"],
    ["rho below 0 at release 99", POCKET_1_S4_CONTACT, m({ rho0: 0.5, rhoD: 29 }), "the throwing motion (throwExec.motion) runs -0.5 s at release 99: rho must be 0 or more over the rating scale"],
    ["rho a whole tick at release 0", POCKET_1_S4_CONTACT, m({ rho0: 0.4, rhoD: 100 }), "the throwing motion (throwExec.motion) runs 1.1 s at release 0: rho must stay below one tick step (0.5 s) over the rating scale"],
  ];

  it("the engine refuses the same hand-stamped trees with the same words (played through its barrel)", () => {
    for (const [label, contact, motion, message] of cases) {
      const e = thrown(() => playThroughEngine(byHand(unstampedS4(contact, motion), "pocket-1.s4")));
      expect(e.name, label).toBe("PocketRulesError");
      expect(e.message, label).toBe(`@ff/engine: ${message}`);
    }
  }, 120_000);
});

describe("the gates: open since P6, P7 and P8 are in contracts (plan §1.1, §6)", () => {
  it("calibration's P6, P7 and P8 are the engine's, and all true", () => {
    const engineSource = readFileSync(fileURLToPath(new URL("../../engine/src/sim/pocketRules.ts", import.meta.url)), "utf8");
    for (const [name, ours] of [["P6", P6_IN_CONTRACTS], ["P7", P7_IN_CONTRACTS], ["P8", P8_IN_CONTRACTS]] as const) {
      const declared = [...engineSource.matchAll(new RegExp(`^export const ${name}_IN_CONTRACTS = (true|false);$`, "gm"))].map((x) => x[1]);
      expect(declared, `the engine declares ${name}_IN_CONTRACTS once, as a literal`).toHaveLength(1);
      expect(ours, `calibration's ${name}_IN_CONTRACTS (src/pocket/rules.ts) differs from the engine's (sim/pocketRules.ts)`).toBe(declared[0] === "true");
      expect(ours, name).toBe(true);
    }
  });
});
