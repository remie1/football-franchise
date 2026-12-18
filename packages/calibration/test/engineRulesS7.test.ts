/**
 * ADR-089 step 7, K1: `pocket-1.s7`'s BUNDLE AND BLOCKS BEHIND THEIR PETITIONS, ITS LOOK TARGET NOT YET
 * MEASURED (`src/pocket/rules.ts`; step-7 plan §1.1, §1.2's calibration bullets, §3.2 K1, §10.2
 * commit (4)).
 *
 *  1. The name: a stamped name (`STAMPED_RULES`, the `OverlayRules` union) and step 7's
 *     (`pocketStepOf` 7), not in `ENGINE_RULES`: `rulesTunables` refuses it by name
 *     (`POCKET_1_S7_REFUSAL`) on its first line, no run, export, season or save names it, and the
 *     arm table builds no arm stamped with it.
 *  2. The blocks: the closed sets and fixed values are the engine's (tied to its types at compile
 *     time, and to its words through its barrel, item 6); the alarm's tables and the parts' appeals
 *     are AM-20's, HOLD's, STEP_UP's and ESCAPE's terms and slopes today's; `sightBlockOf` and
 *     `feelBlockOf` build any part list, the feel block under any option of the owner's two answers
 *     and AM-21's tick, the recommended ones (ONE_RATING, CALL, TO_THE_TENTH) by default.
 *  3. The placeholders: the look target and J10's one-roll target are unset, so every block that
 *     reads one, the bundle's among them, is refused before it is built, by name, and no number is
 *     guessed. A test's own targets (the `Step7Targets` seam, `TEST_TARGETS` here) build those blocks
 *     in this file only; no bundle, arm or run reads them.
 *  4. The bundle: `step7Bundle` is `pocket-1.s6`'s tree with the sight and feel blocks and the blocked
 *     catcher unseen when unregistered (`POCKET_1_S7_OUTS`), at a digest of its own under each of the
 *     eight feel options; with no step-7 block it is s6's dials at `POCKET_1_S6_DIGEST`;
 *     `DEFAULT_TUNABLES` carries no sight or feel key and digests as filed, and no recorded bundle
 *     carries either block.
 *  5. The names and the blocks: no name before step 7's carries a step-7 block (`noStep7`); legacy and
 *     kind T carry none; each block runs on shape S with its push window only, the feel block with
 *     the sight block and both with the outs block, each refused in the engine's words.
 *  6. The dials: each refusal the engine makes (`checkSight`, `checkFeel` and the cross-block checks,
 *     the caught escape as contact without the contact block first), made here first with the
 *     engine's words; the engine, played through its barrel on a two-team fixture until it refuses,
 *     refuses the same hand-stamped tree with them.
 *  7. The gate, per leaf, as the engine's `step7Gate`: a registration of LOOKS or ONE_ROLL, the alarm
 *     and the contact choice wait on P13, the slide on P14, the sidestep on P15, his guess from
 *     pocketFeel and his feel for the tackle box on P22, the hemmed-in pick on P24, the grounding
 *     call on P23, and every reader of pocketFeel on the registry (P19); step 6's P21 first. Here,
 *     through the engine's barrel in its words, and in `runOneGame` before any play.
 *  8. The flags: calibration's eight (P13, P14, P15, P22, P23, P24 and the one roll's P13r and P21r),
 *     each declared once as a literal in calibration's rules.ts, all false; the gate reads them.
 *     Calibration reads only its own rules.ts. The engine pins its flags false in its own test
 *     (packages/engine/test/pocketRulesStep7.test.ts), and the barrel plays tie them by behavior: item
 *     7's, and the test that the engine and calibration give each gated tree the same first refusal at
 *     their own flags, or both play it, which reaches P23 through the grounding tree once P24 is in and
 *     P13r through J10 once P21 and P13 are in. P21r's flag and its words are held by each package's own
 *     pin alone until P13r lands without P21r (the gate checks P13r first). No calibration test reads
 *     engine source (ADR-012, plan 3.2).
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { ATTRIBUTE_REGISTRY_V1, type AttributeRegistry } from "@ff/contracts";
import { applyTunablePatch, createMatchState, DEFAULT_TUNABLES, simulateGame, type Tunables } from "@ff/engine";
import { describe, expect, it } from "vitest";
import { frozenCallerPair } from "../src/caller/frozen.js";
import { FROZEN_FOURTH_DOWN, FROZEN_TENDENCIES } from "../src/caller/frozenTendencies.js";
import { parseExportArgs } from "../src/export/cli.js";
import { stableDigest } from "../src/harness/digest.js";
import { runOneGame } from "../src/harness/runGame.js";
import { buildFixture, buildFixtures } from "../src/harness/schedule.js";
import { buildFlatLeague } from "../src/league/flat.js";
import { indexLeague } from "../src/league/snapshot.js";
import { ARM_DEFS, buildArm } from "../src/pocket/arms.js";
import {
  ALARM_APPROACHES,
  ALARM_MEN,
  ALARM_TABLE_OPTIONS,
  BOX_FEEL_READINGS,
  BOX_RATING_OF,
  BOX_RATINGS,
  checkStamp,
  DESIGN_SIGHT_OPTIONS,
  ENGINE_RULES,
  engineRulesNamed,
  engineRulesDigestOf,
  recordedStep7,
  step7RulesRefusal,
  EngineRulesError,
  everyFeelOptions,
  FEEL_CURVE,
  FEEL_KEYS,
  FEEL_PARTS,
  feelBlockOf,
  FILED_APPROACH_TABLES,
  FILED_FIGHT_APPEAL,
  FILED_HEMMED_INSIDE,
  FILED_HEMMED_OUTSIDE,
  FILED_SIDESTEP_APPEAL,
  FILED_SLIDE_APPEAL,
  FILED_TABLE_BASES,
  FORCE_TARGET_RAISE,
  GROUNDING_ANSWERS,
  GUESS_READINGS,
  GUESS_TICKS,
  HEMMED_DRILLS,
  HEMMED_LISTS,
  isEngineRules,
  isStampedRules,
  isStep7Rules,
  LOOK_CLOSENESS,
  LOOK_FROM_TERM,
  LOOK_LATE_PENALTY,
  LOOK_TRAIT_BONUS,
  NEVER_READINGS,
  ONE_ROLL_LATE_FLOOR,
  overlayDigestOf,
  P13_IN_CONTRACTS,
  P13R_IN_CONTRACTS,
  P14_IN_CONTRACTS,
  P15_IN_CONTRACTS,
  P22_IN_CONTRACTS,
  P23_IN_CONTRACTS,
  P21R_IN_CONTRACTS,
  P24_IN_CONTRACTS,
  POCKET_1_S1_OVERLAY,
  POCKET_1_S2_FORCING,
  POCKET_1_S2_LEAVES,
  POCKET_1_S4_CONTACT,
  POCKET_1_S5A_LEAVES,
  POCKET_1_S6_DIGEST,
  POCKET_1_S6_OUTS,
  POCKET_1_S6_RULES,
  POCKET_1_S7_DIGEST,
  POCKET_1_S7_FEEL,
  POCKET_1_S7_LOOK_TARGET,
  POCKET_1_S7_LOOK_TARGET_REFUSAL,
  POCKET_1_S7_ONE_ROLL_TARGET,
  POCKET_1_S7_ONE_ROLL_TARGET_REFUSAL,
  POCKET_1_S7_OUTS,
  POCKET_1_S7_REFUSAL,
  POCKET_1_S7_RULES,
  POCKET_1_S7_SIGHT,
  POCKET_BLOCKS,
  POCKET_FEEL_ID,
  pocketStepOf,
  PUSH_OR_BLOCKED_BONUS,
  READ_PENALTY_READINGS,
  readsStep7Facts,
  RECOMMENDED_FEEL_OPTIONS,
  RECOMMENDED_OUTS_OPTIONS,
  recordedStep7Targets,
  REGISTRATION_KEYS,
  REGISTRATION_KINDS,
  REGISTRATION_LEAVES,
  rulesOfSave,
  rulesTunables,
  SIDESTEP_DIALS,
  SIGHT_KEYS,
  SIGHT_PARTS,
  SIGHT_SEEN,
  SIGHT_SIGNS,
  sightBlockOf,
  SLIDE_DIALS,
  STAMPED_RULES,
  stampedRulesNamed,
  step6Bundle,
  step6Refusal,
  step7Bundle,
  step7DesignBlocks,
  step7LeafPetitionsUnder,
  step7OverlayWith,
  step7Refusal,
  STEP6_BLOCKS,
  STEP6_PETITIONS_GRANTED,
  STEP7_BLOCKS,
  STEP7_LEAF_PETITION_NAMES,
  STEP7_LEAF_PETITIONS_GRANTED,
  STEP7_ONE_ROLL_PETITION_NAMES,
  STEP7_RULES,
  STEP_UP_WALKS,
  STEP_UP_YARDS_PER_SECOND,
  TABLE_OPTION_TERMS,
  TACKLE_BOX_ANSWERS,
  TIE_BREAK_RULES,
  withOverlay,
  type AlarmOption,
  type FeelOptions,
  type OverlayRules,
  type PocketFeel,
  type PocketOuts,
  type PocketSight,
  type StampPetitions,
  type Step7Blocks,
  type Step7LeafPetition,
  type Step7Targets,
} from "../src/pocket/rules.js";
import { step7PetitionsUnder, STEP7_SECOND_HALF_ANSWERS } from "../src/pocket/step7.js";
import { seasonRules } from "../src/season/stamp.js";

const S7 = POCKET_1_S7_RULES;
const card = POCKET_1_S1_OVERLAY.approach!;
/**
 * A test's own targets (the `Step7Targets` seam), not a measurement: they build the blocks that
 * read a target in this file only, and no bundle, arm or run reads them (the look target and J10's
 * one-roll target are measured after the lift, step-7 plan §9's `--look-target`).
 */
const TEST_TARGETS: Step7Targets = Object.freeze({ look: 50, oneRoll: 45 });
/** `pocket-1.s7`'s blocks on the test's targets. */
const DESIGN: Step7Blocks = step7DesignBlocks(TEST_TARGETS);
/** Every petition `checkStamp` reads, granted (P21 among them): a test's own set. */
const GRANTED: StampPetitions = Object.freeze({ ...STEP6_PETITIONS_GRANTED, ...STEP7_LEAF_PETITIONS_GRANTED });

/** DEFAULT_TUNABLES with Half and Follows, the base `pocket-1.s2` to `pocket-1.s7` are stamped on. */
const horizons = (): Tunables => POCKET_1_S2_LEAVES.reduce(applyTunablePatch, DEFAULT_TUNABLES);
/** F5's base: Half and Follows and the 5a fit's three deltas. */
const s7Base = (): Tunables => [...POCKET_1_S2_LEAVES, ...POCKET_1_S5A_LEAVES!].reduce(applyTunablePatch, DEFAULT_TUNABLES);
/** The same dials stamped by hand with a right digest. */
const byHand = (unstamped: Tunables, name: string): Tunables => ({ ...unstamped, engineRules: { name, overlayDigest: overlayDigestOf(unstamped) } });
/** A tree without its stamp. */
const unstampedOf = (t: Tunables): Tunables => {
  const { engineRules: _stamp, ...dials } = t;
  return dials as Tunables;
};
/** A tree's dials without its stamp and without the step-7 blocks, its outs block as given. */
const asStep6 = (t: Tunables, outs: PocketOuts = POCKET_1_S6_OUTS): unknown => {
  const { engineRules: _stamp, ...dials } = t;
  const { sight: _sight, feel: _feel, ...pocket } = dials.pocket;
  return { ...dials, pocket: { ...pocket, outs } };
};
/** A step-7 tree on F5's tree: step 6's overlay with these blocks, the outs block step 6's (SEEN) unless given. */
const tree = (sight: PocketSight | undefined, feel?: PocketFeel, outs: PocketOuts = POCKET_1_S6_OUTS): Tunables =>
  step7Bundle({ outs, ...(sight === undefined ? {} : { sight }), ...(feel === undefined ? {} : { feel }) });
/** The registration of FIRST_LOOK, J2's (it reads no target). */
const FIRST_LOOK = Object.freeze({ ...DESIGN_SIGHT_OPTIONS, registration: "FIRST_LOOK" as const });

/** The engine's words for a refusal calibration makes "before any game" (its `step7Gate` and `step6Gate`). */
const engineWordsOf = (ours: string): string => ours.replace(" is refused before any game until ", " is refused until ");

/** The two-team fixture every play through the engine's barrel uses (a fixture, never a league corpus). */
const pairIndex = indexLeague(buildFlatLeague({ teams: 2 }));
const pairFixture = (() => {
  const [home, away] = pairIndex.teamIds();
  return buildFixtures(pairIndex, { kind: "SYNTHETIC_PAIR", home: home!, away: away!, games: 1, season: 2024 })[0]!;
})();

/** One game on the two-team fixture straight through the engine's barrel, with no calibration check. */
function playThroughEngine(tunables: Tunables): unknown {
  const built = buildFixture(pairIndex, pairFixture);
  const pair = frozenCallerPair({ tendencies: FROZEN_TENDENCIES, fourthDown: FROZEN_FOURTH_DOWN, homeDepthChart: built.homeDepthChart, awayDepthChart: built.awayDepthChart, callerVersion: "v7" });
  const coordinates = { season: built.fixture.season, week: built.fixture.week, home: built.fixture.home, away: built.fixture.away };
  return simulateGame(createMatchState(coordinates, built.snapshot, tunables), { coordinates, snapshot: built.snapshot, callers: { home: pair.home, away: pair.away } }, "adr-089:s7-refusals", tunables);
}

/** The same fixture through `runOneGame`, which checks the stamp before any play. */
function playThroughRunOneGame(tunables: Tunables): unknown {
  return runOneGame({ built: buildFixture(pairIndex, pairFixture), seed: "adr-089:s7-refusals", tendencies: FROZEN_TENDENCIES, fourthDown: FROZEN_FOURTH_DOWN, tunables });
}

/**
 * The refusal a play meets: the engine's PocketRulesError (read by its `name`, never imported) or
 * calibration's EngineRulesError, by name and message; `undefined` when the game plays through. Any
 * other error is thrown on, so a game that fails for another reason fails the test.
 */
function refusalOf(run: () => unknown): { readonly name: string; readonly message: string } | undefined {
  try {
    run();
    return undefined;
  } catch (e) {
    const err = e as Error;
    if (err.name === "PocketRulesError" || err.name === "EngineRulesError") return { name: err.name, message: err.message };
    throw e;
  }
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

/** Every object of a tree, by path. */
function nodes(value: unknown, path = "$"): [string, unknown][] {
  if (typeof value !== "object" || value === null) return [];
  return [[path, value], ...Object.entries(value).flatMap(([k, v]) => nodes(v, `${path}.${k}`))];
}

describe("step 7's name (plan §1.1, §3.2 K1): stamped since K1, in ENGINE_RULES since the bundle-record commit recorded it", () => {
  it("is a stamped name and step 7's; a run, an export or a save may name it", () => {
    expect(S7).toBe("pocket-1.s7");
    expect([...STEP7_RULES]).toEqual(["pocket-1.s7"]);
    expect([isStampedRules(S7), isStep7Rules(S7), isEngineRules(S7)]).toEqual([true, true, true]);
    expect([...ENGINE_RULES]).toEqual(["legacy", "pocket-1.s1", "pocket-1.s2", "pocket-1.s3", "pocket-1.s4", "pocket-1.s5a", "pocket-1.s6", "pocket-1.s7"]);
    expect([...STAMPED_RULES]).toEqual([...ENGINE_RULES, "pocket-1.s5b"]);
    for (const name of STAMPED_RULES) expect(isStep7Rules(name), name).toBe(name === S7);
    expect(pocketStepOf(S7)).toBe(7);
    expect(readsStep7Facts(S7)).toBe(true);
    for (const name of ENGINE_RULES) expect(readsStep7Facts(name), name).toBe(name === S7);
    // The union a bundle is stamped with takes it (a compile-time check, made at run time too).
    const overlayName: OverlayRules = S7;
    expect(isStampedRules(overlayName)).toBe(true);
    expect(stampedRulesNamed(S7, "w")).toBe(S7);
    expect(() => stampedRulesNamed("pocket-1.s9", "w")).toThrow(
      'w: engine rules "pocket-1.s9" are not in this build, which has legacy, pocket-1.s1, pocket-1.s2, pocket-1.s3, pocket-1.s4, pocket-1.s5a, pocket-1.s6, pocket-1.s7 (ADR-089 §9), and stamps pocket-1.s5b for the step-5 harness',
    );
  });

  it("rulesTunables builds it at the recorded digest; a records seam without the digest keeps the name's refusal; a run, an export, a season and a save name it; the arm table builds no arm stamped with it", () => {
    expect(POCKET_1_S7_DIGEST).toBe("fnv1a:d2ad1a66");
    const t = rulesTunables(S7);
    expect(t.engineRules).toEqual({ name: S7, overlayDigest: POCKET_1_S7_DIGEST });
    expect(rulesTunables(S7)).toBe(t);
    expect(engineRulesDigestOf(S7)).toBe(POCKET_1_S7_DIGEST);
    expect(recordedStep7()).toEqual({ digest: POCKET_1_S7_DIGEST });
    expect(step7RulesRefusal(S7)).toBeUndefined();
    // The refusal keeps its test through the records seam (as step 6's does).
    expect(step7RulesRefusal(S7, {})).toBe(POCKET_1_S7_REFUSAL);
    expect(step7RulesRefusal(POCKET_1_S6_RULES, {})).toBeUndefined();
    expect(step7Bundle().engineRules?.overlayDigest).toBe(POCKET_1_S7_DIGEST);
    expect(engineRulesNamed(S7, "season --engine-rules")).toBe(S7);
    expect(seasonRules(undefined, S7)).toBe(S7);
    expect(parseExportArgs(["--seed", "a", "--engine-rules", S7])).toMatchObject({ engineRules: S7 });
    expect(rulesOfSave({ engineRules: `${S7}@${POCKET_1_S7_DIGEST}` })).toBe(S7);
    const a1 = ARM_DEFS.find((d) => d.id === "A1")!;
    expect(() => buildArm({ ...a1, rules: S7 })).toThrow(EngineRulesError);
    expect(() => buildArm({ ...a1, rules: S7 })).toThrow(/^arm A1: no arm of this table is stamped pocket-1\.s7; step 7's arms are built by the step-7 harness$/);
  });
});

describe("the blocks (plan §1.2): the engine's keys, closed sets and fixed values, every part behind a leaf", () => {
  it("restates the engine's keys and closed sets in its order, the recommended or filed option first", () => {
    expect([...SIGHT_KEYS]).toEqual(["registration", "alarm", "sidestep", "slide", "tieBreak", "stepUpSizing", "contactChoice", "signs"]);
    expect([...FEEL_KEYS]).toEqual(["guess", "guessTick", "missSize", "boxFeel", "boxRating", "boxChance", "hemmed", "grounding"]);
    expect([...REGISTRATION_KINDS]).toEqual(["LOOKS", "FIRST_LOOK", "ONE_ROLL"]);
    expect([...REGISTRATION_KEYS]).toEqual(["kind", "target", "fromTerm", "traitBonus", "closeness", "latePenalty", "never", "readPenalty", "seen", "lateFloor"]);
    expect(REGISTRATION_LEAVES).toEqual({
      LOOKS: ["target", "fromTerm", "traitBonus", "closeness", "latePenalty", "never", "readPenalty", "seen"],
      FIRST_LOOK: [],
      ONE_ROLL: ["target", "lateFloor"],
    });
    expect([...NEVER_READINGS]).toEqual(["NO_CHOICE", "LITERAL"]);
    expect([...READ_PENALTY_READINGS]).toEqual(["PHYSICAL", "REGISTERED_ONLY"]);
    expect([...SIGHT_SEEN]).toEqual(["FROM_SIGHT"]);
    expect([...ALARM_MEN]).toEqual(["WON_REP"]);
    expect([...TIE_BREAK_RULES]).toEqual(["SLIDE_SIDE_THEN_FIRST_READ"]);
    expect([...STEP_UP_WALKS]).toEqual(["ARC_OR_EDGE_NOT_THROUGH"]);
    expect([...ALARM_APPROACHES]).toEqual(["PUSH", "ARC", "THROUGH", "FREE"]);
    expect(ALARM_TABLE_OPTIONS).toEqual({
      PUSH: ["HOLD", "SLIDE_POCKET", "ESCAPE"],
      ARC: ["STEP_UP", "HOLD", "ESCAPE", "SIDESTEP"],
      THROUGH: ["SLIDE_POCKET", "ESCAPE", "SIDESTEP", "HOLD"],
      FREE: ["SIDESTEP", "ESCAPE", "HOLD"],
    });
    expect([...GUESS_READINGS]).toEqual(["TRUTH", "POCKET_FEEL"]);
    expect([...GUESS_TICKS]).toEqual(["TO_THE_TENTH", "AT_MOST_HALF"]);
    expect([...BOX_FEEL_READINGS]).toEqual(["TRUTH", "FEEL"]);
    expect([...BOX_RATINGS]).toEqual(["POCKET_FEEL", "AWARENESS"]);
    expect([...HEMMED_DRILLS]).toEqual(["POCKET_BUMP"]);
    expect([...GROUNDING_ANSWERS]).toEqual(["CALL", "COUNT"]);
    expect(HEMMED_LISTS).toEqual({ outside: ["THROWAWAY", "LANE", "DRILL"], inside: ["DRILL", "LANE", "FORCE"] });
    // The fixed values (CHOSEN: AM-4, AM-20, AM-21); the engine takes each, item 6 shows.
    expect(LOOK_FROM_TERM).toEqual({ FRONT: 20, SIDE: 0, BEHIND: -30 });
    expect(LOOK_CLOSENESS).toEqual({ perStep: 2, steps: 10, gridTenths: 5 });
    expect(LOOK_LATE_PENALTY).toEqual({ readCapacityDelta: -1 });
    expect([LOOK_TRAIT_BONUS, ONE_ROLL_LATE_FLOOR, STEP_UP_YARDS_PER_SECOND, PUSH_OR_BLOCKED_BONUS, FORCE_TARGET_RAISE]).toEqual([10, -30, 7, 10, 10]);
    expect(SIDESTEP_DIALS).toEqual({ windowSeconds: 1.0, boundary: 5, delayBaseSeconds: 0.5, speedPivot: 50, speedDivisor: 50 });
    expect(SLIDE_DIALS).toEqual({ throughDelaySeconds: 0.5, pushDelaySeconds: 1.0, soonerTicks: 1 });
    expect(SIGHT_SIGNS).toEqual({ poiseOffHold: true });
    expect(FEEL_CURVE).toEqual({ at30: 0.33, at50: 0.25, at70: 0.1 });
    expect(POCKET_FEEL_ID).toBe("pocketFeel");
    expect(Object.prototype.hasOwnProperty.call(ATTRIBUTE_REGISTRY_V1.attributes, POCKET_FEEL_ID)).toBe(true);
    // The parts are the sight block's keys; the owner's answers are the gate's options, one list each.
    expect([...SIGHT_PARTS]).toEqual([...SIGHT_KEYS]);
    expect([...FEEL_PARTS]).toEqual(["guess", "boxFeel", "hemmed", "grounding"]);
    expect([...TACKLE_BOX_ANSWERS]).toEqual(["ONE_RATING", "TWO_JUDGMENTS"]);
    expect(BOX_RATING_OF).toEqual({ ONE_RATING: "POCKET_FEEL", TWO_JUDGMENTS: "AWARENESS" });
    expect(STEP7_SECOND_HALF_ANSWERS.tackleBox).toBe(TACKLE_BOX_ANSWERS);
    expect(STEP7_SECOND_HALF_ANSWERS.grounding).toBe(GROUNDING_ANSWERS);
    expect(STEP7_SECOND_HALF_ANSWERS.guessTick).toBe(GUESS_TICKS);
  });

  it("the alarm's tables are AM-20's; HOLD's, STEP_UP's and ESCAPE's terms and slopes are today's appeals', SLIDE_POCKET's slope STEP_UP's, SIDESTEP's 0", () => {
    const today = DEFAULT_TUNABLES.pocketMovement.appeal;
    const termsAndSlope = (a: { readonly terms: readonly { readonly attr: string; readonly divisor: number }[]; readonly perUrgencyStep: number }) => ({ terms: a.terms, perUrgencyStep: a.perUrgencyStep });
    expect(TABLE_OPTION_TERMS.HOLD).toEqual(termsAndSlope(today.standIn));
    expect(TABLE_OPTION_TERMS.STEP_UP).toEqual(termsAndSlope(today.stepUp));
    expect(TABLE_OPTION_TERMS.ESCAPE).toEqual(termsAndSlope(today.escape));
    expect(TABLE_OPTION_TERMS.SLIDE_POCKET).toEqual({ terms: [], perUrgencyStep: today.stepUp.perUrgencyStep });
    expect(TABLE_OPTION_TERMS.SIDESTEP).toEqual({ terms: [], perUrgencyStep: 0 });
    const bases = Object.fromEntries(ALARM_APPROACHES.map((a) => [a, FILED_TABLE_BASES[a].map(([option, base]) => `${option} ${String(base)}`)]));
    expect(bases).toEqual({
      PUSH: ["HOLD 60", "SLIDE_POCKET 45", "ESCAPE 20"],
      ARC: ["STEP_UP 60", "HOLD 45", "ESCAPE 25", "SIDESTEP 40"],
      THROUGH: ["SLIDE_POCKET 60", "ESCAPE 40", "SIDESTEP 40", "HOLD 30"],
      FREE: ["SIDESTEP 60", "ESCAPE 45", "HOLD 30"],
    });
    for (const approach of ALARM_APPROACHES) {
      // Each table's options are the ones its approach admits, in the filed order.
      expect(FILED_TABLE_BASES[approach].map(([option]) => option), approach).toEqual([...ALARM_TABLE_OPTIONS[approach]]);
      expect(FILED_APPROACH_TABLES[approach], approach).toEqual(
        FILED_TABLE_BASES[approach].map(([option, base]) => ({ option, appeal: { base, terms: TABLE_OPTION_TERMS[option].terms, perUrgencyStep: TABLE_OPTION_TERMS[option].perUrgencyStep } })),
      );
    }
    // A table names SLIDE_POCKET or SIDESTEP only with that part: J2's alarm (no slide, no sidestep)
    // keeps the other rows, and no table is left empty.
    const rows = (parts: readonly (typeof SIGHT_PARTS)[number][]): Record<string, AlarmOption[]> =>
      Object.fromEntries(ALARM_APPROACHES.map((a) => [a, sightBlockOf(parts).alarm!.tables[a].map((r) => r.option)]));
    expect(rows(["alarm"])).toEqual({ PUSH: ["HOLD", "ESCAPE"], ARC: ["STEP_UP", "HOLD", "ESCAPE"], THROUGH: ["ESCAPE", "HOLD"], FREE: ["ESCAPE", "HOLD"] });
    expect(rows(["alarm", "slide"])).toEqual({ PUSH: ["HOLD", "SLIDE_POCKET", "ESCAPE"], ARC: ["STEP_UP", "HOLD", "ESCAPE"], THROUGH: ["SLIDE_POCKET", "ESCAPE", "HOLD"], FREE: ["ESCAPE", "HOLD"] });
    expect(rows(["alarm", "sidestep"])).toEqual({ PUSH: ["HOLD", "ESCAPE"], ARC: ["STEP_UP", "HOLD", "ESCAPE", "SIDESTEP"], THROUGH: ["ESCAPE", "SIDESTEP", "HOLD"], FREE: ["SIDESTEP", "ESCAPE", "HOLD"] });
    expect(sightBlockOf(["alarm", "slide", "sidestep"]).alarm!.tables).toEqual(FILED_APPROACH_TABLES);
    // The parts' own appeals (AM-20) and the hemmed-in pick's (AM-21).
    expect(FILED_SIDESTEP_APPEAL).toEqual({ base: 40, terms: [], perUrgencyStep: 0 });
    expect(FILED_SLIDE_APPEAL).toEqual({ base: 55, terms: [], perUrgencyStep: -2 });
    expect(FILED_FIGHT_APPEAL).toEqual({ base: 40, terms: [{ attr: "strength", divisor: 5 }, { attr: "agility", divisor: 5 }], perUrgencyStep: 0 });
    expect(FILED_HEMMED_OUTSIDE).toEqual([
      { base: 68, terms: [{ attr: "decisionMaking", divisor: 4 }], perUrgencyStep: 0 },
      { base: 55, terms: [{ attr: "pocketFeel", divisor: 2 }], perUrgencyStep: 0 },
      { base: 38, terms: [{ attr: "decisionMaking", divisor: 4 }], perUrgencyStep: 0 },
    ]);
    expect(FILED_HEMMED_INSIDE).toEqual([
      { base: 55, terms: [{ attr: "decisionMaking", divisor: 2 }], perUrgencyStep: 0 },
      { base: 55, terms: [{ attr: "pocketFeel", divisor: 2 }], perUrgencyStep: 0 },
      { base: 35, terms: [{ attr: "discipline", divisor: -2 }], perUrgencyStep: 0 },
    ]);
    // Every term names a rating of the attribute registry.
    const terms = [
      ...Object.values(TABLE_OPTION_TERMS).flatMap((t) => t.terms),
      ...FILED_FIGHT_APPEAL.terms,
      ...FILED_HEMMED_OUTSIDE.flatMap((a) => a.terms),
      ...FILED_HEMMED_INSIDE.flatMap((a) => a.terms),
    ];
    for (const t of terms) expect(Object.prototype.hasOwnProperty.call(ATTRIBUTE_REGISTRY_V1.attributes, t.attr), t.attr).toBe(true);
  });

  it("sightBlockOf builds each part alone at its CHOSEN values, no part as an empty block, every part as the design's; frozen", () => {
    expect(sightBlockOf([])).toEqual({});
    const alone: Record<(typeof SIGHT_PARTS)[number], unknown> = {
      registration: { registration: { kind: "FIRST_LOOK" } },
      alarm: { alarm: { tables: sightBlockOf(["alarm"]).alarm!.tables } },
      sidestep: { sidestep: { ...SIDESTEP_DIALS, appeal: FILED_SIDESTEP_APPEAL } },
      slide: { slide: { ...SLIDE_DIALS, appeal: FILED_SLIDE_APPEAL } },
      tieBreak: { tieBreak: "SLIDE_SIDE_THEN_FIRST_READ" },
      stepUpSizing: { stepUpSizing: { yardsPerSecond: 7, walk: "ARC_OR_EDGE_NOT_THROUGH" } },
      contactChoice: { contactChoice: { fight: FILED_FIGHT_APPEAL, pushOrBlockedBonus: 10 } },
      signs: { signs: { poiseOffHold: true } },
    };
    for (const part of SIGHT_PARTS) expect(sightBlockOf([part], FIRST_LOOK), part).toEqual(alone[part]);
    const all = sightBlockOf(SIGHT_PARTS, DESIGN_SIGHT_OPTIONS, TEST_TARGETS);
    expect(all).toEqual({
      registration: { kind: "LOOKS", target: 50, fromTerm: LOOK_FROM_TERM, traitBonus: 10, closeness: LOOK_CLOSENESS, latePenalty: LOOK_LATE_PENALTY, never: "NO_CHOICE", readPenalty: "PHYSICAL", seen: "FROM_SIGHT" },
      alarm: { tables: FILED_APPROACH_TABLES },
      sidestep: { ...SIDESTEP_DIALS, appeal: FILED_SIDESTEP_APPEAL },
      slide: { ...SLIDE_DIALS, appeal: FILED_SLIDE_APPEAL },
      tieBreak: "SLIDE_SIDE_THEN_FIRST_READ",
      stepUpSizing: { yardsPerSecond: 7, walk: "ARC_OR_EDGE_NOT_THROUGH" },
      contactChoice: { fight: FILED_FIGHT_APPEAL, pushOrBlockedBonus: 10 },
      signs: { poiseOffHold: true },
    });
    expect(Object.keys(all)).toEqual([...SIGHT_KEYS]);
    for (const [path, node] of nodes(all)) expect(Object.isFrozen(node), path).toBe(true);
    // J8's and J9's readings (LOOKS's only), and J10's one roll at its own target.
    expect(sightBlockOf(["registration"], { ...DESIGN_SIGHT_OPTIONS, readPenalty: "REGISTERED_ONLY" }, TEST_TARGETS).registration).toMatchObject({ kind: "LOOKS", readPenalty: "REGISTERED_ONLY", never: "NO_CHOICE" });
    expect(sightBlockOf(["registration"], { ...DESIGN_SIGHT_OPTIONS, never: "LITERAL" }, TEST_TARGETS).registration).toMatchObject({ kind: "LOOKS", never: "LITERAL", readPenalty: "PHYSICAL" });
    expect(sightBlockOf(["registration"], { ...DESIGN_SIGHT_OPTIONS, registration: "ONE_ROLL" }, TEST_TARGETS).registration).toEqual({ kind: "ONE_ROLL", target: 45, lateFloor: -30 });
    // Refused before any block is built.
    expect(() => sightBlockOf(["signs", "signs"])).toThrow("sightBlockOf: the part signs is named twice");
    expect(() => sightBlockOf(["look" as never])).toThrow(/^sightBlockOf: no sight part look \(registration, alarm, /);
    expect(() => sightBlockOf(["registration"], { ...DESIGN_SIGHT_OPTIONS, registration: "TWO_LOOKS" as never })).toThrow("sightBlockOf: no registration TWO_LOOKS (LOOKS, FIRST_LOOK, ONE_ROLL)");
    expect(() => sightBlockOf(["registration"], { ...FIRST_LOOK, never: "LITERAL" })).toThrow(
      "sightBlockOf: the readings never and readPenalty are LOOKS's (J8, J9), and the registration FIRST_LOOK carries neither",
    );
  });

  it("feelBlockOf builds each part alone, no part at the truth, every part under each of the eight options; frozen", () => {
    expect(feelBlockOf([])).toEqual({ guess: "TRUTH", boxFeel: "TRUTH" });
    const hemmed = { outside: FILED_HEMMED_OUTSIDE, inside: FILED_HEMMED_INSIDE, forceTargetRaise: 10, drill: "POCKET_BUMP" };
    expect(feelBlockOf(["guess"])).toEqual({ guess: "POCKET_FEEL", guessTick: "TO_THE_TENTH", missSize: FEEL_CURVE, boxFeel: "TRUTH" });
    expect(feelBlockOf(["boxFeel"])).toEqual({ guess: "TRUTH", boxFeel: "FEEL", boxRating: "POCKET_FEEL", boxChance: FEEL_CURVE });
    expect(feelBlockOf(["hemmed"])).toEqual({ guess: "TRUTH", boxFeel: "TRUTH", hemmed });
    expect(feelBlockOf(["grounding"])).toEqual({ guess: "TRUTH", boxFeel: "TRUTH", grounding: "CALL" });
    expect(RECOMMENDED_FEEL_OPTIONS).toEqual({ tackleBox: "ONE_RATING", grounding: "CALL", guessTick: "TO_THE_TENTH" });
    expect(POCKET_1_S7_FEEL).toEqual({
      guess: "POCKET_FEEL",
      guessTick: "TO_THE_TENTH",
      missSize: FEEL_CURVE,
      boxFeel: "FEEL",
      boxRating: "POCKET_FEEL",
      boxChance: FEEL_CURVE,
      hemmed,
      grounding: "CALL",
    });
    expect(Object.keys(POCKET_1_S7_FEEL)).toEqual([...FEEL_KEYS]);
    expect(feelBlockOf(FEEL_PARTS)).toEqual(POCKET_1_S7_FEEL);
    for (const [path, node] of nodes(POCKET_1_S7_FEEL)) expect(Object.isFrozen(node), path).toBe(true);
    const all = everyFeelOptions();
    expect(all).toHaveLength(8);
    expect(all[0]).toEqual(RECOMMENDED_FEEL_OPTIONS);
    expect(new Set(all.map((o) => JSON.stringify(o))).size).toBe(8);
    for (const o of all) {
      const b = feelBlockOf(FEEL_PARTS, o);
      expect([b.guessTick, b.boxRating, b.grounding], JSON.stringify(o)).toEqual([o.guessTick, BOX_RATING_OF[o.tackleBox], o.grounding]);
      // A part list without the option's part carries no leaf for it.
      const none = feelBlockOf(["hemmed"], o);
      expect("guessTick" in none || "boxRating" in none || "grounding" in none, JSON.stringify(o)).toBe(false);
    }
    expect(() => feelBlockOf(["guess", "guess"])).toThrow("feelBlockOf: the part guess is named twice");
    expect(() => feelBlockOf(["boxRating" as never])).toThrow("feelBlockOf: no feel part boxRating (guess, boxFeel, hemmed, grounding)");
    const bad = (o: Partial<Record<keyof FeelOptions, string>>): FeelOptions => ({ ...RECOMMENDED_FEEL_OPTIONS, ...o }) as FeelOptions;
    expect(() => feelBlockOf(FEEL_PARTS, bad({ tackleBox: "BOTH" }))).toThrow("feelBlockOf: the tackle-box answer BOTH is not one of ONE_RATING, TWO_JUDGMENTS");
    expect(() => feelBlockOf(FEEL_PARTS, bad({ grounding: "NEVER" }))).toThrow("feelBlockOf: the grounding answer NEVER is not one of CALL, COUNT");
    expect(() => feelBlockOf(FEEL_PARTS, bad({ guessTick: "ROUND" }))).toThrow("feelBlockOf: the tick answer ROUND is not one of TO_THE_TENTH, AT_MOST_HALF");
  });
});

describe("the targets (plan §3.2 K1, §9's --look-target): measured and recorded at the bundle commit; with none given, every block that reads one is refused before it is built", () => {
  it("records the look target 50 and J10's one-roll target 37 (MEASURED 2026-12-16, K.16); on a seam with no target it refuses LOOKS, ONE_ROLL, the sight design and the bundle by name, never on a guessed number", () => {
    expect(POCKET_1_S7_LOOK_TARGET).toBe(50);
    expect(POCKET_1_S7_ONE_ROLL_TARGET).toBe(37);
    expect(recordedStep7Targets()).toEqual({ look: 50, oneRoll: 37 });
    expect(POCKET_1_S7_SIGHT).toEqual(sightBlockOf(SIGHT_PARTS, DESIGN_SIGHT_OPTIONS, { look: 50 }));
    expect(() => sightBlockOf(SIGHT_PARTS, DESIGN_SIGHT_OPTIONS, {})).toThrow(EngineRulesError);
    expect(() => sightBlockOf(SIGHT_PARTS, DESIGN_SIGHT_OPTIONS, {})).toThrow(`sightBlockOf: ${POCKET_1_S7_LOOK_TARGET_REFUSAL}`);
    expect(() => sightBlockOf(["registration"], { ...DESIGN_SIGHT_OPTIONS, registration: "ONE_ROLL" }, {})).toThrow(`sightBlockOf: ${POCKET_1_S7_ONE_ROLL_TARGET_REFUSAL}`);
    // A target given for one registration does not build the other.
    expect(() => sightBlockOf(["registration"], DESIGN_SIGHT_OPTIONS, { oneRoll: 45 })).toThrow(`sightBlockOf: ${POCKET_1_S7_LOOK_TARGET_REFUSAL}`);
    expect(() => sightBlockOf(["registration"], { ...DESIGN_SIGHT_OPTIONS, registration: "ONE_ROLL" }, { look: 50 })).toThrow(`sightBlockOf: ${POCKET_1_S7_ONE_ROLL_TARGET_REFUSAL}`);
    const blocks = `pocket-1.s7's blocks are refused before they are built: ${POCKET_1_S7_LOOK_TARGET_REFUSAL}`;
    expect(() => step7DesignBlocks({})).toThrow(blocks);
    expect(() => step7Bundle(step7DesignBlocks({}))).toThrow(blocks);
    // With the recorded targets the design and the bundle build.
    expect(() => step7DesignBlocks()).not.toThrow();
    expect(step7Bundle(step7DesignBlocks()).engineRules?.name).toBe(S7);
    // Every part that reads no target builds without one.
    for (const part of SIGHT_PARTS.filter((p) => p !== "registration")) expect(() => sightBlockOf([part], DESIGN_SIGHT_OPTIONS, {}), part).not.toThrow();
    expect(sightBlockOf(["registration"], FIRST_LOOK, {})).toEqual({ registration: { kind: "FIRST_LOOK" } });
    expect(POCKET_1_S7_LOOK_TARGET_REFUSAL).toBe(
      "the look target (pocket.sight.registration.target under LOOKS) is not measured: M7 sets it on H0's streams after the lift and before pocket-1.s7 is recorded " +
        "(step-7 plan §9's --look-target), so POCKET_1_S7_LOOK_TARGET is unset and no block with looks is built (ADR-089 step 7, plan §3.2 K1)",
    );
  });
});

describe("the bundle (plan §1.1, K1): pocket-1.s6's tree with sight and feel, at its own digest, under every feel option", () => {
  it("step7Bundle on the design's blocks is s6's dials with POCKET_1_S7_OUTS, POCKET_1_S7_FEEL and every sight part, stamped pocket-1.s7 at a digest of its own", () => {
    expect(POCKET_1_S7_OUTS).toEqual({ ...POCKET_1_S6_OUTS, caughtSeen: "UNSEEN_IF_UNREGISTERED" });
    expect(POCKET_1_S6_OUTS.caughtSeen).toBe("SEEN");
    expect(DESIGN).toEqual({ outs: POCKET_1_S7_OUTS, sight: sightBlockOf(SIGHT_PARTS, DESIGN_SIGHT_OPTIONS, TEST_TARGETS), feel: POCKET_1_S7_FEEL });
    const t = step7Bundle(DESIGN);
    expect(t.engineRules?.name).toBe(S7);
    expect(t.engineRules?.overlayDigest).toBe(overlayDigestOf(t));
    expect([t.pocket.outs, t.pocket.sight, t.pocket.feel]).toEqual([DESIGN.outs, DESIGN.sight, DESIGN.feel]);
    for (const [path, node] of nodes(t)) expect(Object.isFrozen(node), path).toBe(true);
    // Less its two blocks, and with step 6's outs, it is pocket-1.s6's recorded tree.
    expect(asStep6(t)).toEqual(unstampedOf(rulesTunables(POCKET_1_S6_RULES)));
    expect(t.engineRules?.overlayDigest).not.toBe(POCKET_1_S6_DIGEST);
    expect(step7OverlayWith(DESIGN).pocket).toMatchObject({ outs: DESIGN.outs, sight: DESIGN.sight, feel: DESIGN.feel });
  });

  it("with no step-7 block it is s6's dials under step 7's name, at POCKET_1_S6_DIGEST, and checkStamp takes it with no petition", () => {
    const s6Dials = step7Bundle({ outs: POCKET_1_S6_OUTS });
    expect(s6Dials.engineRules).toEqual({ name: S7, overlayDigest: POCKET_1_S6_DIGEST });
    expect(unstampedOf(s6Dials)).toEqual(unstampedOf(step6Bundle()));
    expect(checkStamp(s6Dials, S7, "w")).toBe(s6Dials);
    expect(step7Refusal(s6Dials)).toBeUndefined();
  });

  it("builds under every feel option, each at its own digest, the recommended one the design's", () => {
    const digests = everyFeelOptions().map((o) => step7Bundle(step7DesignBlocks(TEST_TARGETS, o)).engineRules!.overlayDigest);
    expect(digests[0]).toBe(step7Bundle(DESIGN).engineRules!.overlayDigest);
    expect(new Set(digests).size).toBe(8);
    expect(digests.includes(POCKET_1_S6_DIGEST!)).toBe(false);
  });

  it("switched off means switched off: DEFAULT_TUNABLES carries no sight or feel key and digests as filed; no recorded bundle but pocket-1.s7 carries either block", () => {
    expect("sight" in DEFAULT_TUNABLES.pocket).toBe(false);
    expect("feel" in DEFAULT_TUNABLES.pocket).toBe(false);
    expect(stableDigest(DEFAULT_TUNABLES)).toBe("fnv1a:395a9ae2");
    for (const name of ENGINE_RULES) {
      const t = rulesTunables(name);
      expect(["sight" in t.pocket, "feel" in t.pocket], name).toEqual(name === S7 ? [true, true] : [false, false]);
    }
    expect(rulesTunables(POCKET_1_S6_RULES).engineRules?.overlayDigest).toBe(POCKET_1_S6_DIGEST);
    expect(POCKET_1_S6_DIGEST).toBe("fnv1a:63141794");
    expect([...STEP7_BLOCKS]).toEqual(["pocket.sight", "pocket.feel"]);
    expect([...POCKET_BLOCKS].slice(-2)).toEqual([...STEP7_BLOCKS]);
    expect([...POCKET_BLOCKS].slice(-3, -2)).toEqual([...STEP6_BLOCKS]);
  });
});

describe("the blocks under each name and shape (plan §1.2)", () => {
  const sightOnly: Step7Blocks = { outs: POCKET_1_S6_OUTS, sight: sightBlockOf([]) };
  const noStep7 = (name: string, blocks: string): string =>
    `${name} carries no step-7 block (${blocks}); sight and feel (the looks, the alarm, the slide and his feel for the pocket) are pocket-1.s7's (ADR-089 step 7)`;

  it("refuses them under every earlier name, pocket-1.s6 by noStep7, and under legacy", () => {
    expect(() => withOverlay(s7Base(), POCKET_1_S6_RULES, step7OverlayWith(sightOnly), POCKET_1_S2_FORCING)).toThrow(`withOverlay(pocket-1.s6): ${noStep7("pocket-1.s6", "pocket.sight")}`);
    expect(() => withOverlay(s7Base(), POCKET_1_S6_RULES, step7OverlayWith({ ...sightOnly, feel: feelBlockOf([]) }), POCKET_1_S2_FORCING)).toThrow(
      `withOverlay(pocket-1.s6): ${noStep7("pocket-1.s6", "pocket.sight, pocket.feel")}`,
    );
    // checkStamp refuses the same tree stamped by hand with a right digest.
    const unstamped = unstampedOf(step7Bundle(sightOnly));
    expect(() => checkStamp(byHand(unstamped, POCKET_1_S6_RULES), POCKET_1_S6_RULES, "runBatch", GRANTED)).toThrow(`runBatch: ${noStep7("pocket-1.s6", "pocket.sight")}`);
    // Every earlier name refuses it too (with step 6's block it meets noStep6 first).
    for (const name of ["pocket-1.s1", "pocket-1.s2", "pocket-1.s3", "pocket-1.s4", "pocket-1.s5a", "pocket-1.s5b"] as const) {
      expect(() => withOverlay(s7Base(), name, step7OverlayWith(sightOnly), POCKET_1_S2_FORCING), name).toThrow(EngineRulesError);
      expect(() => checkStamp(byHand(unstamped, name), name, "runBatch", GRANTED), name).toThrow(EngineRulesError);
    }
    const legacyWith = { ...DEFAULT_TUNABLES, pocket: { ...DEFAULT_TUNABLES.pocket, sight: {} } } as Tunables;
    expect(() => checkStamp(legacyWith, "legacy", "w")).toThrow("w: the run names engine rules legacy, but the tunables carry pocket.sight with no rules stamp");
    expect(() => withOverlay(legacyWith, S7, step7OverlayWith(sightOnly))).toThrow("withOverlay(pocket-1.s7): the base already carries pocket.sight; a bundle's blocks come from its overlay");
  });

  it("refuses them with no block clock (kind T and none), on shape L, on shape S without the push window, the feel block without the sight block and either without the outs block, here and in the engine, in its words", () => {
    const kindT = "the sight block (pocket.sight) on today's line plus contact (kind T), which has no block clock; it is read on shape S with its push window only";
    const noClock = "the sight block (pocket.sight) without a block clock (passRush.beatClock or passRush.repClock); it is a pocket-1 rule, read on shape S with its push window only";
    const shapeL = "the sight block (pocket.sight) on shape L (passRush.repClock), which has no push window: a PUSH rusher there is a rep that reported BEATEN before it won; it is read on shape S with its push window only";
    const noWindow = "the sight block (pocket.sight) on shape S without the push window (passRush.beatClock.pushWindow); it is read on shape S with its push window only";
    const feelAlone = "the feel block (pocket.feel) without the sight block (pocket.sight): his guess is of a man he has registered, so the second half builds on the first";
    const noOuts =
      "the sight block (pocket.sight) and the feel block (pocket.feel) without the outs block (pocket.outs): step 7 builds on step 6 (the contact choice reads the in-pocket throwaway rule, the slide the side he breaks to, and the hemmed-in pick takes the spent case's place)";
    const truth = feelBlockOf([]);
    const S = POCKET_1_S1_OVERLAY;
    const { pushWindow: _window, ...noWindowClock } = S.beatClock!;
    const cases: [string, Tunables, () => unknown, string][] = [
      ["kind T", horizons(), () => withOverlay(DEFAULT_TUNABLES, S7, { approach: card, pocket: { contact: POCKET_1_S4_CONTACT, sight: {} } }), kindT],
      ["shape L", horizons(), () => withOverlay(horizons(), S7, { repClock: { fullExpressionSeconds: 5 }, approach: card, pocket: { outs: POCKET_1_S6_OUTS, sight: {} } }, POCKET_1_S2_FORCING, { STEP7_ON_L: false }), shapeL],
      ["shape S without the window", horizons(), () => withOverlay(horizons(), S7, { beatClock: noWindowClock, approach: card, pocket: { outs: POCKET_1_S6_OUTS, sight: {} } }, POCKET_1_S2_FORCING), noWindow],
      ["the feel block alone", horizons(), () => withOverlay(horizons(), S7, { ...S, pocket: { outs: POCKET_1_S6_OUTS, feel: truth } }, POCKET_1_S2_FORCING), feelAlone],
      ["no outs block", horizons(), () => withOverlay(horizons(), S7, { ...S, pocket: { sight: {}, feel: truth } }, POCKET_1_S2_FORCING), noOuts],
    ];
    for (const [label, , run, words] of cases) {
      expect(run, label).toThrow(EngineRulesError);
      expect(run, label).toThrow(`withOverlay(pocket-1.s7): ${words}`);
    }
    expect(() => withOverlay(DEFAULT_TUNABLES, S7, { approach: card, pocket: { sight: {} } })).toThrow(`withOverlay(pocket-1.s7): ${noClock}`);
    // The engine refuses the same dials, stamped by hand, with the same words.
    const pr = DEFAULT_TUNABLES.passRush;
    const hand = (passRush: Partial<Tunables["passRush"]>, pocket: Record<string, unknown>, forcing: boolean): Tunables =>
      byHand(
        {
          ...horizons(),
          passRush: { ...horizons().passRush, ...passRush },
          pocket: { ...horizons().pocket, ...(forcing ? { forcing: POCKET_1_S2_FORCING } : {}), ...pocket },
        } as Tunables,
        S7,
      );
    const engineCases: [string, Tunables, string][] = [
      ["kind T", byHand({ ...DEFAULT_TUNABLES, passRush: { ...pr, approach: card }, pocket: { ...DEFAULT_TUNABLES.pocket, contact: POCKET_1_S4_CONTACT, sight: {} } } as Tunables, S7), kindT],
      ["no clock (today's tunables with the block and no stamp)", { ...DEFAULT_TUNABLES, pocket: { ...DEFAULT_TUNABLES.pocket, sight: {} } } as Tunables, noClock],
      // Shape L is not an engine case now: STEP7_ON_L_BUILT is true in the engine (P25r, contracts 01d74c8), so a game on L plays;
      // its refusal is kept above by STEP7_ON_L: false in withOverlay (the engine's own test keeps it with ContractPetitions.STEP7_ON_L: false).
      ["shape S without the window", hand({ beatClock: noWindowClock, approach: card }, { outs: POCKET_1_S6_OUTS, sight: {} }, true), noWindow],
      ["the feel block alone", hand({ beatClock: S.beatClock!, approach: card }, { outs: POCKET_1_S6_OUTS, feel: truth }, true), feelAlone],
      ["no outs block", hand({ beatClock: S.beatClock!, approach: card }, { sight: {}, feel: truth }, true), noOuts],
    ];
    for (const [label, t, words] of engineCases) {
      const e = thrown(() => playThroughEngine(t));
      expect(e.name, label).toBe("PocketRulesError");
      expect(e.message, label).toBe(`@ff/engine: ${words}`);
    }
  }, 60_000);

  it("under pocket-1.s7, any subset of the step-3 to step-7 blocks is a bundle at its own digest", () => {
    const built = [
      step7Bundle(DESIGN),
      step7Bundle({ outs: POCKET_1_S6_OUTS }),
      tree(sightBlockOf([]), feelBlockOf([])),
      tree(sightBlockOf(["stepUpSizing"])),
      tree(sightBlockOf(["registration"], FIRST_LOOK)),
      withOverlay(horizons(), S7, { ...POCKET_1_S1_OVERLAY, pocket: { contact: POCKET_1_S4_CONTACT, outs: POCKET_1_S6_OUTS, sight: sightBlockOf(["signs"]) } }, POCKET_1_S2_FORCING),
      withOverlay(horizons(), S7, { ...POCKET_1_S1_OVERLAY, pocket: { contact: POCKET_1_S4_CONTACT, outs: POCKET_1_S6_OUTS, sight: {}, feel: feelBlockOf(FEEL_PARTS) } }),
    ];
    expect(new Set(built.map((t) => t.engineRules?.overlayDigest)).size).toBe(built.length);
    for (const t of built) expect(t.engineRules?.name).toBe(S7);
    for (const t of built) expect(checkStamp(t, S7, "w", GRANTED)).toBe(t);
  });
});

describe("the dials (plan §1.2): refused here first, and by the engine, with the same words", () => {
  type Mutation = (pocket: Record<string, any>, passRush: Record<string, any>) => void;
  const row = (option: string) => ({ option, appeal: { base: 1, terms: [], perUrgencyStep: 0 } });
  // Each case mutates the design's tree (its targets the test's) and names a fragment of the words
  // both sides must give; the words themselves are compared side to side.
  const cases: [string, Mutation, string][] = [
    ["a key the sight block does not have", (p) => void (p.sight.look = 1), "pocket.sight.look is not a key of the sight block (registration, alarm, sidestep, slide, tieBreak, stepUpSizing, contactChoice, signs)"],
    ["a registration not in the set", (p) => void (p.sight.registration.kind = "TWO_LOOKS"), "is TWO_LOOKS, which is not one of LOOKS, FIRST_LOOK, ONE_ROLL"],
    ["FIRST_LOOK with a target", (p) => void (p.sight.registration = { kind: "FIRST_LOOK", target: 50 }), "pocket.sight.registration.target is outside the registration FIRST_LOOK, which admits no leaf beside its kind"],
    ["a key no registration has", (p) => void (p.sight.registration.zzz = 1), "pocket.sight.registration.zzz is not a key of a registration (kind, target, fromTerm, traitBonus, closeness, latePenalty, never, readPenalty, seen, lateFloor)"],
    ["a look target that is not whole", (p) => void (p.sight.registration.target = 50.5), "pocket.sight.registration.target must be a whole number"],
    ["the FRONT term 21", (p) => void (p.sight.registration.fromTerm.FRONT = 21), "pocket.sight.registration.fromTerm.FRONT must be 20"],
    ["the trait's bonus 9", (p) => void (p.sight.registration.traitBonus = 9), "pocket.sight.registration.traitBonus must be 10"],
    ["closeness per step 3", (p) => void (p.sight.registration.closeness.perStep = 3), "pocket.sight.registration.closeness.perStep must be 2"],
    ["the late penalty two reads", (p) => void (p.sight.registration.latePenalty.readCapacityDelta = -2), "pocket.sight.registration.latePenalty.readCapacityDelta must be -1"],
    ["never not in the set", (p) => void (p.sight.registration.never = "X"), "is X, which is not one of NO_CHOICE, LITERAL"],
    ["the read penalty not in the set", (p) => void (p.sight.registration.readPenalty = "X"), "is X, which is not one of PHYSICAL, REGISTERED_ONLY"],
    ["seen not in the set", (p) => void (p.sight.registration.seen = "X"), "is X, which is not one of FROM_SIGHT"],
    ["LOOKS with the one roll's late floor", (p) => void (p.sight.registration.lateFloor = -30), "pocket.sight.registration.lateFloor is outside the registration LOOKS"],
    [
      "the one roll's late floor -20",
      (p) => {
        p.sight.registration = { kind: "ONE_ROLL", target: 45, lateFloor: -20 };
      },
      "pocket.sight.registration.lateFloor must be -30",
    ],
    [
      "the one roll with a look leaf",
      (p) => {
        p.sight.registration = { kind: "ONE_ROLL", target: 45, lateFloor: -30, fromTerm: { ...LOOK_FROM_TERM } };
      },
      "pocket.sight.registration.fromTerm is outside the registration ONE_ROLL, which admits target, lateFloor",
    ],
    ["a key the alarm does not have", (p) => void (p.sight.alarm.zzz = 1), "pocket.sight.alarm.zzz is not a key of the alarm (tables, men)"],
    ["an approach the tables do not have", (p) => void (p.sight.alarm.tables.BLOCKED = [row("HOLD")]), "pocket.sight.alarm.tables.BLOCKED is not a key of the alarm's tables (PUSH, ARC, THROUGH, FREE)"],
    ["a table missing", (p) => void delete p.sight.alarm.tables.FREE, "pocket.sight.alarm.tables.FREE must be a list of one or more rows"],
    ["an empty table", (p) => void (p.sight.alarm.tables.PUSH = []), "pocket.sight.alarm.tables.PUSH must be a list of one or more rows"],
    ["an option its approach does not admit", (p) => void p.sight.alarm.tables.PUSH.push(row("STEP_UP")), "(the PUSH table) is STEP_UP, which is not one of HOLD, SLIDE_POCKET, ESCAPE"],
    ["an option named twice", (p) => void p.sight.alarm.tables.PUSH.push(row("HOLD")), "pocket.sight.alarm.tables.PUSH names HOLD twice"],
    // HOLD is always there (ADR-089:831). Both validators read a table's HOLD after its rows and before the
    // next table, so they give any tree the same first refusal; the cases after this one hold that order.
    [
      "a table without HOLD",
      (p) => void (p.sight.alarm.tables.ARC = p.sight.alarm.tables.ARC.filter((r: { option: AlarmOption }) => r.option !== "HOLD")),
      "pocket.sight.alarm.tables.ARC must name HOLD: HOLD is always there (ADR-089:831), the pick's option when no other is open",
    ],
    [
      "a table without HOLD and a bad row in it: the row first",
      (p) => void (p.sight.alarm.tables.PUSH = [row("STEP_UP")]),
      "the option of pocket.sight.alarm.tables.PUSH[0] (the PUSH table) is STEP_UP, which is not one of HOLD, SLIDE_POCKET, ESCAPE",
    ],
    [
      "a table without HOLD and a bad row in a later table: the HOLD first",
      (p) => {
        p.sight.alarm.tables.PUSH = p.sight.alarm.tables.PUSH.filter((r: { option: AlarmOption }) => r.option !== "HOLD");
        p.sight.alarm.tables.ARC.push(row("SLIDE_POCKET"));
      },
      "pocket.sight.alarm.tables.PUSH must name HOLD",
    ],
    ["a base that is not whole", (p) => void (p.sight.alarm.tables.PUSH[0].appeal.base = 60.5), "pocket.sight.alarm.tables.PUSH[0].appeal.base must be a whole number"],
    ["a term's rating not in the registry", (p) => void (p.sight.alarm.tables.PUSH[0].appeal.terms[0].attr = "nerve"), "is nerve, which is not a rating of the attribute registry (ATTRIBUTE_REGISTRY_V1)"],
    ["a term's divisor 0", (p) => void (p.sight.alarm.tables.PUSH[0].appeal.terms[0].divisor = 0), "pocket.sight.alarm.tables.PUSH[0].appeal.terms[0].divisor must not be 0"],
    ["the alarm's men not in the set", (p) => void (p.sight.alarm.men = "X"), "is X, which is not one of WON_REP"],
    ["SLIDE_POCKET in a table without the slide", (p) => void delete p.sight.slide, "name SLIDE_POCKET without the slide (pocket.sight.slide)"],
    ["SIDESTEP in a table without the sidestep", (p) => void delete p.sight.sidestep, "name SIDESTEP without the sidestep (pocket.sight.sidestep)"],
    ["the sidestep's window 2 s", (p) => void (p.sight.sidestep.windowSeconds = 2), "pocket.sight.sidestep.windowSeconds must be 1"],
    ["the slide's sooner ticks 2", (p) => void (p.sight.slide.soonerTicks = 2), "pocket.sight.slide.soonerTicks must be 1"],
    ["D15's tie not in the set", (p) => void (p.sight.tieBreak = "X"), "is X, which is not one of SLIDE_SIDE_THEN_FIRST_READ"],
    ["the step-up's 6 yards a second", (p) => void (p.sight.stepUpSizing.yardsPerSecond = 6), "pocket.sight.stepUpSizing.yardsPerSecond must be 7"],
    ["the step-up's walk not in the set", (p) => void (p.sight.stepUpSizing.walk = "X"), "is X, which is not one of ARC_OR_EDGE_NOT_THROUGH"],
    ["the contact choice's bonus 5", (p) => void (p.sight.contactChoice.pushOrBlockedBonus = 5), "pocket.sight.contactChoice.pushOrBlockedBonus must be 10"],
    ["the signs with poise left on the hold", (p) => void (p.sight.signs.poiseOffHold = false), "pocket.sight.signs.poiseOffHold must be true"],
    ["a key the feel block does not have", (p) => void (p.feel.zzz = 1), "pocket.feel.zzz is not a key of the feel block (guess, guessTick, missSize, boxFeel, boxRating, boxChance, hemmed, grounding)"],
    ["his guess not in the set", (p) => void (p.feel.guess = "X"), "his guess (pocket.feel.guess) is X, which is not one of TRUTH, POCKET_FEEL"],
    ["no tick reading with his guess from pocketFeel", (p) => void delete p.feel.guessTick, "the guess's tick reading (pocket.feel.guessTick), required with his guess from pocketFeel, is undefined"],
    [
      "the tick reading with his guess at the truth",
      (p) => {
        p.feel.guess = "TRUTH";
        delete p.feel.missSize;
      },
      "pocket.feel.guessTick with his guess at the truth",
    ],
    ["a miss size of 0.3 at 30", (p) => void (p.feel.missSize.at30 = 0.3), "pocket.feel.missSize.at30 must be 0.33"],
    ["the box feel not in the set", (p) => void (p.feel.boxFeel = "X"), "is X, which is not one of TRUTH, FEEL"],
    ["the tackle-box answer not in the set", (p) => void (p.feel.boxRating = "X"), "the tackle-box answer (pocket.feel.boxRating), required with his feel for the tackle box, is X, which is not one of POCKET_FEEL, AWARENESS"],
    [
      "the tackle-box answer with the box at the truth",
      (p) => {
        p.feel.boxFeel = "TRUTH";
        delete p.feel.boxChance;
      },
      "pocket.feel.boxRating with his feel for the tackle box at the truth",
    ],
    [
      "the box feel without the hemmed-in pick",
      (p) => {
        delete p.feel.hemmed;
        delete p.feel.grounding;
      },
      "his feel for the tackle box (pocket.feel.boxFeel FEEL) without the hemmed-in pick (pocket.feel.hemmed)",
    ],
    ["a hemmed-in list of two", (p) => void p.feel.hemmed.outside.pop(), "pocket.feel.hemmed.outside must be a list of 3 appeals, in the declared order THROWAWAY, LANE, DRILL"],
    ["FORCE's raise 5", (p) => void (p.feel.hemmed.forceTargetRaise = 5), "pocket.feel.hemmed.forceTargetRaise must be 10"],
    ["the drill not in the set", (p) => void (p.feel.hemmed.drill = "X"), "is X, which is not one of POCKET_BUMP"],
    ["the grounding answer not in the set", (p) => void (p.feel.grounding = "X"), "the grounding answer (pocket.feel.grounding) is X, which is not one of CALL, COUNT"],
    [
      "the grounding answer without the hemmed-in pick",
      (p) => {
        delete p.feel.hemmed;
        p.feel.boxFeel = "TRUTH";
        delete p.feel.boxRating;
        delete p.feel.boxChance;
      },
      "the grounding answer (pocket.feel.grounding) without the hemmed-in pick (pocket.feel.hemmed)",
    ],
    ["LOOKS with the blocked catcher seen", (p) => void (p.outs.caughtSeen = "SEEN"), "the sight block's seen (pocket.sight.registration.seen FROM_SIGHT) with pocket.outs.caughtSeen SEEN"],
    ["FIRST_LOOK with the blocked catcher unseen", (p) => void (p.sight.registration = { kind: "FIRST_LOOK" }), "pocket.outs.caughtSeen UNSEEN_IF_UNREGISTERED on a tree carrying the sight block without its seen"],
    [
      "ONE_ROLL with the blocked catcher seen",
      (p) => {
        p.sight.registration = { kind: "ONE_ROLL", target: 45, lateFloor: -30 };
        p.outs.caughtSeen = "SEEN";
      },
      "the one roll (pocket.sight.registration ONE_ROLL) with pocket.outs.caughtSeen SEEN: a live man the one roll has not registered is unseen",
    ],
    // The engine's refusal between the outs block's checks and the sight block's: no contact block
    // with the caught escape as contact on is refused for that, before the contact choice is read.
    ["no contact block, the caught escape as contact on", (p) => void delete p.contact, "the caught escape as contact (pocket.outs.caughtAsContact) without the contact block (pocket.contact)"],
    [
      "the contact choice without the contact block",
      (p) => {
        delete p.contact;
        p.outs.caughtAsContact = false;
        delete p.outs.caughtSeen;
        p.sight.registration = { kind: "FIRST_LOOK" };
      },
      "the contact choice (pocket.sight.contactChoice) without the contact block (pocket.contact): it is a pick at that block's contact, before its contest",
    ],
    ["the contact choice with the contest before the throw", (p) => void (p.contact.order = "CONTEST_BEFORE_THROW"), "the contact choice (pocket.sight.contactChoice) with the contact order CONTEST_BEFORE_THROW"],
    ["no push window", (_p, r) => void delete r.beatClock.pushWindow, "the sight block (pocket.sight) on shape S without the push window"],
  ];
  /** The design's dials (its targets the test's), mutated. */
  const mutatedDials = (mutate: Mutation): Tunables => {
    const t = structuredClone(unstampedOf(step7Bundle(DESIGN))) as unknown as { pocket: Record<string, unknown>; passRush: Record<string, unknown> };
    mutate(t.pocket, t.passRush);
    return t as unknown as Tunables;
  };
  /** The design's overlay, mutated (its clock blocks are at the overlay's top level). */
  const mutatedOverlay = (mutate: Mutation): unknown => {
    const o = structuredClone(step7OverlayWith(DESIGN)) as unknown as { pocket: Record<string, unknown> } & Record<string, unknown>;
    mutate(o.pocket, o);
    return o;
  };

  it("withOverlay and checkStamp refuse each bad dial before any game, petitions granted or not, in the same words", () => {
    for (const [label, mutate, fragment] of cases) {
      const ours = thrown(() => checkStamp(byHand(mutatedDials(mutate), S7), S7, "runBatch", GRANTED));
      expect(ours, label).toBeInstanceOf(EngineRulesError);
      expect(ours.message.startsWith("runBatch: "), label).toBe(true);
      const words = ours.message.slice("runBatch: ".length);
      expect(words, label).toContain(fragment);
      expect(() => checkStamp(byHand(mutatedDials(mutate), S7), S7, "runBatch"), label).toThrow(`runBatch: ${words}`);
      expect(() => withOverlay(s7Base(), S7, mutatedOverlay(mutate) as never, POCKET_1_S2_FORCING), label).toThrow(`withOverlay(pocket-1.s7): ${words}`);
    }
  });

  it("the engine refuses the same hand-stamped trees with the same words (played through its barrel)", () => {
    for (const [label, mutate] of cases) {
      const words = thrown(() => checkStamp(byHand(mutatedDials(mutate), S7), S7, "runBatch", GRANTED)).message.slice("runBatch: ".length);
      const e = thrown(() => playThroughEngine(byHand(mutatedDials(mutate), S7)));
      expect(e.name, label).toBe("PocketRulesError");
      expect(e.message, label).toBe(`@ff/engine: ${words}`);
    }
  }, 180_000);

  it("a step-6 tree keeps step 6's verdict: the caught escape as contact without the contact block is restated only on a tree carrying a step-7 block", () => {
    const s6NoContact = withOverlay(horizons(), POCKET_1_S6_RULES, { ...POCKET_1_S1_OVERLAY, pocket: { outs: POCKET_1_S6_OUTS } }, POCKET_1_S2_FORCING);
    expect(s6NoContact.pocket.outs?.caughtAsContact).toBe(true);
    expect(s6NoContact.pocket.contact).toBeUndefined();
    expect(checkStamp(s6NoContact, POCKET_1_S6_RULES, "w", GRANTED)).toBe(s6NoContact);
    expect(() => withOverlay(horizons(), S7, { ...POCKET_1_S1_OVERLAY, pocket: { outs: POCKET_1_S6_OUTS, sight: {} } }, POCKET_1_S2_FORCING)).toThrow(
      "withOverlay(pocket-1.s7): the caught escape as contact (pocket.outs.caughtAsContact) without the contact block (pocket.contact): it is step 4's contest at the escape, with that block's tilts, boundary, second arrival and shed delays",
    );
  });
});

describe("the gate (plan §1.2, §10.1 item 5): lifted at step 7's lift, P13r and P21r lifted since the owner's typed yes of 2026-12-16 (ruling F, J1), as the engine's step7Gate", () => {
  const refused = (what: string, petition: string, why: string): string => `${what} is refused before any game until petition ${petition} is lifted: ${why}`;
  const P13_REGISTRATION = (kind: string) => refused(`the registration ${kind} (pocket.sight.registration)`, "P13", "each look is a pocket_sense CHECK, the kind P13 adds");
  const P13_ALARM = refused("the alarm (pocket.sight.alarm)", "P13", "its pick is a pocket_movement CHECK on :alarm, a label P13's roll accounting writes");
  const P13_CONTACT = refused("the contact choice (pocket.sight.contactChoice)", "P13", "its pick is a pocket_movement CHECK on :contact, a label P13's roll accounting writes");
  const P14_SLIDE = refused("the slide (pocket.sight.slide)", "P14", "it writes QB_DECISION SLIDE_POCKET, the choice P14 adds");
  const P15_SIDESTEP = refused(
    "the sidestep (pocket.sight.sidestep)",
    "P15",
    "it writes QB_DECISION SIDESTEP, the choice P15 adds, and the :dodge contest, which arrival_contest's doc keeps for it",
  );
  const P22_GUESS = refused("his guess from pocketFeel (pocket.feel.guess POCKET_FEEL)", "P22", "each guess is a pocket_feel CHECK, a kind P22 adds");
  const P22_BOX = refused("his feel for the tackle box (pocket.feel.boxFeel FEEL)", "P22", "it is a box_feel CHECK, a kind P22 adds");
  const P24_HEMMED = refused("the hemmed-in pick (pocket.feel.hemmed)", "P24", "its drill, its throwaway's cause and its CHECK's rollRef are P24's doc text");
  const P23_CALL = refused(
    "the grounding call (pocket.feel.grounding CALL)",
    "P23",
    "its FOUL, the officials' roll, the PENALTY_OPTION and the PENALTY name a CHECK that is not a penalty_check, which their rollRef docs allow only with P23",
  );
  const P21_WORDS =
    "pocket.outs.caughtSeen UNSEEN_IF_UNREGISTERED is refused before any game until petition P21 is lifted: " +
    "its QB_HIT.seen false on a catch from a block is P21's doc text";
  const P13R_ONE_ROLL = refused(
    "the registration ONE_ROLL (pocket.sight.registration)",
    "P13r",
    "its pocket_sense CHECK is the one roll at its own target, banded by its margin alone with no time term, which P13's words for the kind (one look a tick) do not describe yet",
  );
  const P21R_ONE_ROLL = refused(
    "the registration ONE_ROLL (pocket.sight.registration)",
    "P21r",
    "a live man the one roll has not registered is unseen at his hit, which QB_HIT.seen's doc with P21 allows only under sight by looks",
  );
  const none = sightBlockOf([]);
  const LOOKS_SIGHT = (): PocketSight => sightBlockOf(["registration"], DESIGN_SIGHT_OPTIONS, TEST_TARGETS);
  const ONE_ROLL_SIGHT = (): PocketSight => sightBlockOf(["registration"], { ...DESIGN_SIGHT_OPTIONS, registration: "ONE_ROLL" }, TEST_TARGETS);
  const j10 = (): Tunables => tree(ONE_ROLL_SIGHT(), undefined, POCKET_1_S7_OUTS);
  /**
   * Each tree carries one part (or the design), with what it needs, and the one petition that gates
   * it: at the lifted flags every one is played; with that petition withheld (a test's own `false`)
   * its first refusal is the petition's words. His guess carries the registration LOOKS, the only one
   * the engine plays it under (its design refusal, tested below).
   */
  const trees: [string, () => Tunables, Step7LeafPetition | "P21", string][] = [
    ["J2's registration of FIRST_LOOK and the alarm", () => tree(sightBlockOf(["registration", "alarm"], FIRST_LOOK)), "P13", P13_ALARM],
    ["J6's contact choice", () => tree(sightBlockOf(["contactChoice"])), "P13", P13_CONTACT],
    ["J4's slide", () => tree(sightBlockOf(["slide"])), "P14", P14_SLIDE],
    ["J3's sidestep", () => tree(sightBlockOf(["sidestep"])), "P15", P15_SIDESTEP],
    ["his guess from pocketFeel (under LOOKS)", () => tree(LOOKS_SIGHT(), feelBlockOf(["guess"]), POCKET_1_S7_OUTS), "P22", P22_GUESS],
    ["his feel for the tackle box", () => tree(none, feelBlockOf(["boxFeel", "hemmed"])), "P22", P22_BOX],
    ["the hemmed-in pick", () => tree(none, feelBlockOf(["hemmed"])), "P24", P24_HEMMED],
    ["the hemmed-in pick and the grounding call", () => tree(none, feelBlockOf(["hemmed", "grounding"])), "P23", P23_CALL],
    ["J1's looks, the blocked catcher unseen", () => tree(LOOKS_SIGHT(), undefined, POCKET_1_S7_OUTS), "P13", P13_REGISTRATION("LOOKS")],
    ["J1's looks, the blocked catcher unseen, P21 withheld", () => tree(LOOKS_SIGHT(), undefined, POCKET_1_S7_OUTS), "P21", P21_WORDS],
    ["the design", () => step7Bundle(DESIGN), "P13", P13_REGISTRATION("LOOKS")],
    ["the design, P21 withheld", () => step7Bundle(DESIGN), "P21", P21_WORDS],
    ["J10's one roll, the blocked catcher unseen (P13r first)", j10, "P13r", P13R_ONE_ROLL],
    ["J10's one roll, the blocked catcher unseen (P21r)", j10, "P21r", P21R_ONE_ROLL],
  ];
  /** Every tree the build plays, J10's included (J1: nothing is refused at the build's flags). */
  const gated: [string, () => Tunables, undefined][] = trees.map(([l, m]): [string, () => Tunables, undefined] => [l, m, undefined]);
  const refusalAt = (t: Tunables): string | undefined => step6Refusal(t) ?? step7Refusal(t);

  it("at the lifted flags checkStamp passes every tree, J10's included; withheld, each petition refuses its tree by name", () => {
    for (const [label, make, petition, words] of trees) {
      const t = make();
      expect(refusalAt(t), label).toBeUndefined();
      expect(checkStamp(t, S7, "runBatch"), label).toBe(t);
      const withheld = { [petition]: false } as StampPetitions;
      expect(step6Refusal(t, withheld) ?? step7Refusal(t, withheld), label).toBe(words);
      expect(() => checkStamp(t, S7, "runBatch", withheld), label).toThrow(EngineRulesError);
      expect(() => checkStamp(t, S7, "runBatch", withheld), label).toThrow(`runBatch: ${words}`);
      expect(checkStamp(t, S7, "runBatch", GRANTED), label).toBe(t);
    }
    // With P13 granted and P21 withheld, the design's one tree of the unseen answer waits on P21 alone.
    expect(() => checkStamp(step7Bundle(DESIGN), S7, "w", { P21: false })).toThrow(`w: ${P21_WORDS}`);
    // The order within the gate, from every leaf withheld, granting one petition at a time: P13's leaves, then P14's, P15's, P22's, P24's and P23's.
    const design = step7Bundle(DESIGN);
    const W = { P13: false, P14: false, P15: false, P22: false, P23: false, P24: false } as const;
    const order: [Partial<Record<(typeof STEP7_LEAF_PETITION_NAMES)[number], boolean>>, string | undefined][] = [
      [W, P13_REGISTRATION("LOOKS")],
      [{ ...W, P13: true }, P14_SLIDE],
      [{ ...W, P13: true, P14: true }, P15_SIDESTEP],
      [{ ...W, P13: true, P14: true, P15: true }, P22_GUESS],
      [{ ...W, P13: true, P14: true, P15: true, P22: true }, P24_HEMMED],
      [{ ...W, P13: true, P14: true, P15: true, P22: true, P24: true }, P23_CALL],
      [{ ...W, P13: true, P14: true, P15: true, P22: true, P24: true, P23: true }, undefined],
    ];
    for (const [petitions, words] of order) expect(step7Refusal(design, petitions), JSON.stringify(petitions)).toBe(words);
  });

  it("J10's one roll plays at the lifted flags; a tree withholding P13r or P21r (a test's explicit false) is refused by name, P13 first, then P13r, then P21r, with \"before any game\" (the engine pins its own words in its own test)", () => {
    // The two flags are true in this build (the owner's typed yes of 2026-12-16T22:06:51Z; J1).
    expect([P13R_IN_CONTRACTS, P21R_IN_CONTRACTS]).toEqual([true, true]);
    expect(step7Refusal(j10())).toBeUndefined();
    // P13 first (with P13 out the words stay P13's), then P13r, then P21r, then none.
    expect(step7Refusal(j10(), { P13: false })).toBe(P13_REGISTRATION("ONE_ROLL"));
    expect(step7Refusal(j10(), { P13: false, P13r: false, P21r: false })).toBe(P13_REGISTRATION("ONE_ROLL"));
    expect(step7Refusal(j10(), { P13r: false, P21r: false })).toBe(P13R_ONE_ROLL);
    expect(step7Refusal(j10(), { P13r: false })).toBe(P13R_ONE_ROLL);
    expect(step7Refusal(j10(), { P21r: false })).toBe(P21R_ONE_ROLL);
    expect(step7Refusal(j10(), { P13r: true, P21r: true })).toBeUndefined();
    // checkStamp reads step 6's P21 first, then these; each one named while it is withheld.
    expect(() => checkStamp(j10(), S7, "w", { P13r: false })).toThrow(`w: ${P13R_ONE_ROLL}`);
    expect(() => checkStamp(j10(), S7, "w", { P21r: false })).toThrow(`w: ${P21R_ONE_ROLL}`);
    expect(() => checkStamp(j10(), S7, "w", { P13r: false, P21r: false })).toThrow(`w: ${P13R_ONE_ROLL}`);
    expect(() => checkStamp(j10(), S7, "w", { ...GRANTED, P13r: false })).toThrow(`w: ${P13R_ONE_ROLL}`);
    expect(() => checkStamp(j10(), S7, "w", { ...GRANTED, P21r: false })).toThrow(`w: ${P21R_ONE_ROLL}`);
    expect(() => checkStamp(j10(), S7, "w", { P21: false })).toThrow(`w: ${P21_WORDS}`);
    expect(checkStamp(j10(), S7, "w", GRANTED)).toBeDefined();
    expect(checkStamp(j10(), S7, "w")).toBeDefined();
    expect(step6Refusal(j10())).toBeUndefined();
    // A registration of LOOKS (J1) and the design wait on neither.
    expect(step7Refusal(tree(LOOKS_SIGHT(), undefined, POCKET_1_S7_OUTS), { P13r: false, P21r: false })).toBeUndefined();
    expect(step7Refusal(step7Bundle(DESIGN), { ...STEP7_LEAF_PETITIONS_GRANTED, P13r: false, P21r: false })).toBeUndefined();
  });

  it("waits on none for a registration of FIRST_LOOK alone, D15's tie, the step-up sizing, the signs, a block with no part, the feel at the truth and the grounding count, even with every leaf withheld", () => {
    const free: [string, Tunables][] = [
      ["FIRST_LOOK alone", tree(sightBlockOf(["registration"], FIRST_LOOK))],
      ["D15's tie", tree(sightBlockOf(["tieBreak"]))],
      ["J5's step-up sizing", tree(sightBlockOf(["stepUpSizing"]))],
      ["J7's signs", tree(sightBlockOf(["signs"]))],
      ["no part and the feel at the truth (P-18c's)", tree(none, feelBlockOf([]))],
    ];
    const W = { P13: false, P14: false, P15: false, P22: false, P23: false, P24: false } as const;
    for (const [label, t] of free) {
      expect(step7Refusal(t), label).toBeUndefined();
      expect(step7Refusal(t, W), label).toBeUndefined();
      expect(checkStamp(t, S7, "w"), label).toBe(t);
    }
    // The grounding count waits on no petition of its own; the call waits on P23.
    const count = tree(none, feelBlockOf(["hemmed", "grounding"], { ...RECOMMENDED_FEEL_OPTIONS, grounding: "COUNT" }));
    expect(step7Refusal(count, { P23: false })).toBeUndefined();
    expect(step7Refusal(tree(none, feelBlockOf(["hemmed", "grounding"])), { P23: false })).toBe(P23_CALL);
  });

  it("refuses every reader of pocketFeel while the registry has no pocketFeel rating (P19), and none while it has one", () => {
    const noPocketFeel: AttributeRegistry = {
      ...ATTRIBUTE_REGISTRY_V1,
      attributes: Object.fromEntries(Object.entries(ATTRIBUTE_REGISTRY_V1.attributes).filter(([id]) => id !== POCKET_FEEL_ID)) as AttributeRegistry["attributes"],
    };
    const all = step7Bundle(DESIGN);
    expect(step7Refusal(all, STEP7_LEAF_PETITIONS_GRANTED, noPocketFeel)).toBe(
      "his guess from pocketFeel (pocket.feel.guess POCKET_FEEL) and the tackle-box answer pocketFeel (pocket.feel.boxRating POCKET_FEEL) and the hemmed-in pick (pocket.feel.hemmed), whose LANE reads pocketFeel " +
        "are refused before any game while the attribute registry has no pocketFeel rating (petition P19)",
    );
    const twoJudgments = step7Bundle(step7DesignBlocks(TEST_TARGETS, { ...RECOMMENDED_FEEL_OPTIONS, tackleBox: "TWO_JUDGMENTS" }));
    expect(step7Refusal(twoJudgments, STEP7_LEAF_PETITIONS_GRANTED, noPocketFeel)).toBe(
      "his guess from pocketFeel (pocket.feel.guess POCKET_FEEL) and the hemmed-in pick (pocket.feel.hemmed), whose LANE reads pocketFeel are refused before any game while the attribute registry has no pocketFeel rating (petition P19)",
    );
    expect(step7Refusal(tree(none, feelBlockOf(["guess"])), STEP7_LEAF_PETITIONS_GRANTED, noPocketFeel)).toBe(
      "his guess from pocketFeel (pocket.feel.guess POCKET_FEEL) is refused before any game while the attribute registry has no pocketFeel rating (petition P19)",
    );
    expect(step7Refusal(tree(none, feelBlockOf([])), STEP7_LEAF_PETITIONS_GRANTED, noPocketFeel)).toBeUndefined();
    expect(step7Refusal(all, STEP7_LEAF_PETITIONS_GRANTED)).toBeUndefined();
  });

  it("the engine plays every tree the build passes through its barrel, J10's one roll included; runOneGame the same", () => {
    for (const [label, make, words] of gated) {
      expect(words, label).toBeUndefined();
      expect(refusalOf(() => playThroughEngine(make())), label).toBeUndefined();
    }
    expect(() => playThroughRunOneGame(step7Bundle(DESIGN))).not.toThrow();
    expect(() => playThroughRunOneGame(trees[0]![1]())).not.toThrow();
    expect(() => playThroughRunOneGame(j10())).not.toThrow();
  }, 300_000);

  it("the engine still refuses his guess with no look to register a man, by name, a design refusal no petition lifts (calibration's gate does not restate it: the engine refuses at the first pass play)", () => {
    for (const sight of [none, sightBlockOf(["registration"], FIRST_LOOK)]) {
      const t = tree(sight, feelBlockOf(["guess"]));
      expect(refusalAt(t)).toBeUndefined();
      const e = thrown(() => playThroughEngine(t));
      expect(e.name).toBe("Step7PartNotBuiltError");
      expect(e.message).toContain("his guess without the looks (pocket.feel.guess POCKET_FEEL with ");
    }
  }, 120_000);

  it("the engine and calibration give each gated tree the same first refusal at their own flags, or both play it", () => {
    // Each package at its own flags, with no flag's value named here: calibration's first refusal
    // (step 6's gate, then step 7's) against the engine's through its barrel (`simulateGame`) and
    // `runOneGame`'s. A flag that differs between the packages shows as a refusal in one of them; no
    // engine source is read (ADR-012, plan 3.2). At the lifted state every tree is played in both,
    // J10's one roll included (P13r and P21r are in contracts, and both packages' flags are true).
    for (const [label, make] of gated) {
      const t = make();
      const ours = refusalAt(t);
      const engine = refusalOf(() => playThroughEngine(t));
      const run = refusalOf(() => playThroughRunOneGame(t));
      if (ours === undefined) {
        expect(engine, `${label}: calibration passes it, so the engine plays it`).toBeUndefined();
        expect(run, `${label}: calibration passes it, so runOneGame plays it`).toBeUndefined();
      } else {
        expect(engine, label).toEqual({ name: "PocketRulesError", message: `@ff/engine: ${engineWordsOf(ours)}` });
        expect(run, label).toEqual({ name: "EngineRulesError", message: `runOneGame: ${ours}` });
      }
    }
  }, 300_000);
});

describe("the flags (plan §1.2, §10.1 item 5; ruling F): calibration's eight (the six and the one roll's P13r and P21r), read from its own rules.ts: the six true since the lift, the one roll's two true since the owner's yes of 2026-12-16", () => {
  // Calibration reads only its own rules.ts. The engine pins its flags in its own test
  // (packages/engine/test/pocketRulesStep7.test.ts), and the barrel plays tie them by behavior (the gate's
  // describe above: each gated tree's first refusal is the same in both packages at their own flags, or
  // both play it). No calibration test reads engine source (ADR-012, plan 3.2).
  type Name = (typeof STEP7_LEAF_PETITION_NAMES)[number] | (typeof STEP7_ONE_ROLL_PETITION_NAMES)[number];
  const ours: Readonly<Record<Name, boolean>> = {
    P13: P13_IN_CONTRACTS,
    P14: P14_IN_CONTRACTS,
    P15: P15_IN_CONTRACTS,
    P22: P22_IN_CONTRACTS,
    P23: P23_IN_CONTRACTS,
    P24: P24_IN_CONTRACTS,
    P13r: P13R_IN_CONTRACTS,
    P21r: P21R_IN_CONTRACTS,
  };
  /** The build's state at the lift: the six are lifted (their text is in contracts since 3dfccc1 and 995805a); the one roll's two are lifted too (P13r and P21r in contracts at a64ce5d and eef0716, flags true at 5e04669). */
  const BUILD: Readonly<Record<Name, boolean>> = { P13: true, P14: true, P15: true, P22: true, P23: true, P24: true, P13r: true, P21r: true };
  const EIGHT: readonly Name[] = [...STEP7_LEAF_PETITION_NAMES, ...STEP7_ONE_ROLL_PETITION_NAMES];

  it("each is declared once as a literal in calibration's rules.ts, the eight true", () => {
    const ownSource = readFileSync(fileURLToPath(new URL("../src/pocket/rules.ts", import.meta.url)), "utf8");
    expect([...STEP7_LEAF_PETITION_NAMES]).toEqual(["P13", "P14", "P15", "P22", "P23", "P24"]);
    expect([...STEP7_ONE_ROLL_PETITION_NAMES]).toEqual(["P13r", "P21r"]);
    for (const name of EIGHT) {
      // The constant's name is the petition's upper-cased: P13r's is P13R_IN_CONTRACTS.
      const declared = (src: string): string[] => [...src.matchAll(new RegExp(`^export const ${name.toUpperCase()}_IN_CONTRACTS = (true|false);$`, "gm"))].map((x) => x[1]!);
      expect(declared(ownSource), `calibration declares ${name}_IN_CONTRACTS once, as a literal`).toHaveLength(1);
      expect(String(ours[name])).toBe(declared(ownSource)[0]);
      // The build's state, not a rule: all eight lifted.
      expect(ours[name], name).toBe(BUILD[name]);
    }
  });

  it("step7LeafPetitionsUnder reads them (or a test's own set); the step-7 gate's step7PetitionsUnder reads them with P21", () => {
    expect(step7LeafPetitionsUnder()).toEqual(ours);
    expect(step7LeafPetitionsUnder()).toEqual(BUILD);
    expect(step7LeafPetitionsUnder({ P14: false })).toEqual({ ...BUILD, P14: false });
    expect(step7LeafPetitionsUnder({ P13r: false })).toEqual({ ...BUILD, P13r: false });
    expect(Object.keys(STEP7_LEAF_PETITIONS_GRANTED)).toEqual(EIGHT);
    expect(step7LeafPetitionsUnder(STEP7_LEAF_PETITIONS_GRANTED)).toEqual(STEP7_LEAF_PETITIONS_GRANTED);
    expect(Object.isFrozen(step7LeafPetitionsUnder())).toBe(true);
    // The gate's reader (step7.ts) reads the six with P21; the one roll's two are the arms' and checkStamp's (ruling F), not the gate's list.
    const { P13r: _p13r, P21r: _p21r, ...six } = BUILD;
    expect(step7PetitionsUnder()).toEqual({ ...six, P21: true });
    expect(step7PetitionsUnder({ P22: false })).toEqual({ ...six, P21: true, P22: false });
  });
});
