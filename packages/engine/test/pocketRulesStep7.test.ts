/**
 * ADR-089 step 7: the switch learns the sight and feel blocks (`sim/pocketRules.ts`; step-7 plan
 * §1.2, §1.3, §10.1 item 5). The blocks parse and gate here; the parts' behavior is tested in each
 * part's own file (2.1's looks in `pocketSight.test.ts`), and a play carrying a part not built yet
 * is refused when it starts (`sim/sight.ts`, `assertStep7Built`).
 *
 * 1. Absent from DEFAULT_TUNABLES, not even as `undefined` keys, and from every bundle of steps 1 to
 *    6, each of which reads `sight` and `feel` undefined, alike with step 7's petitions or without.
 * 2. The petitions: P13, P14, P15, P22, P23 and P24 are false beside P21 and the one roll's P13r and
 *    P21r (ruling F), all false, each declared once as a literal; a set that leaves them out reads them
 *    as those constants.
 * 3. The refusals by kind, each named: under legacy (`playsLegacyRules` false for a tree carrying
 *    either block), on kind T (`playsTodaysLine` false too), on shape L, on shape S without the push
 *    window, without the stamp; the feel block without the sight block; either without the outs
 *    block. A play handed a refused tree throws before any event.
 * 4. The gate (`step7Gate`), per leaf: each gated leaf refused by its own petition, every other
 *    granted, before the first die; the ungated leaves read under the build's own petitions (P-18c's
 *    tree among them); the registry check on pocketFeel both ways, with a registry stand-in.
 * 5. The dials: a key either block does not have, each leaf outside its registration, each admitted
 *    leaf, the alarm's tables, every appeal as an `appealFrom` spec, the fixed values, the feel
 *    block's leaves that are present exactly when another is, and the hemmed-in pick.
 * 6. The refusals across blocks: the blocked catcher's seen both ways, and the contact choice without
 *    the contact block or under CONTEST_BEFORE_THROW.
 * 7. The log: each stand-in refused by name without a recorder, recorded where the stream will carry
 *    it with one, in the petitions' key order; the recorder reaches the play's log through
 *    `simulatePassPlayWith`'s `under`: granted, J1's looks reach it, and a play whose every look
 *    registers him EARLY is the play without the block (2.2's readers move the stream only through a
 *    man he has not registered or registered LATE; the block's base with the pocketAwareness trait's
 *    budget term at 0, as the looks leave it out since 2.8), J0 plays since 2.8, JF1 (J0 with his
 *    guess) since 2.12, its `:feel` CHECKs in its recorder, and JF since 2.15, its grounding call
 *    built (`pocketGrounding.test.ts`; his feel for the tackle box is built since
 *    2.13 and read only at the hemmed-in pick, built since 2.14), and the all-off tree is the step-6
 *    tree.
 * 8. The stand-in types are the petitions' text, so the lift is a type swap (type-level, `tsc` runs
 *    here).
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { ATTRIBUTE_REGISTRY_V1, attrId } from "@ff/contracts";
import type { AttributeRegistry, CheckKind, PlayerId, QbDecisionChoice, RollDetail } from "@ff/contracts";
import { simulatePassPlay } from "../src/index.js";
import {
  BOX_FEEL_KIND,
  POCKET_FEEL_KIND,
  POCKET_SENSE_KIND,
  PlayEventLog,
  boxFeelPayload,
  pocketFeelPayload,
  pocketSensePayload,
} from "../src/events.js";
import type {
  BoxFeelBand,
  BoxFeelEmission,
  PocketFeelBand,
  PocketFeelEmission,
  PocketSenseBand,
  PocketSenseEmission,
} from "../src/events.js";
import { simulatePassPlayWith } from "../src/sim/passPlay.js";
import { Step7PartNotBuiltError } from "../src/sim/sight.js";
import {
  P13_IN_CONTRACTS,
  P14_IN_CONTRACTS,
  P15_IN_CONTRACTS,
  P21_IN_CONTRACTS,
  P22_IN_CONTRACTS,
  P23_IN_CONTRACTS,
  P24_IN_CONTRACTS,
  P13R_IN_CONTRACTS,
  P21R_IN_CONTRACTS,
  PocketRulesError,
  playsLegacyRules,
  playsTodaysLine,
  pocketRulesOf,
  pocketRulesUnder,
  step7Gate,
} from "../src/sim/pocketRules.js";
import type { ContractPetitions, PocketRules } from "../src/sim/pocketRules.js";
import { STEP7_ON_L_BUILT } from "../src/sim/pocketRules.js";
import { DEFAULT_TUNABLES } from "../src/tunables.js";
import type { FeelTunables, SightTunables, Tunables } from "../src/tunables.js";
import { buildScenario } from "./fixtures.js";
import { APPROACH_CARD, BEAT_CLOCK_WITH_WINDOW, L5_TUNABLES, RULE_SETS, SW_TUNABLES, S_TUNABLES, buildBullRushScenario, stamp, withBlocks } from "./pocketTunables.js";
import { CONTACT_FILED, GRANTED, S4C_TUNABLES, S4L_TUNABLES, S4M_TUNABLES, S4S_TUNABLES, S4_TUNABLES, T_TUNABLES, withStep4 } from "./step4Fixtures.js";
import { S5L_TUNABLES, S5S_TUNABLES, S5_TUNABLES, restampS5 } from "./step5Fixtures.js";
import { GRANTED_S6, OUTS_FILED, S6L_TUNABLES, S6S_TUNABLES, S6_TUNABLES, withOuts } from "./step6Fixtures.js";
import {
  ALARM_TABLES_FILED,
  ALARM_TABLES_J2,
  ALL_OFF_S7_TUNABLES,
  CONTACT_CHOICE_FILED,
  FEEL_CURVE,
  FEEL_FILED,
  FEEL_TRUTH,
  FIRST_LOOK,
  GRANTED_S7,
  HEMMED_FILED,
  J0_TUNABLES,
  J10_H0_TUNABLES,
  ALL_OFF_S7L_TUNABLES,
  GRANTED_S7_L,
  J0L_TUNABLES,
  JFL_TUNABLES,
  J10_TUNABLES,
  S7LW_TUNABLES,
  J1_TUNABLES,
  JF1_TUNABLES,
  JF_TUNABLES,
  LOOKS_FILED,
  ONE_ROLL_FILED,
  OUTS_UNSEEN,
  S7W_TUNABLES,
  S7_TUNABLES,
  SIDESTEP_FILED,
  SIGHT_FILED,
  SIGHT_J10,
  SLIDE_FILED,
  appeal,
  playS7,
  withDeclaredAlignments,
  withPushWindow,
  withStep7,
  withoutTraitBudget,
} from "./step7Fixtures.js";
import type { QbDecisionRecordS7, Step7Choice } from "./step7Fixtures.js";

const OLDER_SETS: readonly { readonly name: string; readonly tunables: Tunables }[] = [
  ...RULE_SETS,
  { name: "S4", tunables: S4_TUNABLES },
  { name: "S4S", tunables: S4S_TUNABLES },
  { name: "S4L", tunables: S4L_TUNABLES },
  { name: "S4C", tunables: S4C_TUNABLES },
  { name: "S4M", tunables: S4M_TUNABLES },
  { name: "T", tunables: T_TUNABLES },
  { name: "S5", tunables: S5_TUNABLES },
  { name: "S5S", tunables: S5S_TUNABLES },
  { name: "S5L", tunables: S5L_TUNABLES },
  { name: "S6", tunables: S6_TUNABLES },
  { name: "S6S", tunables: S6S_TUNABLES },
  { name: "S6L", tunables: S6L_TUNABLES },
];

const SIGHT_BLOCK = "the sight block (pocket.sight)";
const FEEL_BLOCK = "the feel block (pocket.feel)";
const ON_SHAPE_S_ONLY = "it is read on shape S with its push window only";

/** A step-7 gate refusal, as `step7Gate` words it. */
const gate = (what: string, petition: string, why: string): string => `@ff/engine: ${what} is refused until petition ${petition} is lifted: ${why}`;
const LOOKS_GATE = gate("the registration LOOKS (pocket.sight.registration)", "P13", "each look is a pocket_sense CHECK, the kind P13 adds");
const ONE_ROLL_GATE = gate("the registration ONE_ROLL (pocket.sight.registration)", "P13", "each look is a pocket_sense CHECK, the kind P13 adds");
const ALARM_GATE = gate("the alarm (pocket.sight.alarm)", "P13", "its pick is a pocket_movement CHECK on :alarm, a label P13's roll accounting writes");
const CONTACT_CHOICE_GATE = gate("the contact choice (pocket.sight.contactChoice)", "P13", "its pick is a pocket_movement CHECK on :contact, a label P13's roll accounting writes");
const SLIDE_GATE = gate("the slide (pocket.sight.slide)", "P14", "it writes QB_DECISION SLIDE_POCKET, the choice P14 adds");
const SIDESTEP_GATE = gate(
  "the sidestep (pocket.sight.sidestep)",
  "P15",
  "it writes QB_DECISION SIDESTEP, the choice P15 adds, and the :dodge contest, which arrival_contest's doc keeps for it",
);
const GUESS_GATE = gate("his guess from pocketFeel (pocket.feel.guess POCKET_FEEL)", "P22", "each guess is a pocket_feel CHECK, a kind P22 adds");
const BOX_FEEL_GATE = gate("his feel for the tackle box (pocket.feel.boxFeel FEEL)", "P22", "it is a box_feel CHECK, a kind P22 adds");
const HEMMED_GATE = gate("the hemmed-in pick (pocket.feel.hemmed)", "P24", "its drill, its throwaway's cause and its CHECK's rollRef are P24's doc text");
const GROUNDING_GATE = gate(
  "the grounding call (pocket.feel.grounding CALL)",
  "P23",
  "its FOUL, the officials' roll, the PENALTY_OPTION and the PENALTY name a CHECK that is not a penalty_check, which their rollRef docs allow only with P23",
);
const P21_GATE =
  "@ff/engine: pocket.outs.caughtSeen UNSEEN_IF_UNREGISTERED is refused until petition P21 is lifted: its QB_HIT.seen false on a catch from a block is P21's doc text";

function refusalUnder(tunables: Tunables, petitions: ContractPetitions | undefined = undefined): string {
  try {
    if (petitions === undefined) pocketRulesOf(tunables);
    else pocketRulesUnder(tunables, petitions);
  } catch (e) {
    expect(e).toBeInstanceOf(PocketRulesError);
    expect((e as Error).message.startsWith("@ff/engine: ")).toBe(true);
    return (e as Error).message;
  }
  throw new Error("expected a PocketRulesError");
}

function gateRefusal(sight: SightTunables | undefined, feel: FeelTunables | undefined, petitions: ContractPetitions, registry?: AttributeRegistry): string {
  try {
    step7Gate(sight, feel, petitions, registry);
  } catch (e) {
    expect(e).toBeInstanceOf(PocketRulesError);
    return (e as Error).message;
  }
  throw new Error("expected a PocketRulesError");
}

/** Step 6's granted set with every one of step 7's granted petitions given false: the build before the lift. */
const WITHHELD_S7: ContractPetitions = Object.freeze({ ...GRANTED_S6, P13: false, P14: false, P15: false, P22: false, P23: false, P24: false });

/** Shape S with its push window: the rules a granted tree reads. */
function shapeS(tunables: Tunables, petitions: ContractPetitions = GRANTED_S7): Extract<PocketRules, { readonly kind: "S" }> {
  const r = pocketRulesUnder(tunables, petitions);
  if (r.kind !== "S") throw new Error(`not S: ${r.kind}`);
  return r;
}

/** `S7W_TUNABLES` with step 6's blocked catcher unseen when unregistered, as a tree with a registration that rolls (LOOKS or ONE_ROLL) needs (ruling G). */
const S7W_UNSEEN = withOuts(S7W_TUNABLES, OUTS_UNSEEN);
/** A sight block on `S7W_TUNABLES`, the outs block's `caughtSeen` the one its registration needs. */
const sightTree = (sight: unknown): Tunables => {
  const kind = (sight as SightTunables | undefined)?.registration?.kind;
  return withStep7(kind === "LOOKS" || kind === "ONE_ROLL" ? S7W_UNSEEN : S7W_TUNABLES, { sight });
};
/** A feel block on `S7W_TUNABLES` beside an empty sight block. */
const feelTree = (feel: unknown): Tunables => withStep7(S7W_TUNABLES, { sight: {}, feel });

describe("ADR-089 step 7: the sight and feel blocks are absent by default", () => {
  it("DEFAULT_TUNABLES has no pocket.sight or pocket.feel, not even as an undefined key, and legacy stays the bare LEGACY", () => {
    for (const key of ["sight", "feel"]) {
      expect(key in DEFAULT_TUNABLES.pocket, key).toBe(false);
      expect(Object.prototype.hasOwnProperty.call(DEFAULT_TUNABLES.pocket, key), key).toBe(false);
    }
    expect(pocketRulesOf(DEFAULT_TUNABLES)).toEqual({ kind: "LEGACY" });
    expect(Object.keys(pocketRulesOf(DEFAULT_TUNABLES))).toEqual(["kind"]);
    expect(playsLegacyRules(DEFAULT_TUNABLES)).toBe(true);
    expect(playsTodaysLine(DEFAULT_TUNABLES)).toBe(true);
  });

  it("no bundle of steps 1 to 6 carries either key, each reads sight and feel undefined, and each reads alike with step 7's petitions granted or not", () => {
    for (const { name, tunables } of OLDER_SETS) {
      expect("sight" in tunables.pocket, name).toBe(false);
      expect("feel" in tunables.pocket, name).toBe(false);
      const r = pocketRulesUnder(tunables, GRANTED_S7);
      expect(pocketRulesUnder(tunables, GRANTED_S6), name).toEqual(r);
      expect(pocketRulesOf(tunables), name).toEqual(r);
      if (r.kind === "LEGACY") {
        expect(name).toBe("legacy");
        continue;
      }
      expect("sight" in r && "feel" in r, name).toBe(true);
      expect(r.sight, name).toBeUndefined();
      expect(r.feel, name).toBeUndefined();
    }
  });
});

describe("ADR-089 step 7: the granted petitions are lifted and the one roll's are withheld, each read per leaf", () => {
  it("P13, P14, P15, P22, P23, P24 and P21 are true, each declared once as a literal; the one roll's P13r and P21r (ruling F) are lifted too (owner's yes 2026-12-16)", () => {
    expect([P13_IN_CONTRACTS, P14_IN_CONTRACTS, P15_IN_CONTRACTS, P22_IN_CONTRACTS, P23_IN_CONTRACTS, P24_IN_CONTRACTS, P21_IN_CONTRACTS, P13R_IN_CONTRACTS, P21R_IN_CONTRACTS]).toEqual([
      true,
      true,
      true,
      true,
      true,
      true,
      true,
      true,
      true,
    ]);
    const source = readFileSync(fileURLToPath(new URL("../src/sim/pocketRules.ts", import.meta.url)), "utf8");
    for (const name of ["P13", "P14", "P15", "P22", "P23", "P24", "P21", "P13R", "P21R"]) {
      const declared = [...source.matchAll(new RegExp(`^export const ${name}_IN_CONTRACTS = (true|false);$`, "gm"))].map((x) => x[1]);
      expect(declared, name).toEqual(["true"]);
    }
  });

  it("ruling F: a ONE_ROLL registration waits on P13, then on the one roll's doc-only P13r, then on P21r, each withheld alone refusing it by name before any event; LOOKS and FIRST_LOOK reach neither", () => {
    const tree = sightTree({ registration: ONE_ROLL_FILED });
    const P13R_GATE = gate(
      "the registration ONE_ROLL (pocket.sight.registration)",
      "P13r",
      "its pocket_sense CHECK is the one roll at its own target, banded by its margin alone with no time term, which P13's words for the kind (one look a tick) do not describe yet",
    );
    const P21R_GATE = gate(
      "the registration ONE_ROLL (pocket.sight.registration)",
      "P21r",
      "a live man the one roll has not registered is unseen at his hit, which QB_HIT.seen's doc with P21 allows only under sight by looks",
    );
    // Each withheld alone, every other granted.
    expect(refusalUnder(tree, { ...GRANTED_S7, P13: false })).toBe(ONE_ROLL_GATE);
    expect(refusalUnder(tree, { ...GRANTED_S7, P13r: false })).toBe(P13R_GATE);
    expect(refusalUnder(tree, { ...GRANTED_S7, P21r: false })).toBe(P21R_GATE);
    // Left out, each reads as its constant (true since the lift): the tree is read; given false it is refused, in the same order.
    const { P13r: _p13r, ...withoutP13r } = GRANTED_S7;
    const { P21r: _p21r, ...withoutP21r } = GRANTED_S7;
    expect(shapeS(tree, withoutP13r).sight?.registration).toBe(ONE_ROLL_FILED);
    expect(shapeS(tree, withoutP21r).sight?.registration).toBe(ONE_ROLL_FILED);
    // The order: P13 out, P13's words; P13 in and P13r out, P13r's; both in and P21r out, P21r's.
    expect(refusalUnder(tree, { ...GRANTED_S7, P13: false, P13r: false, P21r: false })).toBe(ONE_ROLL_GATE);
    expect(refusalUnder(tree, { ...GRANTED_S7, P13r: false, P21r: false })).toBe(P13R_GATE);
    // Right after P13's check, before the later leaves: on J10's whole block, with the slide's and the sidestep's petitions out too, P13r's words, then P21r's.
    expect(refusalUnder(J10_TUNABLES, { ...GRANTED_S7, P13r: false, P14: false, P15: false })).toBe(P13R_GATE);
    expect(refusalUnder(J10_TUNABLES, { ...GRANTED_S7, P21r: false, P14: false, P15: false })).toBe(P21R_GATE);
    // Under the build's own petitions every one is lifted (P13r and P21r with the owner's yes of 2026-12-16): the tree is read and played.
    expect(shapeS(tree).sight?.registration).toBe(ONE_ROLL_FILED);
    expect(pocketRulesOf(J10_TUNABLES).kind).toBe("S");
    {
      const { state, calls } = buildScenario();
      expect(() => simulatePassPlay(state, withDeclaredAlignments(state, calls, J10_TUNABLES), "one-roll-build", J10_TUNABLES)).not.toThrow();
    }
    // LOOKS and FIRST_LOOK reach neither: with both out they are read.
    for (const registration of [LOOKS_FILED, FIRST_LOOK]) {
      expect(shapeS(sightTree({ registration }), { ...GRANTED_S7, P13r: false, P21r: false }).sight?.registration).toBe(registration);
    }
    // A play withholding P13r alone is refused before any event, its recorder untouched.
    const { state, calls } = buildScenario();
    expect(() =>
      simulatePassPlayWith(state, withDeclaredAlignments(state, calls, J10_TUNABLES), "one-roll-p13r", J10_TUNABLES, { petitions: { ...GRANTED_S7, P13r: false } }),
    ).toThrow(P13R_GATE.slice("@ff/engine: ".length));
  });

  it("a set that leaves step 7's petitions out reads them as their constants (true): step 6's granted set reads every gated leaf but ONE_ROLL's; one that gives them false refuses each by its own petition", () => {
    // GRANTED_S6 grants P21 and leaves P13 to P24 out: they read as true, so JF is read.
    expect(shapeS(JF_TUNABLES, GRANTED_S6).feel).toBe(FEEL_FILED);
    expect(shapeS(feelTree(FEEL_FILED), GRANTED_S6).feel).toBe(FEEL_FILED);
    // Given false, the first refusal is the registration's.
    expect(refusalUnder(JF_TUNABLES, WITHHELD_S7)).toBe(LOOKS_GATE);
    expect(refusalUnder(feelTree(FEEL_FILED), WITHHELD_S7)).toBe(GUESS_GATE);
    // The one roll's two read as their constants (true) when a set leaves them out, so ONE_ROLL is read under step 6's set; given false it is refused by name.
    expect(shapeS(J10_TUNABLES, GRANTED_S6).sight).toBe(J10_TUNABLES.pocket.sight);
    expect(refusalUnder(J10_TUNABLES, { ...GRANTED_S6, P13r: false })).toMatch(/petition P13r is lifted/);
    expect(refusalUnder(J10_TUNABLES, { ...GRANTED_S6, P13r: true, P21r: false })).toMatch(/petition P21r is lifted/);
    for (const petition of ["P13", "P14", "P15", "P22", "P23", "P24"] as const) {
      const { [petition]: _left, ...without } = GRANTED_S7;
      expect(Object.keys(without), petition).not.toContain(petition);
    }
  });

  it("under the build's petitions J0 and JF are read; with step 7's withheld they name step 7's petitions in the gate's order as each is granted", () => {
    expect(shapeS(J0_TUNABLES, GRANTED_S6).sight).toBe(SIGHT_FILED);
    expect(pocketRulesOf(J0_TUNABLES).kind).toBe("S");
    expect(pocketRulesOf(JF_TUNABLES).kind).toBe("S");
    // Step 6's P21 is still read first when it alone is withheld.
    expect(refusalUnder(J0_TUNABLES, { ...GRANTED_S6, P21: false })).toBe(P21_GATE);
    const order: readonly (readonly [Partial<Record<"P13" | "P14" | "P15" | "P22" | "P23" | "P24", true>>, string])[] = [
      [{}, LOOKS_GATE],
      [{ P13: true }, SLIDE_GATE],
      [{ P13: true, P14: true }, SIDESTEP_GATE],
      [{ P13: true, P14: true, P15: true }, GUESS_GATE],
      [{ P13: true, P14: true, P15: true, P22: true }, HEMMED_GATE],
      [{ P13: true, P14: true, P15: true, P22: true, P24: true }, GROUNDING_GATE],
    ];
    for (const [granted, message] of order) expect(refusalUnder(JF_TUNABLES, { ...WITHHELD_S7, ...granted }), message).toBe(message);
    expect(shapeS(JF_TUNABLES, { ...WITHHELD_S7, P13: true, P14: true, P15: true, P22: true, P24: true, P23: true }).feel).toBe(FEEL_FILED);
    // J0 needs the first half's three alone (and P21).
    expect(shapeS(J0_TUNABLES, { ...WITHHELD_S7, P13: true, P14: true, P15: true }).sight).toBe(SIGHT_FILED);
    // P13's leaves in order: the registration, the alarm, the contact choice.
    const { registration: _r, ...noRegistration } = SIGHT_FILED;
    const { alarm: _a, ...noAlarm } = noRegistration;
    expect(refusalUnder(sightTree(noRegistration), WITHHELD_S7)).toBe(ALARM_GATE);
    expect(refusalUnder(sightTree(noAlarm), WITHHELD_S7)).toBe(CONTACT_CHOICE_GATE);
  });
});

describe("ADR-089 step 7: refused on every shape but S with its push window, and without the stamp, never ignored", () => {
  it("under legacy: playsLegacyRules is false for a tree carrying either block, and pocketRulesOf refuses it by name", () => {
    const noClock = (block: string): string =>
      `@ff/engine: ${block} without a block clock (passRush.beatClock or passRush.repClock); it is a pocket-1 rule, read on shape S with its push window only`;
    for (const [blocks, named] of [
      [{ sight: SIGHT_FILED }, SIGHT_BLOCK],
      [{ sight: {} }, SIGHT_BLOCK],
      [{ feel: FEEL_TRUTH }, FEEL_BLOCK],
      [{ sight: {}, feel: FEEL_FILED }, SIGHT_BLOCK],
    ] as const) {
      const legacy = withStep7(DEFAULT_TUNABLES, blocks);
      expect(playsLegacyRules(legacy)).toBe(false);
      expect(playsTodaysLine(legacy)).toBe(false);
      for (const petitions of [undefined, GRANTED_S7]) expect(refusalUnder(legacy, petitions)).toBe(noClock(named));
      // A stamp does not make it a legacy rule either.
      expect(refusalUnder({ ...legacy, engineRules: stamp("fnv1a:7f700009", "pocket-1.s7") })).toBe(noClock(named));
    }
  });

  it("on kind T: playsTodaysLine is false and pocketRulesOf refuses it by name; kind T itself reads both undefined", () => {
    for (const [blocks, named] of [
      [{ sight: {} }, SIGHT_BLOCK],
      [{ feel: FEEL_TRUTH }, FEEL_BLOCK],
    ] as const) {
      const t = withStep7(T_TUNABLES, blocks);
      expect(playsTodaysLine(T_TUNABLES)).toBe(true);
      expect(playsTodaysLine(t)).toBe(false);
      expect(playsLegacyRules(t)).toBe(false);
      for (const petitions of [undefined, GRANTED_S7]) {
        expect(refusalUnder(t, petitions)).toBe(`@ff/engine: ${named} on today's line plus contact (kind T), which has no block clock; ${ON_SHAPE_S_ONLY}`);
      }
    }
    const plain = pocketRulesUnder(T_TUNABLES, GRANTED_S7);
    if (plain.kind !== "T") throw new Error("not T");
    expect([plain.sight, plain.feel]).toEqual([undefined, undefined]);
  });

  it("on shape L: refused by name (no push window there, and a PUSH rusher is a rep that reported BEATEN before it won)", () => {
    const onL = (block: string): string =>
      `@ff/engine: ${block} on shape L (passRush.repClock), which has no push window: a PUSH rusher there is a rep that reported BEATEN before it won; ${ON_SHAPE_S_ONLY}`;
    for (const base of [S6L_TUNABLES, withOuts(S6L_TUNABLES, OUTS_UNSEEN), L5_TUNABLES, S5L_TUNABLES]) {
      for (const petitions of [undefined, GRANTED_S7]) {
        expect(refusalUnder(withStep7(base, { sight: SIGHT_FILED }), petitions)).toBe(onL(SIGHT_BLOCK));
        expect(refusalUnder(withStep7(base, { sight: {} }), petitions)).toBe(onL(SIGHT_BLOCK));
        expect(refusalUnder(withStep7(base, { feel: FEEL_TRUTH }), petitions)).toBe(onL(FEEL_BLOCK));
      }
    }
    const l = pocketRulesUnder(S6L_TUNABLES, GRANTED_S7);
    if (l.kind !== "L") throw new Error("not L");
    expect([l.sight, l.feel]).toEqual([undefined, undefined]);
  });

  it("on shape S without the push window: refused by name", () => {
    const noWindow = (block: string): string => `@ff/engine: ${block} on shape S without the push window (passRush.beatClock.pushWindow); ${ON_SHAPE_S_ONLY}`;
    for (const base of [S6S_TUNABLES, withOuts(S6S_TUNABLES, OUTS_UNSEEN), S_TUNABLES, S5S_TUNABLES]) {
      expect(base.passRush.beatClock?.pushWindow).toBeUndefined();
      for (const petitions of [undefined, GRANTED_S7]) {
        expect(refusalUnder(withStep7(base, { sight: SIGHT_FILED }), petitions)).toBe(noWindow(SIGHT_BLOCK));
        expect(refusalUnder(withStep7(base, { feel: FEEL_TRUTH }), petitions)).toBe(noWindow(FEEL_BLOCK));
      }
    }
    // The same tree with the window is read.
    expect(shapeS(withStep7(withPushWindow(S6S_TUNABLES), { sight: {} })).sight).toEqual({});
  });

  it("without its stamp: refused by name", () => {
    for (const [blocks, named] of [
      [{ sight: {} }, SIGHT_BLOCK],
      [{ feel: FEEL_TRUTH }, FEEL_BLOCK],
    ] as const) {
      const bare = withBlocks(withStep7(DEFAULT_TUNABLES, blocks), { beatClock: BEAT_CLOCK_WITH_WINDOW, approach: APPROACH_CARD });
      expect(refusalUnder(bare, GRANTED_S7)).toBe(`@ff/engine: ${named} without its rules stamp (engineRules { name, overlayDigest })`);
    }
    for (const base of [J0_TUNABLES, JF_TUNABLES, ALL_OFF_S7_TUNABLES]) {
      const unstamped: Tunables = { ...base };
      delete (unstamped as { engineRules?: unknown }).engineRules;
      expect(refusalUnder(unstamped, GRANTED_S7)).toMatch(/without its rules stamp \(engineRules \{ name, overlayDigest \}\)/);
    }
  });

  it("the feel block without the sight block is refused by name: his guess is of a man he has registered", () => {
    const message = `@ff/engine: ${FEEL_BLOCK} without ${SIGHT_BLOCK}: his guess is of a man he has registered, so the second half builds on the first`;
    for (const base of [S7W_TUNABLES, S7_TUNABLES]) {
      for (const feel of [FEEL_TRUTH, FEEL_FILED]) {
        for (const petitions of [undefined, GRANTED_S7]) expect(refusalUnder(withStep7(base, { feel }), petitions)).toBe(message);
      }
    }
  });

  it("either block without the outs block is refused by name: step 7 builds on step 6", () => {
    const message = (blocks: string): string =>
      `@ff/engine: ${blocks} without the outs block (pocket.outs): step 7 builds on step 6 (the contact choice reads the in-pocket throwaway rule, the slide the side he breaks to, and the hemmed-in pick takes the spent case's place)`;
    const noOuts = restampS5(withPushWindow(S5S_TUNABLES), "fnv1a:7f700004", "pocket-1.s7");
    expect(noOuts.pocket.outs).toBeUndefined();
    for (const base of [SW_TUNABLES, noOuts]) {
      for (const petitions of [undefined, GRANTED_S7]) {
        expect(refusalUnder(withStep7(base, { sight: {} }), petitions)).toBe(message(SIGHT_BLOCK));
        expect(refusalUnder(withStep7(base, { sight: SIGHT_FILED }), petitions)).toBe(message(SIGHT_BLOCK));
        expect(refusalUnder(withStep7(base, { sight: {}, feel: FEEL_TRUTH }), petitions)).toBe(message(`${SIGHT_BLOCK} and ${FEEL_BLOCK}`));
      }
    }
  });

  it("a play handed a refused tree throws before any event, and the recorder takes nothing", () => {
    const { state, calls } = buildScenario();
    for (const t of [withStep7(DEFAULT_TUNABLES, { sight: {} }), withStep7(S6L_TUNABLES, { sight: {} }), withStep7(S6S_TUNABLES, { sight: {} }), withStep7(S7W_TUNABLES, { feel: FEEL_TRUTH })]) {
      expect(() => simulatePassPlay(state, calls, "s7-refused", t)).toThrow(PocketRulesError);
      expect(() => simulatePassPlayWith(state, calls, "s7-refused", t, { petitions: GRANTED_S7 })).toThrow(PocketRulesError);
    }
  });
});

describe("ADR-089 step 7: the gate, per leaf, before the first die", () => {
  const GATED: readonly { readonly leaf: string; readonly tunables: Tunables; readonly petition: "P13" | "P14" | "P15" | "P22" | "P23" | "P24"; readonly message: string }[] = [
    { leaf: "registration LOOKS", tunables: sightTree({ registration: LOOKS_FILED }), petition: "P13", message: LOOKS_GATE },
    { leaf: "registration ONE_ROLL", tunables: sightTree({ registration: ONE_ROLL_FILED }), petition: "P13", message: ONE_ROLL_GATE },
    { leaf: "alarm", tunables: sightTree({ registration: FIRST_LOOK, alarm: { tables: ALARM_TABLES_J2 } }), petition: "P13", message: ALARM_GATE },
    { leaf: "contactChoice", tunables: sightTree({ contactChoice: CONTACT_CHOICE_FILED }), petition: "P13", message: CONTACT_CHOICE_GATE },
    { leaf: "slide", tunables: sightTree({ slide: SLIDE_FILED }), petition: "P14", message: SLIDE_GATE },
    { leaf: "sidestep", tunables: sightTree({ sidestep: SIDESTEP_FILED }), petition: "P15", message: SIDESTEP_GATE },
    {
      leaf: "guess POCKET_FEEL",
      tunables: feelTree({ guess: "POCKET_FEEL", guessTick: "TO_THE_TENTH", missSize: FEEL_FILED.missSize, boxFeel: "TRUTH" }),
      petition: "P22",
      message: GUESS_GATE,
    },
    {
      leaf: "boxFeel FEEL",
      tunables: feelTree({ guess: "TRUTH", boxFeel: "FEEL", boxRating: "AWARENESS", boxChance: FEEL_FILED.boxChance, hemmed: HEMMED_FILED }),
      petition: "P22",
      message: BOX_FEEL_GATE,
    },
    { leaf: "hemmed", tunables: feelTree({ guess: "TRUTH", boxFeel: "TRUTH", hemmed: HEMMED_FILED }), petition: "P24", message: HEMMED_GATE },
    { leaf: "grounding CALL", tunables: feelTree({ guess: "TRUTH", boxFeel: "TRUTH", hemmed: HEMMED_FILED, grounding: "CALL" }), petition: "P23", message: GROUNDING_GATE },
  ];

  it("each gated leaf alone is refused by its own petition, every other granted; left out, the petition reads as its constant; granted, the leaf is read", () => {
    for (const { leaf, tunables, petition, message } of GATED) {
      expect(refusalUnder(tunables, { ...GRANTED_S7, [petition]: false }), leaf).toBe(message);
      const { [petition]: _left, ...without } = GRANTED_S7;
      // Left out, the petition reads as its constant: true since the lift, so the leaf is read.
      expect(shapeS(tunables, without).sight, leaf).toBe(tunables.pocket.sight);
      // The build lifts every one of them, the one roll's (P13r, P21r) too: each leaf is read under the build's own petitions.
      expect(pocketRulesOf(tunables).kind, leaf).toBe("S");
      const r = shapeS(tunables);
      expect(r.sight, leaf).toBe(tunables.pocket.sight);
      expect(r.feel, leaf).toBe(tunables.pocket.feel);
    }
  });

  it("a play under a tree the build refuses throws the gate's refusal before any event, its recorder untouched", () => {
    const { state, calls } = buildScenario();
    expect(() => simulatePassPlay(state, withDeclaredAlignments(state, calls, J10_TUNABLES), "s7-gate", J10_TUNABLES)).not.toThrow();
    expect(() => simulatePassPlayWith(state, withDeclaredAlignments(state, calls, J10_TUNABLES), "s7-gate", J10_TUNABLES, { petitions: { ...GRANTED_S7, P13r: false } })).toThrow("until petition P13r is lifted");
    for (const { leaf, tunables, petition, message } of GATED) {
      expect(() => simulatePassPlayWith(state, calls, "s7-gate", tunables, { petitions: { ...GRANTED_S7, [petition]: false } }), leaf).toThrow(
        message.slice("@ff/engine: ".length),
      );
    }
  });

  it("the ungated leaves are read under the build's own petitions: FIRST_LOOK alone, D15's tie, the step-up sizing, the signs and the feel at the truth (P-18c's tree among them)", () => {
    const allOff = pocketRulesOf(ALL_OFF_S7_TUNABLES);
    if (allOff.kind !== "S") throw new Error("not S");
    expect(allOff.sight).toEqual({});
    expect(allOff.sight).toBe(ALL_OFF_S7_TUNABLES.pocket.sight);
    expect(allOff.feel).toBe(FEEL_TRUTH);
    expect(allOff.outs?.caughtSeen).toBe("SEEN");
    const ungated: readonly SightTunables[] = [
      {},
      { registration: FIRST_LOOK },
      { tieBreak: "SLIDE_SIDE_THEN_FIRST_READ" },
      { stepUpSizing: { yardsPerSecond: 7, walk: "ARC_OR_EDGE_NOT_THROUGH" } },
      { signs: { poiseOffHold: true } },
      { registration: FIRST_LOOK, tieBreak: "SLIDE_SIDE_THEN_FIRST_READ", stepUpSizing: { yardsPerSecond: 7, walk: "ARC_OR_EDGE_NOT_THROUGH" }, signs: { poiseOffHold: true } },
    ];
    for (const sight of ungated) {
      const r = pocketRulesOf(withStep7(S7W_TUNABLES, { sight }));
      if (r.kind !== "S") throw new Error("not S");
      expect(r.sight).toBe(sight);
      expect(pocketRulesOf(withStep7(S7W_TUNABLES, { sight, feel: FEEL_TRUTH })).kind).toBe("S");
    }
    // The grounding count needs no P23: with the hemmed-in pick granted (P24), COUNT is read and CALL refused.
    const count = feelTree({ guess: "TRUTH", boxFeel: "TRUTH", hemmed: HEMMED_FILED, grounding: "COUNT" });
    expect(shapeS(count, { ...GRANTED_S7, P23: false }).feel?.grounding).toBe("COUNT");
    expect(shapeS(count, { ...GRANTED_S6, P24: true, P23: false }).feel?.grounding).toBe("COUNT");
    const call = feelTree({ guess: "TRUTH", boxFeel: "TRUTH", hemmed: HEMMED_FILED, grounding: "CALL" });
    expect(refusalUnder(call, { ...GRANTED_S6, P24: true, P23: false })).toBe(GROUNDING_GATE);
  });

  it("step7Gate takes the rules the overlay carries and nothing else: no block, no refusal", () => {
    expect(() => step7Gate(undefined, undefined, { P5: true, P17: true })).not.toThrow();
    expect(() => step7Gate({}, FEEL_TRUTH, { P5: true, P17: true })).not.toThrow();
    expect(gateRefusal(SIGHT_FILED, undefined, { P5: true, P17: true, P13: false })).toBe(LOOKS_GATE);
    // Left out, P13 reads as its constant, true since the lift.
    expect(() => step7Gate(SIGHT_FILED, undefined, { P5: true, P17: true })).not.toThrow();
    expect(() => step7Gate(SIGHT_FILED, FEEL_FILED, GRANTED_S7)).not.toThrow();
  });

  it("the registry check: a leaf that reads pocketFeel is refused, each named, while the registry has no pocketFeel (P19); P19 has landed, so the real registry passes", () => {
    const attributes = Object.fromEntries(Object.entries(ATTRIBUTE_REGISTRY_V1.attributes).filter(([id]) => id !== "pocketFeel"));
    const noPocketFeel: AttributeRegistry = { ...ATTRIBUTE_REGISTRY_V1, attributes };
    expect(Object.prototype.hasOwnProperty.call(ATTRIBUTE_REGISTRY_V1.attributes, "pocketFeel")).toBe(true);
    expect("pocketFeel" in noPocketFeel.attributes).toBe(false);
    const p19 = (readers: string, verb: "is" | "are"): string => `@ff/engine: ${readers} ${verb} refused while the attribute registry has no pocketFeel rating (petition P19)`;
    const guess = "his guess from pocketFeel (pocket.feel.guess POCKET_FEEL)";
    const box = "the tackle-box answer pocketFeel (pocket.feel.boxRating POCKET_FEEL)";
    const hemmed = "the hemmed-in pick (pocket.feel.hemmed), whose LANE reads pocketFeel";
    expect(gateRefusal(SIGHT_FILED, FEEL_FILED, GRANTED_S7, noPocketFeel)).toBe(p19(`${guess} and ${box} and ${hemmed}`, "are"));
    expect(gateRefusal({}, { guess: "POCKET_FEEL", guessTick: "AT_MOST_HALF", missSize: FEEL_CURVE, boxFeel: "TRUTH" }, GRANTED_S7, noPocketFeel)).toBe(p19(guess, "is"));
    // Under two judgments the box feel reads awareness, but the hemmed-in pick's LANE still reads pocketFeel.
    const { guessTick: _t, missSize: _m, ...feelBesidesTheGuess } = FEEL_FILED;
    const twoJudgmentsFeel: FeelTunables = { ...feelBesidesTheGuess, guess: "TRUTH", boxRating: "AWARENESS" };
    expect(gateRefusal({}, twoJudgmentsFeel, GRANTED_S7, noPocketFeel)).toBe(p19(hemmed, "is"));
    // Nothing that reads no pocketFeel is refused: the truth, the first half alone.
    for (const [sight, feel] of [
      [SIGHT_FILED, undefined],
      [SIGHT_FILED, FEEL_TRUTH],
      [{}, FEEL_TRUTH],
    ] as const) {
      expect(() => step7Gate(sight, feel, GRANTED_S7, noPocketFeel)).not.toThrow();
    }
    // The petitions are read before the registry.
    expect(gateRefusal(SIGHT_FILED, FEEL_FILED, { ...GRANTED_S7, P22: false }, noPocketFeel)).toBe(GUESS_GATE);
    // With the real registry (the default) every reader passes.
    for (const registry of [undefined, ATTRIBUTE_REGISTRY_V1]) {
      expect(() => step7Gate(SIGHT_FILED, FEEL_FILED, GRANTED_S7, registry)).not.toThrow();
      expect(() => step7Gate({}, twoJudgmentsFeel, GRANTED_S7, registry)).not.toThrow();
    }
  });

  it("granted, shape S with its push window reads both blocks, the tunables' own objects, in frozen rules; the stamp's name decides nothing", () => {
    const r = shapeS(JF_TUNABLES);
    expect(r.sight).toBe(SIGHT_FILED);
    expect(r.feel).toBe(FEEL_FILED);
    expect(r.outs).toBe(OUTS_UNSEEN);
    expect(Object.isFrozen(r)).toBe(true);
    expect(r.rules).toEqual({ name: "pocket-1.s7", overlayDigest: "fnv1a:7f700002" });
    expect(playsLegacyRules(JF_TUNABLES)).toBe(false);
    expect(playsTodaysLine(JF_TUNABLES)).toBe(false);
    // The design's shape (the s3 bundle with every later block) reads them too.
    const design = withStep7(withOuts(S7_TUNABLES, OUTS_UNSEEN), { sight: SIGHT_FILED, feel: FEEL_FILED });
    expect(shapeS(design).sight).toBe(SIGHT_FILED);
    expect(shapeS(design).feel).toBe(FEEL_FILED);
    // Read under any pocket-1 name: the leaves decide, never the stamp's name.
    for (const name of ["pocket-1.s1", "pocket-1.s6", "pocket-1.s7"]) {
      const renamed = restampS5(JF_TUNABLES, "fnv1a:7f700005", name);
      expect(shapeS(renamed).sight, name).toBe(SIGHT_FILED);
      expect(shapeS(renamed).rules, name).toEqual({ name, overlayDigest: "fnv1a:7f700005" });
    }
  });
});

describe("ADR-089 step 7: the blocks' dials", () => {
  const sightRefusal = (sight: unknown): string => refusalUnder(sightTree(sight), GRANTED_S7);
  const feelRefusal = (feel: unknown): string => refusalUnder(feelTree(feel), GRANTED_S7);
  const sightRead = (sight: unknown): SightTunables | undefined => shapeS(sightTree(sight)).sight;
  const feelRead = (feel: unknown): FeelTunables | undefined => shapeS(feelTree(feel)).feel;

  it("each block is an object, and a key it does not have is refused by name", () => {
    expect(sightRefusal("on")).toBe(`@ff/engine: ${SIGHT_BLOCK} must be an object, got on`);
    expect(sightRefusal(null)).toBe(`@ff/engine: ${SIGHT_BLOCK} must be an object, got null`);
    expect(sightRefusal([SIGHT_FILED])).toMatch(/^@ff\/engine: the sight block \(pocket\.sight\) must be an object/);
    expect(feelRefusal(true)).toBe(`@ff/engine: ${FEEL_BLOCK} must be an object, got true`);
    expect(sightRefusal({ ...SIGHT_FILED, registraton: LOOKS_FILED })).toBe(
      "@ff/engine: pocket.sight.registraton is not a key of the sight block (registration, alarm, sidestep, slide, tieBreak, stepUpSizing, contactChoice, signs)",
    );
    expect(sightRefusal({ seen: "FROM_SIGHT" })).toMatch(/^@ff\/engine: pocket\.sight\.seen is not a key of the sight block/);
    expect(feelRefusal({ ...FEEL_TRUTH, hemmedIn: HEMMED_FILED })).toBe(
      "@ff/engine: pocket.feel.hemmedIn is not a key of the feel block (guess, guessTick, missSize, boxFeel, boxRating, boxChance, hemmed, grounding)",
    );
  });

  it("every first-half part alone and all together are read, each the tunables' own object (J1 to J7, J2RW and J0)", () => {
    const parts: readonly SightTunables[] = [
      { registration: LOOKS_FILED },
      { registration: { ...LOOKS_FILED, never: "LITERAL" } },
      { registration: { ...LOOKS_FILED, readPenalty: "REGISTERED_ONLY" } },
      { registration: FIRST_LOOK, alarm: { tables: ALARM_TABLES_J2 } },
      { registration: FIRST_LOOK, alarm: { tables: ALARM_TABLES_FILED, men: "WON_REP" }, slide: SLIDE_FILED, sidestep: SIDESTEP_FILED },
      { registration: ONE_ROLL_FILED },
      { sidestep: SIDESTEP_FILED },
      { slide: SLIDE_FILED },
      { slide: SLIDE_FILED, tieBreak: "SLIDE_SIDE_THEN_FIRST_READ" },
      { stepUpSizing: { yardsPerSecond: 7, walk: "ARC_OR_EDGE_NOT_THROUGH" } },
      { contactChoice: CONTACT_CHOICE_FILED },
      { signs: { poiseOffHold: true } },
      SIGHT_FILED,
    ];
    for (const sight of parts) expect(sightRead(sight)).toBe(sight);
  });

  it("each registration admits only its own leaves: every leaf outside its registration is refused by name", () => {
    const leaves: Readonly<Record<string, unknown>> = { ...LOOKS_FILED, lateFloor: -30 };
    const outside = (leaf: string, kind: string, admits: string): string =>
      `@ff/engine: pocket.sight.registration.${leaf} is outside the registration ${kind}, which admits ${admits}`;
    for (const leaf of ["target", "fromTerm", "traitBonus", "closeness", "latePenalty", "never", "readPenalty", "seen", "lateFloor"]) {
      expect(sightRefusal({ registration: { kind: "FIRST_LOOK", [leaf]: leaves[leaf] } }), leaf).toBe(outside(leaf, "FIRST_LOOK", "no leaf beside its kind"));
    }
    for (const leaf of ["fromTerm", "traitBonus", "closeness", "latePenalty", "never", "readPenalty", "seen"]) {
      expect(sightRefusal({ registration: { ...ONE_ROLL_FILED, [leaf]: leaves[leaf] } }), leaf).toBe(outside(leaf, "ONE_ROLL", "target, lateFloor"));
    }
    expect(sightRefusal({ registration: { ...LOOKS_FILED, lateFloor: -30 } })).toBe(
      outside("lateFloor", "LOOKS", "target, fromTerm, traitBonus, closeness, latePenalty, never, readPenalty, seen"),
    );
    expect(sightRefusal({ registration: { ...LOOKS_FILED, look: 1 } })).toBe(
      "@ff/engine: pocket.sight.registration.look is not a key of a registration (kind, target, fromTerm, traitBonus, closeness, latePenalty, never, readPenalty, seen, lateFloor)",
    );
    expect(sightRefusal({ registration: { kind: "SENSE" } })).toBe(
      "@ff/engine: the registration (pocket.sight.registration.kind) is SENSE, which is not one of LOOKS, FIRST_LOOK, ONE_ROLL",
    );
    expect(sightRefusal({ registration: { target: 36 } })).toMatch(/the registration \(pocket\.sight\.registration\.kind\) is undefined, which is not one of/);
    expect(sightRefusal({ registration: "LOOKS" })).toBe("@ff/engine: pocket.sight.registration must be an object { kind, ... }, got LOOKS");
  });

  it("each admitted leaf is required: the targets whole numbers, the look's terms exactly AM-4's values, the readings and seen from their closed sets", () => {
    const looks = (patch: Readonly<Record<string, unknown>>): string => sightRefusal({ registration: { ...LOOKS_FILED, ...patch } });
    const without = (leaf: string): string => {
      const registration: Record<string, unknown> = { ...LOOKS_FILED };
      delete registration[leaf];
      return sightRefusal({ registration });
    };
    const whole = "must be a whole number (the d100 margins and the closed forms are whole numbers)";
    expect(without("target")).toBe(`@ff/engine: pocket.sight.registration.target ${whole}, got undefined`);
    expect(looks({ target: 36.5 })).toBe(`@ff/engine: pocket.sight.registration.target ${whole}, got 36.5`);
    expect(looks({ fromTerm: { FRONT: 25, SIDE: 0, BEHIND: -30 } })).toBe("@ff/engine: pocket.sight.registration.fromTerm.FRONT must be 20 (CHOSEN, AM-4), got 25");
    expect(without("fromTerm")).toBe("@ff/engine: pocket.sight.registration.fromTerm must be an object { FRONT, SIDE, BEHIND }, got undefined");
    expect(looks({ fromTerm: { FRONT: 20, SIDE: 0, BEHIND: -30, ABOVE: 0 } })).toMatch(/pocket\.sight\.registration\.fromTerm\.ABOVE is not a key of/);
    expect(looks({ traitBonus: 5 })).toBe("@ff/engine: pocket.sight.registration.traitBonus must be 10 (the pocketAwareness trait in every look, CHOSEN), got 5");
    expect(looks({ closeness: { perStep: 2, steps: 10 } })).toBe("@ff/engine: pocket.sight.registration.closeness.gridTenths must be 5 (CHOSEN, AM-4), got undefined");
    expect(looks({ latePenalty: { readCapacityDelta: -2 } })).toBe(
      "@ff/engine: pocket.sight.registration.latePenalty.readCapacityDelta must be -1 (ADR-089:793, one read fewer), got -2",
    );
    expect(looks({ never: "NONE" })).toBe(
      "@ff/engine: what a NEVER man's arrival leaves him (pocket.sight.registration.never) is NONE, which is not one of NO_CHOICE, LITERAL",
    );
    expect(looks({ readPenalty: "ALL" })).toBe(
      "@ff/engine: the status the pocket's read penalty reads (pocket.sight.registration.readPenalty) is ALL, which is not one of PHYSICAL, REGISTERED_ONLY",
    );
    expect(without("seen")).toBe("@ff/engine: a live man's seen (pocket.sight.registration.seen) is undefined, which is not one of FROM_SIGHT");
    const oneRoll = (patch: Readonly<Record<string, unknown>>): string => sightRefusal({ registration: { ...ONE_ROLL_FILED, ...patch } });
    expect(oneRoll({ lateFloor: -20 })).toBe("@ff/engine: pocket.sight.registration.lateFloor must be -30 (revision 2's band edge, CHOSEN), got -20");
    expect(oneRoll({ target: "36" })).toBe(`@ff/engine: pocket.sight.registration.target ${whole}, got 36`);
    // Each target is the arm's own (M7 sets it): any whole number is read.
    for (const target of [0, 35, 37, -5]) {
      expect((sightRead({ registration: { ...LOOKS_FILED, target } })?.registration as { target?: number } | undefined)?.target).toBe(target);
    }
  });

  it("the alarm: four tables, each a list of one or more rows its approach admits, none twice and HOLD among them; men from its closed set", () => {
    const withSlideAndSidestep = { slide: SLIDE_FILED, sidestep: SIDESTEP_FILED };
    const tables = (patch: Readonly<Record<string, unknown>>): string =>
      sightRefusal({ registration: FIRST_LOOK, alarm: { tables: { ...ALARM_TABLES_FILED, ...patch } }, ...withSlideAndSidestep });
    expect(tables({ PUSH: [...ALARM_TABLES_FILED.PUSH, { option: "STEP_UP", appeal: appeal(60, [], -2) }] })).toBe(
      "@ff/engine: the option of pocket.sight.alarm.tables.PUSH[3] (the PUSH table) is STEP_UP, which is not one of HOLD, SLIDE_POCKET, ESCAPE",
    );
    expect(tables({ FREE: [{ option: "SLIDE_POCKET", appeal: appeal(45, [], -2) }] })).toBe(
      "@ff/engine: the option of pocket.sight.alarm.tables.FREE[0] (the FREE table) is SLIDE_POCKET, which is not one of SIDESTEP, ESCAPE, HOLD",
    );
    expect(tables({ ARC: [...ALARM_TABLES_FILED.ARC, ALARM_TABLES_FILED.ARC[1]] })).toBe("@ff/engine: pocket.sight.alarm.tables.ARC names HOLD twice");
    // HOLD is always there (ADR-089:831): a table whose rows are each good but none is HOLD is refused once
    // its rows are read, with several options (ARC's without HOLD) or with one (FREE's ESCAPE alone).
    expect(tables({ ARC: ALARM_TABLES_FILED.ARC.filter((r) => r.option !== "HOLD") })).toBe(
      "@ff/engine: pocket.sight.alarm.tables.ARC must name HOLD: HOLD is always there (ADR-089:831), the pick's option when no other is open",
    );
    expect(ALARM_TABLES_FILED.FREE[1]?.option).toBe("ESCAPE");
    expect(tables({ FREE: [ALARM_TABLES_FILED.FREE[1]] })).toBe(
      "@ff/engine: pocket.sight.alarm.tables.FREE must name HOLD: HOLD is always there (ADR-089:831), the pick's option when no other is open",
    );
    expect(tables({ THROUGH: [] })).toBe("@ff/engine: pocket.sight.alarm.tables.THROUGH must be a list of one or more rows { option, appeal }, got []");
    const { FREE: _free, ...threeTables } = ALARM_TABLES_FILED;
    expect(sightRefusal({ registration: FIRST_LOOK, alarm: { tables: threeTables }, ...withSlideAndSidestep })).toBe(
      "@ff/engine: pocket.sight.alarm.tables.FREE must be a list of one or more rows { option, appeal }, got undefined",
    );
    expect(tables({ BLOCKED: ALARM_TABLES_FILED.PUSH })).toBe(
      "@ff/engine: pocket.sight.alarm.tables.BLOCKED is not a key of the alarm's tables (PUSH, ARC, THROUGH, FREE)",
    );
    expect(tables({ PUSH: [{ ...ALARM_TABLES_FILED.PUSH[0], rank: 1 }] })).toBe("@ff/engine: pocket.sight.alarm.tables.PUSH[0].rank is not a key of a row (option, appeal)");
    expect(tables({ PUSH: ["HOLD"] })).toBe("@ff/engine: pocket.sight.alarm.tables.PUSH[0] must be a row { option, appeal }, got HOLD");
    expect(sightRefusal({ alarm: { tables: ALARM_TABLES_J2, order: 1 } })).toBe("@ff/engine: pocket.sight.alarm.order is not a key of the alarm (tables, men)");
    expect(sightRefusal({ alarm: { tables: ALARM_TABLES_J2, men: "ALL" } })).toBe(
      "@ff/engine: the alarm's men (pocket.sight.alarm.men) is ALL, which is not one of WON_REP",
    );
    expect(sightRefusal({ alarm: true })).toBe("@ff/engine: pocket.sight.alarm must be an object { tables, men? }, got true");
    expect(sightRefusal({ alarm: {} })).toBe("@ff/engine: pocket.sight.alarm.tables must be an object { PUSH, ARC, THROUGH, FREE }, got undefined");
    // A table may hold fewer options than its approach admits (J2's), HOLD among them, in any order the arm writes.
    const reordered = { ...ALARM_TABLES_J2, ARC: [...ALARM_TABLES_J2.ARC].reverse() };
    expect(sightRead({ alarm: { tables: reordered } })?.alarm?.tables.ARC.map((r) => r.option)).toEqual(["ESCAPE", "HOLD", "STEP_UP"]);
  });

  it("a table that names SLIDE_POCKET or SIDESTEP needs that part's leaf, which holds its delays", () => {
    expect(sightRefusal({ alarm: { tables: ALARM_TABLES_FILED } })).toBe(
      "@ff/engine: the alarm's tables (pocket.sight.alarm.tables) name SLIDE_POCKET without the slide (pocket.sight.slide): a slide reads its delays there",
    );
    expect(sightRefusal({ alarm: { tables: ALARM_TABLES_FILED }, slide: SLIDE_FILED })).toBe(
      "@ff/engine: the alarm's tables (pocket.sight.alarm.tables) name SIDESTEP without the sidestep (pocket.sight.sidestep): a sidestep reads its window, boundary and delay there",
    );
    expect(sightRefusal({ alarm: { tables: { ...ALARM_TABLES_J2, FREE: ALARM_TABLES_FILED.FREE } } })).toMatch(/name SIDESTEP without the sidestep/);
    expect(sightRead({ alarm: { tables: ALARM_TABLES_FILED }, slide: SLIDE_FILED, sidestep: SIDESTEP_FILED })?.slide).toBe(SLIDE_FILED);
  });

  it("every appeal is an appealFrom spec: a whole base and slope, each term a rating of the registry with a finite divisor other than 0", () => {
    const whole = "must be a whole number (every appeal is then whole, so a tie is exact and keeps the written order)";
    const slide = (spec: unknown): string => sightRefusal({ slide: { ...SLIDE_FILED, appeal: spec } });
    expect(slide({ base: 55.5, terms: [], perUrgencyStep: -2 })).toBe(`@ff/engine: pocket.sight.slide.appeal.base ${whole}, got 55.5`);
    expect(slide({ base: 55, terms: [] })).toBe(`@ff/engine: pocket.sight.slide.appeal.perUrgencyStep ${whole}, got undefined`);
    expect(slide({ base: 55, perUrgencyStep: -2 })).toBe("@ff/engine: pocket.sight.slide.appeal.terms must be a list of terms { attr, divisor }, empty for none, got undefined");
    expect(slide(55)).toBe("@ff/engine: pocket.sight.slide.appeal must be an appeal { base, terms, perUrgencyStep }, got 55");
    expect(slide({ base: 55, terms: [], perUrgencyStep: -2, bonus: 1 })).toBe("@ff/engine: pocket.sight.slide.appeal.bonus is not a key of an appeal (base, terms, perUrgencyStep)");
    // A trait is not a rating, and a rating is named by its registry id.
    expect(slide(appeal(55, [["pocketAwareness", 2]], -2))).toBe(
      "@ff/engine: pocket.sight.slide.appeal.terms[0].attr is pocketAwareness, which is not a rating of the attribute registry (ATTRIBUTE_REGISTRY_V1)",
    );
    expect(slide(appeal(55, [["Poise", 2]], -2))).toMatch(/terms\[0\]\.attr is Poise, which is not a rating of the attribute registry/);
    expect(slide({ base: 55, terms: ["poise"], perUrgencyStep: -2 })).toBe("@ff/engine: pocket.sight.slide.appeal.terms[0] must be a term { attr, divisor }, got poise");
    expect(slide({ base: 55, terms: [{ attr: "poise", divisor: 2, weight: 1 }], perUrgencyStep: -2 })).toBe(
      "@ff/engine: pocket.sight.slide.appeal.terms[0].weight is not a key of a term (attr, divisor)",
    );
    const fight = (divisor: unknown): string =>
      sightRefusal({ contactChoice: { ...CONTACT_CHOICE_FILED, fight: { base: 40, terms: [{ attr: "strength", divisor: 5 }, { attr: "agility", divisor }], perUrgencyStep: 0 } } });
    expect(fight(0)).toBe("@ff/engine: pocket.sight.contactChoice.fight.terms[1].divisor must not be 0: a term is Math.round((rating - 70) / divisor)");
    expect(fight(Infinity)).toBe("@ff/engine: pocket.sight.contactChoice.fight.terms[1].divisor must be a finite number, got Infinity");
    expect(fight("5")).toBe("@ff/engine: pocket.sight.contactChoice.fight.terms[1].divisor must be a finite number, got 5");
    const arc = [...ALARM_TABLES_J2.ARC];
    arc[1] = { option: "HOLD", appeal: { ...arc[1]!.appeal, base: 45.5 } };
    expect(sightRefusal({ alarm: { tables: { ...ALARM_TABLES_J2, ARC: arc } } })).toBe(`@ff/engine: pocket.sight.alarm.tables.ARC[1].appeal.base ${whole}, got 45.5`);
    // A fractional divisor (today's escape, 1.5) and a negative one (the hemmed-in FORCE's discipline, -2) are read; so is a pocketFeel term.
    expect(sightRead({ slide: { ...SLIDE_FILED, appeal: appeal(55, [["mobility", 1.5], ["discipline", -2], ["pocketFeel", 2]], -2) } })?.slide?.appeal.terms).toHaveLength(3);
  });

  it("the first half's fixed dials are exactly AM-20's values, with exactly their keys", () => {
    expect(sightRefusal({ sidestep: { ...SIDESTEP_FILED, windowSeconds: 1.5 } })).toBe("@ff/engine: pocket.sight.sidestep.windowSeconds must be 1 (CHOSEN, AM-20 sidestep), got 1.5");
    expect(sightRefusal({ sidestep: { ...SIDESTEP_FILED, boundary: 4 } })).toBe("@ff/engine: pocket.sight.sidestep.boundary must be 5 (CHOSEN, AM-20 sidestep), got 4");
    expect(sightRefusal({ sidestep: { ...SIDESTEP_FILED, cap: 1 } })).toBe(
      "@ff/engine: pocket.sight.sidestep.cap is not a key of the sidestep (windowSeconds, boundary, delayBaseSeconds, speedPivot, speedDivisor, appeal)",
    );
    expect(sightRefusal({ sidestep: { windowSeconds: 1.0, boundary: 5, delayBaseSeconds: 0.5, speedPivot: 50, speedDivisor: 50 } })).toBe(
      "@ff/engine: pocket.sight.sidestep.appeal must be an appeal { base, terms, perUrgencyStep }, got undefined",
    );
    expect(sightRefusal({ slide: { ...SLIDE_FILED, pushDelaySeconds: 0.5 } })).toBe("@ff/engine: pocket.sight.slide.pushDelaySeconds must be 1 (CHOSEN, AM-20 slide), got 0.5");
    expect(sightRefusal({ slide: { ...SLIDE_FILED, soonerTicks: 2 } })).toBe("@ff/engine: pocket.sight.slide.soonerTicks must be 1 (CHOSEN, AM-20 slide), got 2");
    expect(sightRefusal({ slide: true })).toBe("@ff/engine: pocket.sight.slide must be an object, got true");
    expect(sightRefusal({ tieBreak: "PARITY" })).toBe("@ff/engine: D15's tie (pocket.sight.tieBreak) is PARITY, which is not one of SLIDE_SIDE_THEN_FIRST_READ");
    expect(sightRefusal({ stepUpSizing: { yardsPerSecond: 6, walk: "ARC_OR_EDGE_NOT_THROUGH" } })).toBe(
      "@ff/engine: pocket.sight.stepUpSizing.yardsPerSecond must be 7 (CHOSEN, AM-20 stepUp), got 6",
    );
    expect(sightRefusal({ stepUpSizing: { yardsPerSecond: 7, walk: "EVERY_MAN" } })).toBe(
      "@ff/engine: the step-up's walk (pocket.sight.stepUpSizing.walk) is EVERY_MAN, which is not one of ARC_OR_EDGE_NOT_THROUGH",
    );
    expect(sightRefusal({ stepUpSizing: 7 })).toBe("@ff/engine: pocket.sight.stepUpSizing must be an object { yardsPerSecond, walk }, got 7");
    expect(sightRefusal({ contactChoice: { ...CONTACT_CHOICE_FILED, pushOrBlockedBonus: 5 } })).toBe(
      "@ff/engine: pocket.sight.contactChoice.pushOrBlockedBonus must be 10 (CHOSEN, AM-20 contactChoice), got 5",
    );
    expect(sightRefusal({ contactChoice: { pushOrBlockedBonus: 10 } })).toBe(
      "@ff/engine: pocket.sight.contactChoice.fight must be an appeal { base, terms, perUrgencyStep }, got undefined",
    );
    expect(sightRefusal({ contactChoice: { ...CONTACT_CHOICE_FILED, throwaway: CONTACT_CHOICE_FILED.fight } })).toBe(
      "@ff/engine: pocket.sight.contactChoice.throwaway is not a key of the contact choice (fight, pushOrBlockedBonus)",
    );
    expect(sightRefusal({ contactChoice: "FIGHT" })).toBe("@ff/engine: pocket.sight.contactChoice must be an object { fight, pushOrBlockedBonus }, got FIGHT");
    expect(sightRefusal({ signs: { poiseOffHold: false } })).toBe(
      "@ff/engine: pocket.sight.signs.poiseOffHold must be true (AM-20 signs: poise leaves the hold's appeal), got false",
    );
    expect(sightRefusal({ signs: { poiseOffHold: true, patienceOffHold: true } })).toBe(
      "@ff/engine: pocket.sight.signs.patienceOffHold is not a key of pocket.sight.signs (poiseOffHold)",
    );
  });

  it("the feel block: the guess and the box feel required, each from its closed set; every owner answer and both tick readings are read, each a leaf", () => {
    expect(feelRefusal({ boxFeel: "TRUTH" })).toBe("@ff/engine: his guess (pocket.feel.guess) is undefined, which is not one of TRUTH, POCKET_FEEL");
    expect(feelRefusal({ guess: "TRUTH" })).toBe("@ff/engine: his feel for the tackle box (pocket.feel.boxFeel) is undefined, which is not one of TRUTH, FEEL");
    expect(feelRefusal({ ...FEEL_TRUTH, guess: "SENSE" })).toBe("@ff/engine: his guess (pocket.feel.guess) is SENSE, which is not one of TRUTH, POCKET_FEEL");
    for (const guessTick of ["TO_THE_TENTH", "AT_MOST_HALF"] as const) {
      for (const boxRating of ["POCKET_FEEL", "AWARENESS"] as const) {
        for (const grounding of ["CALL", "COUNT"] as const) {
          const feel: FeelTunables = { ...FEEL_FILED, guessTick, boxRating, grounding };
          expect(feelRead(feel), `${guessTick} ${boxRating} ${grounding}`).toBe(feel);
        }
      }
    }
    expect(feelRefusal({ ...FEEL_FILED, guessTick: "NEAREST" })).toBe(
      "@ff/engine: the guess's tick reading (pocket.feel.guessTick), required with his guess from pocketFeel, is NEAREST, which is not one of TO_THE_TENTH, AT_MOST_HALF",
    );
    expect(feelRefusal({ ...FEEL_FILED, boxRating: "BOTH" })).toBe(
      "@ff/engine: the tackle-box answer (pocket.feel.boxRating), required with his feel for the tackle box, is BOTH, which is not one of POCKET_FEEL, AWARENESS",
    );
    expect(feelRefusal({ ...FEEL_FILED, grounding: "FLAG" })).toBe("@ff/engine: the grounding answer (pocket.feel.grounding) is FLAG, which is not one of CALL, COUNT");
  });

  it("the tick reading and the miss sizes are present exactly when his guess is from pocketFeel; the tackle-box answer and the chance exactly when his feel for the box is", () => {
    const filedWithout = (leaf: keyof FeelTunables): Record<string, unknown> => {
      const feel: Record<string, unknown> = { ...FEEL_FILED };
      delete feel[leaf];
      return feel;
    };
    expect(feelRefusal(filedWithout("guessTick"))).toBe(
      "@ff/engine: the guess's tick reading (pocket.feel.guessTick), required with his guess from pocketFeel, is undefined, which is not one of TO_THE_TENTH, AT_MOST_HALF",
    );
    expect(feelRefusal(filedWithout("missSize"))).toBe("@ff/engine: pocket.feel.missSize must be an object { at30, at50, at70 }, got undefined");
    expect(feelRefusal({ ...FEEL_FILED, missSize: { at30: 0.33, at50: 0.2, at70: 0.1 } })).toBe("@ff/engine: pocket.feel.missSize.at50 must be 0.25 (CHOSEN, AM-21 missSizes), got 0.2");
    expect(feelRefusal(filedWithout("boxRating"))).toBe(
      "@ff/engine: the tackle-box answer (pocket.feel.boxRating), required with his feel for the tackle box, is undefined, which is not one of POCKET_FEEL, AWARENESS",
    );
    expect(feelRefusal(filedWithout("boxChance"))).toBe("@ff/engine: pocket.feel.boxChance must be an object { at30, at50, at70 }, got undefined");
    expect(feelRefusal({ ...FEEL_FILED, boxChance: { at30: 0.33, at50: 0.25, at70: 0.2 } })).toBe("@ff/engine: pocket.feel.boxChance.at70 must be 0.1 (CHOSEN, step-7 plan §2.13), got 0.2");
    for (const leaf of ["guessTick", "missSize"] as const) {
      expect(feelRefusal({ ...FEEL_TRUTH, [leaf]: FEEL_FILED[leaf] })).toBe(
        `@ff/engine: pocket.feel.${leaf} with his guess at the truth (pocket.feel.guess TRUTH): it is read only by his guess from pocketFeel`,
      );
    }
    for (const leaf of ["boxRating", "boxChance"] as const) {
      expect(feelRefusal({ ...FEEL_TRUTH, [leaf]: FEEL_FILED[leaf] })).toBe(
        `@ff/engine: pocket.feel.${leaf} with his feel for the tackle box at the truth (pocket.feel.boxFeel TRUTH): it is read only by that feel`,
      );
    }
  });

  it("his feel for the box and the grounding answer need the hemmed-in pick; the second half's arms' blocks are read (JF1, JF2, JFE, JFT)", () => {
    expect(feelRefusal({ guess: "TRUTH", boxFeel: "FEEL", boxRating: "POCKET_FEEL", boxChance: FEEL_FILED.boxChance })).toBe(
      "@ff/engine: his feel for the tackle box (pocket.feel.boxFeel FEEL) without the hemmed-in pick (pocket.feel.hemmed): it is read only at that pick",
    );
    for (const grounding of ["CALL", "COUNT"] as const) {
      expect(feelRefusal({ ...FEEL_TRUTH, grounding })).toBe(
        "@ff/engine: the grounding answer (pocket.feel.grounding) without the hemmed-in pick (pocket.feel.hemmed): a wrong throwaway is a throwaway at that pick",
      );
    }
    const arms: Readonly<Record<string, FeelTunables>> = {
      JF1: { guess: "POCKET_FEEL", guessTick: "TO_THE_TENTH", missSize: FEEL_FILED.missSize!, boxFeel: "TRUTH" },
      JF2: { guess: "TRUTH", boxFeel: "FEEL", boxRating: "POCKET_FEEL", boxChance: FEEL_FILED.boxChance!, hemmed: HEMMED_FILED, grounding: "CALL" },
      JFE: FEEL_TRUTH,
      JFT: { guess: "TRUTH", boxFeel: "TRUTH", hemmed: HEMMED_FILED, grounding: "CALL" },
      JF: FEEL_FILED,
    };
    for (const [arm, feel] of Object.entries(arms)) expect(feelRead(feel), arm).toBe(feel);
  });

  it("the hemmed-in pick: two lists of three appeals in declared order, the FORCE target's raise and the drill", () => {
    const hemmed = (patch: Readonly<Record<string, unknown>>): string => feelRefusal({ ...FEEL_TRUTH, hemmed: { ...HEMMED_FILED, ...patch } });
    expect(hemmed({ outside: HEMMED_FILED.outside.slice(0, 2) })).toMatch(
      /^@ff\/engine: pocket\.feel\.hemmed\.outside must be a list of 3 appeals, in the declared order THROWAWAY, LANE, DRILL, got \[/,
    );
    expect(hemmed({ inside: undefined })).toBe("@ff/engine: pocket.feel.hemmed.inside must be a list of 3 appeals, in the declared order DRILL, LANE, FORCE, got undefined");
    expect(hemmed({ inside: [HEMMED_FILED.inside[0], HEMMED_FILED.inside[1], appeal(35, [["discipine", -2]], 0)] })).toBe(
      "@ff/engine: pocket.feel.hemmed.inside[2].terms[0].attr is discipine, which is not a rating of the attribute registry (ATTRIBUTE_REGISTRY_V1)",
    );
    expect(hemmed({ outside: [HEMMED_FILED.outside[0], { ...HEMMED_FILED.outside[1], base: 55.5 }, HEMMED_FILED.outside[2]] })).toMatch(
      /^@ff\/engine: pocket\.feel\.hemmed\.outside\[1\]\.base must be a whole number/,
    );
    expect(hemmed({ forceTargetRaise: 5 })).toBe("@ff/engine: pocket.feel.hemmed.forceTargetRaise must be 10 (CHOSEN, AM-21 hemmed), got 5");
    expect(hemmed({ drill: "TODAYS" })).toBe("@ff/engine: the hemmed-in drill (pocket.feel.hemmed.drill) is TODAYS, which is not one of POCKET_BUMP");
    expect(hemmed({ secondEscape: true })).toBe(
      "@ff/engine: pocket.feel.hemmed.secondEscape is not a key of the hemmed-in pick (outside, inside, forceTargetRaise, drill)",
    );
    expect(feelRefusal({ ...FEEL_TRUTH, hemmed: true })).toBe(
      "@ff/engine: pocket.feel.hemmed must be an object { outside, inside, forceTargetRaise, drill }, got true",
    );
  });

  it("a bad dial is named before any gate, with every petition or none", () => {
    for (const petitions of [undefined, GRANTED_S6, GRANTED_S7]) {
      expect(refusalUnder(withStep7(J0_TUNABLES, { sight: { ...SIGHT_FILED, tieBreak: "PARITY" } }), petitions)).toBe(
        "@ff/engine: D15's tie (pocket.sight.tieBreak) is PARITY, which is not one of SLIDE_SIDE_THEN_FIRST_READ",
      );
      expect(refusalUnder(withStep7(JF_TUNABLES, { feel: { ...FEEL_FILED, grounding: "FLAG" } }), petitions)).toMatch(/the grounding answer \(pocket\.feel\.grounding\) is FLAG/);
    }
  });
});

describe("ADR-089 step 7: the refusals across blocks", () => {
  it("the blocked catcher's seen agrees with a live man's by registration (ruling G): SEEN is refused with a registration that rolls (LOOKS or ONE_ROLL), and UNSEEN_IF_UNREGISTERED on a sight tree whose registration does not roll (FIRST_LOOK, or none)", () => {
    const seenWithSeen =
      "@ff/engine: the sight block's seen (pocket.sight.registration.seen FROM_SIGHT) with pocket.outs.caughtSeen SEEN: a live man he has not registered is unseen by sight, so a blocked catcher he has not registered must be too (pocket.outs.caughtSeen UNSEEN_IF_UNREGISTERED)";
    const oneRollWithSeen =
      "@ff/engine: the one roll (pocket.sight.registration ONE_ROLL) with pocket.outs.caughtSeen SEEN: a live man the one roll has not registered is unseen, so a blocked catcher he has not registered must be too (pocket.outs.caughtSeen UNSEEN_IF_UNREGISTERED)";
    const unseenWithout =
      "@ff/engine: pocket.outs.caughtSeen UNSEEN_IF_UNREGISTERED on a tree carrying the sight block without its seen (a registration that rolls, LOOKS or ONE_ROLL): a blocked catcher he has not registered is unseen only where a live man he has not registered is too";
    for (const petitions of [undefined, GRANTED_S7]) {
      expect(refusalUnder(withStep7(S7W_TUNABLES, { sight: SIGHT_FILED }), petitions)).toBe(seenWithSeen);
      expect(refusalUnder(withStep7(S7W_TUNABLES, { sight: { registration: LOOKS_FILED } }), petitions)).toBe(seenWithSeen);
      expect(refusalUnder(withStep7(S7W_TUNABLES, { sight: SIGHT_J10 }), petitions)).toBe(oneRollWithSeen);
      expect(refusalUnder(withStep7(S7W_TUNABLES, { sight: { registration: ONE_ROLL_FILED } }), petitions)).toBe(oneRollWithSeen);
      for (const sight of [{}, { registration: FIRST_LOOK }, { signs: { poiseOffHold: true } }]) {
        expect(refusalUnder(withStep7(S7W_UNSEEN, { sight }), petitions)).toBe(unseenWithout);
      }
    }
    // Each answer with its own registration is read: a registration that rolls with UNSEEN (J1, J0, J10), the rest
    // with SEEN (J2 to J7, P-18c).
    for (const registration of [LOOKS_FILED, ONE_ROLL_FILED]) {
      expect(shapeS(withStep7(S7W_UNSEEN, { sight: { registration } })).outs?.caughtSeen).toBe("UNSEEN_IF_UNREGISTERED");
    }
    // ONE_ROLL on UNSEEN passes the pair rule: with P21 granted and P13 out it reaches the gate, and under step 7's
    // petitions J10's tree plays.
    expect(refusalUnder(withStep7(S7W_UNSEEN, { sight: { registration: ONE_ROLL_FILED } }), { ...GRANTED_S6, P13: false })).toBe(ONE_ROLL_GATE);
    const { state, calls } = buildScenario();
    expect(() => playS7(state, withDeclaredAlignments(state, calls, J10_TUNABLES), "pair-one-roll", J10_TUNABLES)).not.toThrow();
    for (const sight of [{}, { registration: FIRST_LOOK }]) {
      expect(shapeS(withStep7(S7W_TUNABLES, { sight })).outs?.caughtSeen).toBe("SEEN");
    }
    // A tree with no sight block keeps step 6's answers both ways (P21 gates the unseen one).
    expect(shapeS(S7W_UNSEEN, GRANTED_S6).outs?.caughtSeen).toBe("UNSEEN_IF_UNREGISTERED");
    expect(shapeS(S7W_TUNABLES, GRANTED_S6).outs?.caughtSeen).toBe("SEEN");
    // With the caught escape as contact off there is no blocked catcher's seen to agree with.
    const noCaught: Record<string, unknown> = { ...OUTS_FILED, caughtAsContact: false };
    delete noCaught["caughtSeen"];
    expect(shapeS(withStep7(withOuts(S7W_TUNABLES, noCaught), { sight: { registration: LOOKS_FILED } })).sight?.registration).toBe(LOOKS_FILED);
  });

  it("ruling G: J10 is J0 with ONE_ROLL_FILED in LOOKS_FILED's place and nothing else, J0's outs block included, on the shape-S test tree, S7W, which reads the INTERIOR lane, and on H0's", () => {
    expect(J0_TUNABLES.pocket.sight?.registration).toBe(LOOKS_FILED);
    expect(J10_TUNABLES).toEqual(withStep7(J0_TUNABLES, { sight: { ...J0_TUNABLES.pocket.sight!, registration: ONE_ROLL_FILED } }));
    const j0OnH0 = withStep7(withOuts(S7_TUNABLES, OUTS_UNSEEN), { sight: SIGHT_FILED });
    expect(J10_H0_TUNABLES).toEqual(withStep7(j0OnH0, { sight: { ...SIGHT_FILED, registration: ONE_ROLL_FILED } }));
  });

  it("the contact choice is a pick at step 4's contact: refused without the contact block, and under the contact order CONTEST_BEFORE_THROW", () => {
    const noCaught: Record<string, unknown> = { ...OUTS_FILED, caughtAsContact: false };
    delete noCaught["caughtSeen"];
    const noContact = withOuts(restampS5(SW_TUNABLES, "fnv1a:7f700006", "pocket-1.s7"), noCaught);
    expect(noContact.pocket.contact).toBeUndefined();
    for (const petitions of [undefined, GRANTED_S7]) {
      expect(refusalUnder(withStep7(noContact, { sight: { contactChoice: CONTACT_CHOICE_FILED } }), petitions)).toBe(
        "@ff/engine: the contact choice (pocket.sight.contactChoice) without the contact block (pocket.contact): it is a pick at that block's contact, before its contest",
      );
    }
    // Nothing else in the sight block needs the contact block.
    expect(shapeS(withStep7(noContact, { sight: { tieBreak: "SLIDE_SIDE_THEN_FIRST_READ", slide: SLIDE_FILED } })).sight?.tieBreak).toBe("SLIDE_SIDE_THEN_FIRST_READ");
    const before = withStep4(S7W_TUNABLES, { contact: { ...CONTACT_FILED, order: "CONTEST_BEFORE_THROW" } });
    for (const petitions of [undefined, GRANTED_S7]) {
      expect(refusalUnder(withStep7(before, { sight: { contactChoice: CONTACT_CHOICE_FILED } }), petitions)).toBe(
        "@ff/engine: the contact choice (pocket.sight.contactChoice) with the contact order CONTEST_BEFORE_THROW (pocket.contact.order, information only): the choice comes after the throw checks and before the contest, which that order runs before the throw checks",
      );
    }
    expect(shapeS(withStep7(before, { sight: { signs: { poiseOffHold: true } } })).contact?.order).toBe("CONTEST_BEFORE_THROW");
  });
});

/** A bare log, numbered from 0. */
const log = (): { readonly log: PlayEventLog } => ({ log: new PlayEventLog("g" as never, "p" as never, { season: 1, week: 1 } as never, 0) });

describe("ADR-089 step 7: since the lift the log writes what P13, P14, P15 and P22 add, on the stream", () => {
  const p = "qb1" as PlayerId;
  const r = "dl1" as PlayerId;
  const d100 = (raw: number, rngLabel: string): RollDetail => ({ die: "d100", raw, modifiers: [], total: raw, rngLabel });
  const sense: PocketSenseEmission = {
    checkKind: POCKET_SENSE_KIND,
    actors: [p, r],
    roll: d100(43, "g/sight/t1.5/dl1:sense"),
    target: 36,
    tier: "SUCCESS",
    band: "EARLY",
    margin: 7,
    testsAttrs: [attrId("awareness")],
  };
  const feel: PocketFeelEmission = {
    checkKind: POCKET_FEEL_KIND,
    actors: [p, r],
    roll: d100(24, "g/sight/t1.5/dl1:feel"),
    tier: "TIE",
    band: "SHORT",
    margin: -17,
    testsAttrs: [attrId("pocketFeel")],
    rollRef: "g/sight/t1.5/dl1:sense",
  };
  const box: BoxFeelEmission = {
    checkKind: BOX_FEEL_KIND,
    actors: [p],
    roll: d100(17, "g/movement/t4.5:box"),
    target: 25,
    tier: "FAILURE",
    band: "OUTSIDE",
    margin: -8,
    testsAttrs: [attrId("pocketFeel")],
  };

  it("each goes on the stream as the event the lift made of it, at the next seq and at its tick, in the payload's key order; today's writes keep their bytes", () => {
    const { log: l } = log();
    l.setTick(1.5);
    l.qbDecision("HOLD"); // seq 0
    l.pocketSense(sense); // seq 1
    l.pocketFeel(feel); // seq 2
    l.setTick(2.0);
    l.qbDecision("SLIDE_POCKET", { direction: "RIGHT" }); // seq 3
    l.qbDecision("HOLD"); // seq 4
    l.setTick(3.0);
    l.qbDecision("SIDESTEP", { target: r, tier: "MARGINAL_SUCCESS" }); // seq 5
    l.setTick(4.5);
    l.boxFeel(box); // seq 6
    l.throwaway("POCKET_DURESS", "g/movement/t4.5:hemmed", false); // seq 7
    const events = l.drain();
    expect(events.map((e) => [e.seq, e.event.type, (e.event as { readonly tick?: number }).tick])).toEqual([
      [0, "QB_DECISION", 1.5],
      [1, "CHECK", 1.5],
      [2, "CHECK", 1.5],
      [3, "QB_DECISION", 2.0],
      [4, "QB_DECISION", 2.0],
      [5, "QB_DECISION", 3.0],
      [6, "CHECK", 4.5],
      [7, "THROWAWAY", 4.5],
    ]);
    expect(events.map((e) => (e.event.type === "QB_DECISION" ? e.event.payload.choice : e.event.type === "CHECK" ? e.event.payload.checkKind : e.event.type))).toEqual([
      "HOLD",
      "pocket_sense",
      "pocket_feel",
      "SLIDE_POCKET",
      "HOLD",
      "SIDESTEP",
      "box_feel",
      "THROWAWAY",
    ]);
    const payload = (i: number): unknown => (events[i]!.event as { readonly payload: unknown }).payload;
    expect(payload(1)).toEqual(pocketSensePayload(sense));
    expect(payload(2)).toEqual(pocketFeelPayload(feel));
    expect(payload(6)).toEqual(boxFeelPayload(box));
    // A decision's payload is in QB_DECISION's key order, each key only when given.
    expect([3, 5].map((i) => Object.keys(payload(i) as object))).toEqual([
      ["choice", "direction"],
      ["choice", "target", "tier"],
    ]);
    // Today's writes stand, key for key.
    const { log: m } = log();
    m.qbDecision("HOLD");
    m.qbDecision("SCRAMBLE", { direction: "LEFT" });
    m.qbDecision("THROW", { target: p, tier: "SUCCESS" });
    expect(m.drain().map((e) => [e.seq, e.event.type, Object.keys(e.event.payload as object)])).toEqual([
      [0, "QB_DECISION", ["choice"]],
      [1, "QB_DECISION", ["choice", "direction"]],
      [2, "QB_DECISION", ["choice", "target", "tier"]],
    ]);
  });

  it("each CHECK stand-in is in checkPayload's key order for a CHECK with a roll, with no opposedRoll; a guess's rollRef only when given", () => {
    const sensePayload = pocketSensePayload(sense);
    expect(Object.keys(sensePayload)).toEqual(["checkKind", "actors", "roll", "tier", "margin", "testsAttrs", "target", "band"]);
    expect(sensePayload.actors).not.toBe(sense.actors);
    expect(sensePayload.actors).toEqual([p, r]);
    expect(Object.keys(pocketFeelPayload(feel))).toEqual(["checkKind", "actors", "roll", "tier", "margin", "testsAttrs", "band", "rollRef"]);
    const { rollRef: _ref, ...bullRush } = feel;
    expect(Object.keys(pocketFeelPayload(bullRush))).toEqual(["checkKind", "actors", "roll", "tier", "margin", "testsAttrs", "band"]);
    expect(Object.keys(boxFeelPayload(box))).toEqual(["checkKind", "actors", "roll", "tier", "margin", "testsAttrs", "target", "band"]);
    for (const payload of [sensePayload, pocketFeelPayload(feel), boxFeelPayload(box)]) expect("opposedRoll" in payload).toBe(false);
    expect("target" in pocketFeelPayload(feel)).toBe(false);
    expect("rollRef" in boxFeelPayload(box)).toBe(false);
    expect(pocketFeelPayload(feel).testsAttrs).toEqual(["pocketFeel"]);
  });

  it("the recorder reaches the play's log through simulatePassPlayWith's under; granted, J1's looks reach it, and where every look registers him EARLY the stream is the play without the block with the trait's budget term at 0; J0 and JF1 play and JF is refused at the start", () => {
    let looks = 0;
    let early = 0;
    let j0Records = 0;
    let jf1Feels = 0;
    for (const [fixture, build] of [
      ["base", buildScenario],
      ["bull rush", buildBullRushScenario],
    ] as const) {
      const { state, calls } = build();
      const declared = withDeclaredAlignments(state, calls, J1_TUNABLES);
      for (const seed of ["s7-e1-a", "s7-e1-b", "s7-e1-c", "s7-e1-d"]) {
        // The base leaves the pocketAwareness trait's budget term out, as the looks do since 2.8 (qb1 holds the trait).
        const without = JSON.stringify(simulatePassPlayWith(state, declared, seed, withoutTraitBudget(S7W_UNSEEN), { petitions: GRANTED_S7 }).events);
        // 2.1 and 2.2 built: J1's looks are records, and they move the stream only through a man he has not
        // registered or registered LATE (the readers); a play whose every look registers him EARLY is unmoved.
        const j1 = playS7(state, declared, seed, J1_TUNABLES);
        expect(j1.records.every((r) => r.kind === "pocketSense"), `${fixture} ${seed}`).toBe(true);
        if (j1.records.every((r) => r.kind === "pocketSense" && r.payload.band === "EARLY")) {
          expect(JSON.stringify(j1.events), `${fixture} ${seed}`).toBe(without);
          early += 1;
        }
        looks += j1.records.length;
        // Since 2.8 J0's every part is built: it plays, granted, its looks in its recorder. Since 2.12 JF1 (J0 with his
        // guess) plays too, its `:feel` CHECKs beside the looks. JF carries the feel, whose feel for the tackle box (built
        // since 2.13) is read only at the hemmed-in pick (built since 2.14), and the grounding call (built since 2.15,
        // `pocketGrounding.test.ts`): it plays too, granted, the same play twice.
        const j0 = playS7(state, withDeclaredAlignments(state, calls, J0_TUNABLES), seed, J0_TUNABLES);
        j0Records += j0.records.length;
        const jf1 = playS7(state, withDeclaredAlignments(state, calls, JF1_TUNABLES), seed, JF1_TUNABLES);
        expect(jf1.records.some((r) => r.kind === "boxFeel"), `${fixture} ${seed}`).toBe(false);
        jf1Feels += jf1.records.filter((r) => r.kind === "pocketFeel").length;
        const jf = (): string => JSON.stringify(simulatePassPlayWith(state, declared, seed, JF_TUNABLES, { petitions: GRANTED_S7 }));
        expect(jf(), `${fixture} ${seed}`).toBe(jf());
        // P-18c's tree under the build's own petitions is the step-6 tree under the same stamp.
        expect(JSON.stringify(simulatePassPlay(state, calls, seed, ALL_OFF_S7_TUNABLES)), `${fixture} ${seed}`).toBe(
          JSON.stringify(simulatePassPlay(state, calls, seed, S7W_TUNABLES)),
        );
        expect(playS7(state, calls, seed, ALL_OFF_S7_TUNABLES).records).toEqual([]);
      }
    }
    expect(looks).toBeGreaterThan(0);
    expect(early).toBeGreaterThan(0);
    // MEASURED on these eight plays: 12 records under J0. Two of the plays (base s7-e1-d, bull rush s7-e1-c)
    // draw no look under J0 or J1, so the count is over the plays, not a play.
    expect(j0Records).toBeGreaterThan(0);
    // MEASURED on these eight plays: 6 `:feel` CHECKs under JF1
    // (`step7/build/logs/part-2.12/measure/run3/measure.log`).
    expect(jf1Feels).toBeGreaterThan(0);
  });
});

describe("ADR-089 step 7: the emission types are the petitions' text, over contracts' kinds and choices (type-level)", () => {
  const p = "qb1" as PlayerId;
  const r = "dl1" as PlayerId;
  const roll: RollDetail = { die: "d100", raw: 50, modifiers: [], total: 50, rngLabel: "g/sight/t0.0/dl1:sense" };

  it("P13 and P22: the three kinds are the petitions' words, beside the kinds before step 7, all contracts kinds", () => {
    expect([POCKET_SENSE_KIND, POCKET_FEEL_KIND, BOX_FEEL_KIND]).toEqual(["pocket_sense", "pocket_feel", "box_feel"]);
    const kinds: CheckKind[] = [POCKET_SENSE_KIND, POCKET_FEEL_KIND, BOX_FEEL_KIND, "pocket_movement", "arrival_contest"];
    const today: CheckKind = "pocket_movement";
    const widened: CheckKind = today;
    const look: CheckKind = POCKET_SENSE_KIND;
    const guess: CheckKind = POCKET_FEEL_KIND;
    // @ts-expect-error a tackle-box feel is not one kind with the guess: two kinds (contracts-guardian's c6)
    const oneKind: CheckKind = "pocket_guess";
    expect([kinds.length, widened, look, guess, oneKind]).toEqual([5, "pocket_movement", "pocket_sense", "pocket_feel", "pocket_guess"]);
  });

  it("P13's and P22's bands: EARLY, LATE or MISSED (NEVER is QB_HIT.seen false, never a band); LONG, SHORT or EXACT; OUTSIDE or INSIDE", () => {
    const sense: PocketSenseBand[] = ["EARLY", "LATE", "MISSED"];
    const feel: PocketFeelBand[] = ["LONG", "SHORT", "EXACT"];
    const box: BoxFeelBand[] = ["OUTSIDE", "INSIDE"];
    // @ts-expect-error NEVER is carried by QB_HIT.seen false, never by a band (AM-4)
    const never: PocketSenseBand = "NEVER";
    // @ts-expect-error his guess is long, short or exact, never late
    const late: PocketFeelBand = "LATE";
    expect([sense.length, feel.length, box.length, never, late]).toEqual([3, 3, 2, "NEVER", "LATE"]);
  });

  it("P14 and P15: SLIDE_POCKET and SIDESTEP widen the six before step 7; not SLIDE (the play cards' protection), and no FIGHT (published as HOLD)", () => {
    const choices: QbDecisionChoice[] = ["THROW", "HOLD", "STEP_UP", "SCRAMBLE", "THROWAWAY", "CHECKDOWN", "SLIDE_POCKET", "SIDESTEP"];
    const added: Step7Choice[] = ["SLIDE_POCKET", "SIDESTEP"];
    // @ts-expect-error HOLD is today's choice, on the stream already
    const hold: Step7Choice = "HOLD";
    // @ts-expect-error SLIDE is the play cards' slide protection, not his move
    const slide: QbDecisionChoice = "SLIDE";
    // @ts-expect-error FIGHT is published as HOLD (no P25)
    const fight: QbDecisionChoice = "FIGHT";
    const inContracts: QbDecisionChoice = "SLIDE_POCKET";
    const record: QbDecisionRecordS7 = { choice: "SIDESTEP", target: r };
    // @ts-expect-error a step-7 record carries a step-7 choice
    const today: QbDecisionRecordS7 = { choice: "HOLD" };
    // @ts-expect-error a side is LEFT or RIGHT
    const middle: QbDecisionRecordS7 = { choice: "SLIDE_POCKET", direction: "MIDDLE" };
    expect([choices.length, added.length, hold, slide, fight, inContracts, record.choice, today.choice, middle.choice]).toEqual([
      8,
      2,
      "HOLD",
      "SLIDE",
      "FIGHT",
      "SLIDE_POCKET",
      "SIDESTEP",
      "HOLD",
      "SLIDE_POCKET",
    ]);
    // The log writes every choice, the two step-7 ones too.
    const { log: l } = log();
    for (const choice of choices) l.qbDecision(choice);
    expect(l.drain()).toHaveLength(8);
  });

  it("the emission shapes: a look's and a guess's actors the quarterback then the rusher, a box feel's the quarterback alone; a guess has no target", () => {
    const sense: PocketSenseEmission = { checkKind: POCKET_SENSE_KIND, actors: [p, r], roll, target: 36, tier: "SUCCESS", band: "LATE", margin: 14, testsAttrs: [] };
    // @ts-expect-error a look names the quarterback and the rusher
    const lone: PocketSenseEmission = { checkKind: POCKET_SENSE_KIND, actors: [p], roll, target: 36, tier: "SUCCESS", band: "LATE", margin: 14, testsAttrs: [] };
    // @ts-expect-error a box feel names the quarterback alone
    const pair: BoxFeelEmission = { checkKind: BOX_FEEL_KIND, actors: [p, r], roll, target: 25, tier: "SUCCESS", band: "INSIDE", margin: 25, testsAttrs: [] };
    // @ts-expect-error a guess has no target
    const target: PocketFeelEmission = { checkKind: POCKET_FEEL_KIND, actors: [p, r], roll, target: 50, tier: "TIE", band: "EXACT", margin: 0, testsAttrs: [] };
    // @ts-expect-error exactOptionalPropertyTypes: rollRef: undefined is refused (a bull rusher's guess carries none)
    const undef: PocketFeelEmission = { checkKind: POCKET_FEEL_KIND, actors: [p, r], roll, tier: "TIE", band: "EXACT", margin: 0, testsAttrs: [], rollRef: undefined };
    // @ts-expect-error a look's kind is pocket_sense
    const kind: PocketSenseEmission = { checkKind: POCKET_FEEL_KIND, actors: [p, r], roll, target: 36, tier: "SUCCESS", band: "LATE", margin: 14, testsAttrs: [] };
    expect([sense, lone, pair, target, undef, kind].map((c) => c.checkKind)).toEqual(["pocket_sense", "pocket_sense", "box_feel", "pocket_feel", "pocket_feel", "pocket_feel"]);
  });
});

/**
 * ADR-089 step 7 on shape L (E5; `l-design.md` D1): the refusal of the sight and feel blocks on the gradual clock
 * lifts only behind `STEP7_ON_L_BUILT`, which is false until the owner's typed contracts yes lands the push
 * registration's doc text. A test grants it through `ContractPetitions.STEP7_ON_L`.
 */
describe("ADR-089 step 7 on shape L: the refusal lifts behind STEP7_ON_L_BUILT only", () => {
  const onL = (block: string): string =>
    `@ff/engine: ${block} on shape L (passRush.repClock), which has no push window: a PUSH rusher there is a rep that reported BEATEN before it won; ${ON_SHAPE_S_ONLY}`;
  const withR = (base: Tunables, R: number): Tunables => ({ ...base, passRush: { ...base.passRush, repClock: { fullExpressionSeconds: R } } });
  /** Fourteen values of R, 3 s to 9.5 s in half seconds (CHOSEN: a stand-in for the grid's L points; the engine reads only a positive R). */
  const R_POINTS = Array.from({ length: 14 }, (_, k) => 3 + 0.5 * k);
  const GRANTED_NOT_L: ContractPetitions = Object.freeze({ ...GRANTED_S7, STEP7_ON_L: false });

  it("the constant is false in this build, and a set that leaves the grant out reads it", () => {
    expect(STEP7_ON_L_BUILT).toBe(false);
    for (const tunables of [J0L_TUNABLES, JFL_TUNABLES]) {
      expect(refusalUnder(tunables)).toBe(onL(SIGHT_BLOCK));
      expect(refusalUnder(tunables, GRANTED_S7)).toBe(onL(SIGHT_BLOCK));
      expect(refusalUnder(tunables, GRANTED_NOT_L)).toBe(onL(SIGHT_BLOCK));
    }
    expect(refusalUnder(withStep7(S7LW_TUNABLES, { sight: {}, feel: FEEL_TRUTH }), GRANTED_NOT_L)).toBe(onL(SIGHT_BLOCK));
    expect(refusalUnder(withStep7(S7LW_TUNABLES, { feel: FEEL_TRUTH }), GRANTED_NOT_L)).toBe(onL(FEEL_BLOCK));
  });

  it("with the constant granted, every part on shape L is read at each of fourteen R, carrying its blocks", () => {
    for (const R of R_POINTS) {
      for (const [name, tunables] of [["J0", J0L_TUNABLES], ["JF", JFL_TUNABLES], ["all off", ALL_OFF_S7L_TUNABLES], ["sight alone, empty", withStep7(S7LW_TUNABLES, { sight: {} })]] as const) {
        const r = pocketRulesUnder(withR(tunables, R), GRANTED_S7_L);
        if (r.kind !== "L") throw new Error(`${name} at R ${R}: not L`);
        expect(r.repClock.fullExpressionSeconds, name).toBe(R);
        expect(r.sight, name).toEqual(tunables.pocket.sight);
        expect(r.feel, name).toEqual(tunables.pocket.feel);
      }
    }
  });

  it("with the constant granted, every other refusal still fires on shape L", () => {
    const grant = GRANTED_S7_L;
    // Without its stamp.
    const unstamped: Tunables = { ...J0L_TUNABLES };
    delete (unstamped as { engineRules?: unknown }).engineRules;
    expect(refusalUnder(unstamped, grant)).toContain("without its rules stamp (engineRules { name, overlayDigest })");
    // The feel block without the sight block; either without the outs block.
    expect(refusalUnder(withStep7(withOuts(S7LW_TUNABLES, OUTS_UNSEEN), { feel: FEEL_FILED }), grant)).toContain(`${FEEL_BLOCK} without ${SIGHT_BLOCK}`);
    const noOuts: Tunables = { ...J0L_TUNABLES, pocket: { ...J0L_TUNABLES.pocket } };
    delete (noOuts.pocket as { outs?: unknown }).outs;
    expect(refusalUnder(noOuts, grant)).toContain(`${SIGHT_BLOCK} without the outs block`);
    // Under legacy, on kind T, and on shape S without its push window the words are the old ones, the grant or not.
    expect(refusalUnder(withStep7(DEFAULT_TUNABLES, { sight: {} }), grant)).toContain("without a block clock");
    expect(refusalUnder(withStep7(T_TUNABLES, { sight: {} }), grant)).toContain("kind T");
    expect(refusalUnder(withStep7(S6S_TUNABLES, { sight: SIGHT_FILED }), grant)).toContain("on shape S without the push window");
    // A bundle carrying both block clocks is still refused.
    const both: Tunables = { ...J0L_TUNABLES, passRush: { ...J0L_TUNABLES.passRush, beatClock: BEAT_CLOCK_WITH_WINDOW } };
    expect(refusalUnder(both, grant)).toContain("both block clocks");
  });

  it("the grant changes nothing for shape S, and no tree of steps 1 to 6 on L reads a block", () => {
    const s = pocketRulesUnder(J0_TUNABLES, GRANTED_S7_L);
    if (s.kind !== "S") throw new Error("not S");
    expect(s).toEqual(pocketRulesUnder(J0_TUNABLES, GRANTED_S7));
    for (const base of [S6L_TUNABLES, S5L_TUNABLES, S4L_TUNABLES, L5_TUNABLES]) {
      const l = pocketRulesUnder(base, GRANTED_S7_L);
      if (l.kind !== "L") throw new Error("not L");
      expect([l.sight, l.feel]).toEqual([undefined, undefined]);
    }
  });
});


describe("ADR-089 step 7 on shape L: the constant and the contracts doc text", () => {
  it("STEP7_ON_L_BUILT stays false until the owner's typed contracts yes lands the push registration's doc text; the flip is a separate, later commit", () => {
    // `l-design.md` section 3, E7: the constant flips to true only after the doc-text petition (events.ts's push-window
    // sentences, the P17 pattern) has landed in contracts, by an edit that also adds the matching constant for
    // calibration's mirror. Until then the refusal on L keeps its old words (the tests above).
    expect(STEP7_ON_L_BUILT).toBe(false);
  });
});
