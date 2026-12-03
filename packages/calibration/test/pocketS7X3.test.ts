/**
 * ADR-089 step 7, plan §3.2 ("The X3 shadow reader") and §8.2 S-22 (`s7.x3`, `proof:x3-permutation`):
 * X3 (`src/pocket/s7X3.ts`) on constructed J0 plays, and its binding to J0.
 *
 * The plays are built in the fields X3 reads: the threats, ticks, decisions and dodges in the engine's
 * shape (`s7Fixtures.ts`), and each look a `pocket_sense` CHECK carrying the face, margin, band and
 * target X3 compares, the from-class its roll names, and its label's tick, rusher and label. What X3
 * does not read is not in the engine's shape: a look's awareness modifier is named "awareness (look)"
 * with no attribute (the engine writes "QB awareness (look)" with its attribute), its tier is TIE
 * whatever its margin, every look's label names play 1, and every block carries the one rush `RUSH_A`
 * whatever the play's own rushers. Each look's margin and band are the restated look function's at its
 * face (awareness 50, no trait, the test target 50, J0's tree on the test's targets; faces 100 and 1,
 * CHOSEN, as `pocketS7Restated.test.ts` uses them), so a clean game passes both checks as played and
 * permuted.
 * Each failing fixture changes one thing and fails the check that reads it, in both runs; a mutant
 * restatement that reads the call or its disguise fails the permuted run alone, which shows that the
 * permutation reaches what it guards. One legacy game on a four-team flat league (DEFAULT_TUNABLES, no
 * step-7 arm) gives the defense block as the engine writes it. The test on a game J0 plays waits for the
 * lift and the look target, as `pocketS7Parity.test.ts`'s fixture test does (plan §10.1 item 11).
 */
import type { MatchEventEnvelope, PlayerState } from "@ff/contracts";
import { createMatchState, DEFAULT_TUNABLES, simulateGame, type Tunables } from "@ff/engine";
import { describe, expect, it } from "vitest";
import { frozenCallerPair } from "../src/caller/frozen.js";
import { FROZEN_FOURTH_DOWN, FROZEN_TENDENCIES } from "../src/caller/frozenTendencies.js";
import { buildFixture, buildFixtures } from "../src/harness/schedule.js";
import { buildFlatLeague } from "../src/league/flat.js";
import { indexLeague } from "../src/league/snapshot.js";
import { buildStep7Arm, STEP7_ARM_DEFS, step7ArmDef, step7ArmRefusal } from "../src/pocket/arms.js";
import { CLAUSES, PROOFS } from "../src/pocket/bands.js";
import { genSeason } from "../src/pocket/corpus.js";
import { registryAttr } from "../src/pocket/freeRun.js";
import { playersOfSnapshot } from "../src/pocket/m6Contact.js";
import { recordedStep7Targets, RECOMMENDED_FEEL_OPTIONS } from "../src/pocket/rules.js";
import { fromNamedOnRoll, LOOK_CONSTANTS, lookAt, lookClosenessOf, lookModifierOf, lookScheduleInputsOf, lookScheduleOf, type LookFrom, type LookLabel } from "../src/pocket/s7Restated.js";
import {
  emptyX3Fold,
  foldX3Game,
  permutedDefenseOf,
  withDefense,
  X3_CALL_KEYS,
  X3_CLAUSE,
  X3_DISGUISE_KEYS,
  X3_FAULT_KEYS,
  X3_HELD_KEYS,
  X3_PROOF,
  x3LineOf,
  x3Refusal,
  x3VerdictOf,
  type DefensePermutation,
  type X3Fold,
  type X3Options,
  type X3Restatement,
} from "../src/pocket/s7X3.js";
import { STEP7_AMENDMENTS_PIN } from "../src/pocket/step7.js";
import { playsOf } from "../src/pocket/throwClass.js";
import { constructedGame, decision, ev, pursuit, tick, type Body } from "./s6Fixtures.js";
import { dodge, dodgeLabel, S7, S7_GRANTED, step7TreeOf, threat7, tl } from "./s7Fixtures.js";

const J0 = step7TreeOf("J0");
const J0_ARM = step7ArmDef("J0")!;
/** The test's look target (`S7_TEST_TARGETS.look`), which J0's tree on the test's targets carries. */
const TARGET = 50;
const AWARENESS = String(registryAttr("awareness"));
const qbWith = (awareness: number): PlayerState =>
  ({ bio: { id: "qb", position: "QB" }, attributes: { kind: "true", values: { [AWARENESS]: awareness }, traits: new Set<string>() } }) as unknown as PlayerState;
const PLAYERS: ReadonlyMap<string, PlayerState> = new Map([["qb", qbWith(50)]]);
/** Faces (CHOSEN): 100 registers on every look these plays draw (his remaining time at most 2 s), 1 misses. */
const HIT = 100;
const MISS = 1;

interface DrawnOptions {
  readonly margin?: number;
  readonly band?: string;
  readonly target?: number;
  /** The from-class the roll names (`null`: none); the restated class's own by default (`fromNamedOnRoll`). */
  readonly named?: LookFrom | null;
}

/**
 * A look built in the fields X3 reads (see the header): its face, margin, band and target, the from-class
 * its roll names, and its label's tick, rusher and label; its margin and band the restated look's at
 * `face`. Its awareness modifier is not named as the engine names it, and its tier is TIE.
 */
function drawn(rusher: string, t: number, label: LookLabel, from: LookFrom, r10: number, face: number, o: DrawnOptions = {}): Body {
  const at = lookAt({ awareness: 50, trait: false, from, r10, face }, TARGET);
  const named = o.named === undefined ? fromNamedOnRoll(from) : (o.named ?? undefined);
  const closeness = lookClosenessOf(r10);
  const modifiers = [
    { source: "awareness (look)", value: lookModifierOf(50, false) },
    ...(named === undefined ? [] : [{ source: `from ${named} (look)`, value: LOOK_CONSTANTS.fromTerm[named] }]),
    ...(closeness === 0 ? [] : [{ source: "closeness (look)", value: closeness }]),
  ];
  return ev("CHECK", {
    checkKind: "pocket_sense",
    actors: ["qb", rusher],
    roll: { die: "d100", raw: face, modifiers, total: face + modifiers.reduce((s, m) => s + m.value, 0), rngLabel: `g:play:1/sight/${tl(t)}/${rusher}:${label}` },
    target: o.target ?? TARGET,
    tier: "TIE",
    band: o.band ?? at.band,
    margin: o.margin ?? at.margin,
    testsAttrs: [AWARENESS],
  });
}

const ARC = { approach: "ARC", alignment: "EDGE" } as const;
const FREE_INSIDE = { approach: "FREE", alignment: "INTERIOR", origin: "UNBLOCKED" } as const;

/** A won SIDESTEP on `rusher` at `t`: the decision, the dodge, and his threat DELAYED to `eta` naming the dodge. */
function wonDodge(rusher: string, t: number, eta: number): Body[] {
  return [decision("SIDESTEP"), dodge(rusher, t, true), threat7(rusher, "DELAYED", eta, { ...ARC, rollRef: dodgeLabel(rusher, t) })];
}

/** Play 1: a snap look, two beat looks, top-of-tick looks, a step-up's :return, and a won dodge on a tick he was looked at (no :return drawn). */
const STEP_UP: readonly Body[] = [
  threat7("fr", "TRAVELLING", 1.5, FREE_INSIDE),
  drawn("fr", 0, "sense", "FRONT", 15, HIT),
  tick(0.5),
  threat7("r1", "TRAVELLING", 2.5, ARC),
  threat7("w", "TRAVELLING", 2.0, ARC),
  drawn("w", 0.5, "sense", "SIDE", 15, MISS),
  drawn("r1", 0.5, "sense", "SIDE", 20, HIT),
  tick(1.0),
  drawn("w", 1.0, "sense", "SIDE", 10, MISS),
  decision("STEP_UP"),
  threat7("r1", "DELAYED", 3.0, ARC),
  threat7("w", "DELAYED", 2.5, ARC),
  drawn("r1", 1.0, "return", "BEHIND", 20, MISS),
  tick(1.5),
  drawn("w", 1.5, "sense", "BEHIND", 10, MISS),
  drawn("r1", 1.5, "sense", "BEHIND", 15, MISS),
  ...wonDodge("w", 1.5, 3.0),
  tick(2.0),
  drawn("r1", 2.0, "sense", "BEHIND", 10, MISS),
  drawn("w", 2.0, "sense", "BEHIND", 10, MISS),
];

/** Play 2: a man looked at from the snap until a LATE look, and a won dodge's :return. */
const DODGE: readonly Body[] = [
  threat7("a", "TRAVELLING", 1.5, FREE_INSIDE),
  drawn("a", 0, "sense", "FRONT", 15, MISS),
  tick(0.5),
  drawn("a", 0.5, "sense", "FRONT", 10, MISS),
  threat7("w", "TRAVELLING", 1.5, ARC),
  drawn("w", 0.5, "sense", "SIDE", 10, HIT),
  tick(1.0),
  drawn("a", 1.0, "sense", "FRONT", 5, HIT),
  tick(1.5),
  ...wonDodge("w", 1.5, 2.0),
  drawn("w", 1.5, "return", "BEHIND", 5, MISS),
  tick(2.0),
];

/** Play 3: no look once he has escaped. */
const PURSUIT: readonly Body[] = [
  tick(0.5),
  threat7("s", "TRAVELLING", 2.5, ARC),
  drawn("s", 0.5, "sense", "SIDE", 20, MISS),
  tick(1.0),
  drawn("s", 1.0, "sense", "SIDE", 15, MISS),
  pursuit(1.0, 3.0, "g:play:1/movement/t1.0:scramble"),
  tick(1.5),
  tick(2.0),
];

/** Play 4: a bull rusher registered in his push window, so no look is drawn. */
const PUSH: readonly Body[] = [tick(0.5), tick(1.0), threat7("p", "TRAVELLING", 2.0, { approach: "PUSH", alignment: "INTERIOR", origin: "WON_REP" }), tick(1.5), tick(2.0)];

const BODIES: readonly (readonly Body[])[] = [STEP_UP, DODGE, PURSUIT, PUSH];

const RUSH_A = [
  { rusher: "r1", move: "SPEED", alignment: "EDGE", side: "LEFT" },
  { rusher: "w", move: "SPEED", alignment: "EDGE", side: "RIGHT" },
  { rusher: "fr", move: "BULL", alignment: "INTERIOR", side: "LEFT", gap: "A" },
];
const SHOWN_A = [
  { rusher: "r1", alignment: "EDGE", side: "LEFT" },
  { rusher: "w", alignment: "EDGE", side: "RIGHT" },
  { rusher: "fr", alignment: "INTERIOR", side: "LEFT", gap: "A" },
];
/** Team A's first call, in the engine's block shape (`PLAY_START.defense`). */
const CALL_1: Readonly<Record<string, unknown>> = {
  team: "A",
  call: "Cover 2 Sink",
  personnel: "Nickel",
  front: "Over",
  coverage: "ZONE",
  assignments: [{ defender: "cb1", kind: "ZONE", zone: "FLAT_L" }],
  shownAssignments: [{ defender: "cb1", kind: "ZONE", zone: "FLAT_L" }],
  tags: [],
  rush: RUSH_A,
  shownRush: SHOWN_A,
  unaccountedRushers: ["fr"],
  blitzDisguise: "STANDARD",
  coverageDisguise: "BASIC",
  stunts: [],
};
/** Another call and disguise of team A's. */
const CALL_2: Readonly<Record<string, unknown>> = {
  ...CALL_1,
  call: "Cover 0",
  front: "Under",
  coverage: "MAN",
  assignments: [{ defender: "cb1", kind: "MAN", target: "wr1" }],
  shownAssignments: [{ defender: "cb1", kind: "ZONE", zone: "DEEP_HALF_L" }],
  tags: [{ kind: "PRESSURE", id: "FIRE", name: "Fire" }],
  blitzDisguise: "ZERO",
  coverageDisguise: "LATE_ROTATION",
};
/** CALL_1's call under another disguise. */
const CALL_3: Readonly<Record<string, unknown>> = { ...CALL_1, shownAssignments: [{ defender: "cb1", kind: "ZONE", zone: "DEEP_HALF_L" }], blitzDisguise: "DELAYED", coverageDisguise: "ROTATED" };
/** CALL_1 with another assignment: another call of the same concept, under the same disguise. */
const SAME_CONCEPT: Readonly<Record<string, unknown>> = { ...CALL_1, assignments: [{ defender: "cb1", kind: "MAN", target: "wr2" }] };
/** CALL_1 with another shown assignment: the same call under another disguise with the same disguise rows. */
const SAME_ROWS: Readonly<Record<string, unknown>> = { ...CALL_1, shownAssignments: [{ defender: "cb1", kind: "ZONE", zone: "DEEP_HALF_L" }] };
/** Both: the same concept and the same disguise rows, another part of each. */
const SAME_PART: Readonly<Record<string, unknown>> = { ...SAME_CONCEPT, shownAssignments: SAME_ROWS["shownAssignments"] };
/** The other defense's call (team B). */
const CALL_B: Readonly<Record<string, unknown>> = { ...CALL_2, team: "B", call: "Cover 4" };
const DEFENSES: readonly unknown[] = [CALL_1, CALL_2, CALL_3, CALL_B];

/** The plays as one game, each with its own defense block (the constructed game writes one block for every play). */
function gameOf(bodies: readonly (readonly Body[])[] = BODIES, defenses: readonly unknown[] = DEFENSES, rules: string = S7): MatchEventEnvelope[] {
  return constructedGame("g", bodies.map((body) => ({ rules, body }))).map((e) => {
    if (e.event.type !== "PLAY_START") return e;
    const n = Number(String((e.event as { readonly playId?: unknown }).playId).split(":").pop());
    const payload = { ...(e.event.payload as Record<string, unknown>), defense: defenses[n - 1] };
    return { ...e, event: { ...e.event, payload } } as MatchEventEnvelope;
  });
}

function foldOf(events: readonly MatchEventEnvelope[], o: { readonly players?: ReadonlyMap<string, PlayerState>; readonly options?: X3Options } = {}): X3Fold {
  const fold = emptyX3Fold(J0_ARM, J0);
  foldX3Game(fold, events, o.players ?? PLAYERS, J0, o.options);
  return fold;
}
const counts = (f: X3Fold): Record<string, number> => Object.fromEntries(X3_FAULT_KEYS.map((k) => [k, f.faults[k].n]));
const CLEAN = { margin: 0, schedule: 0, marginPermuted: 0, schedulePermuted: 0 };

const isLookOn = (key: string) => (b: Body): boolean => b.type === "CHECK" && String((b.payload as { readonly roll?: { readonly rngLabel?: unknown } }).roll?.rngLabel).endsWith(`/sight/${key}`);
/** `body` with the look on `key` (`t0.5/r1:sense`) replaced by what `f` gives for it. */
function editLook(body: readonly Body[], key: string, f: (b: Body) => readonly Body[]): Body[] {
  const i = body.findIndex(isLookOn(key));
  if (i < 0) throw new Error(`no look on ${key}`);
  return [...body.slice(0, i), ...f(body[i]!), ...body.slice(i + 1)];
}
/** `body` with the looks on `a` and `b` swapped. */
function swapLooks(body: readonly Body[], a: string, b: string): Body[] {
  const i = body.findIndex(isLookOn(a));
  const j = body.findIndex(isLookOn(b));
  const out = [...body];
  out[i] = body[j]!;
  out[j] = body[i]!;
  return out;
}
const withPayload = (b: Body, extra: Readonly<Record<string, unknown>>): Body => ev(b.type, { ...(b.payload as Record<string, unknown>), ...extra });
/** `b` with its roll's face (`raw`) removed. */
function withoutFace(b: Body): Body {
  const payload = b.payload as Record<string, unknown>;
  const roll: Record<string, unknown> = { ...(payload["roll"] as Record<string, unknown>) };
  delete roll["raw"];
  return ev(b.type, { ...payload, roll });
}
const marginOf = (b: Body): number => (b.payload as { readonly margin: number }).margin;
/** The four plays with play `i` (0-based) replaced. */
const playsWith = (i: number, body: readonly Body[]): (readonly Body[])[] => BODIES.map((b, j) => (j === i ? body : b));
const startOf = (events: readonly MatchEventEnvelope[]): Record<string, unknown> => (events.find((e) => e.event.type === "PLAY_START")!.event.payload as Record<string, unknown>);
const throwsOnRead = new Proxy(
  {},
  Object.fromEntries(
    (["get", "has", "ownKeys", "getOwnPropertyDescriptor", "getPrototypeOf"] as const).map((trap) => [
      trap,
      () => {
        throw new Error(`the restatement read PLAY_START.defense (${trap})`);
      },
    ]),
  ),
);
function deepFreeze<T>(v: T): T {
  if (typeof v === "object" && v !== null && !Object.isFrozen(v)) {
    Object.freeze(v);
    for (const x of Object.values(v as object)) deepFreeze(x);
  }
  return v;
}

/** One legacy game on a four-team flat league (DEFAULT_TUNABLES: no step-7 arm), for the defense block as the engine writes it. */
function legacyGame(): { readonly events: readonly MatchEventEnvelope[]; readonly players: ReadonlyMap<string, PlayerState> } {
  const index = indexLeague(buildFlatLeague({ teams: 4 }));
  const fixture = buildFixtures(index, { kind: "SYNTHETIC_ROUND_ROBIN", rounds: 1, season: 2024 })[0]!;
  const built = buildFixture(index, fixture);
  const coordinates = { season: built.fixture.season, week: built.fixture.week, home: built.fixture.home, away: built.fixture.away };
  const pair = frozenCallerPair({ tendencies: FROZEN_TENDENCIES, fourthDown: FROZEN_FOURTH_DOWN, homeDepthChart: built.homeDepthChart, awayDepthChart: built.awayDepthChart });
  const state = createMatchState(coordinates, built.snapshot, DEFAULT_TUNABLES);
  const result = simulateGame(state, { coordinates, snapshot: built.snapshot, callers: { home: pair.home, away: pair.away } }, "x3-defense-block", DEFAULT_TUNABLES);
  return { events: result.events, players: playersOfSnapshot(built.snapshot) };
}

/** Every pass play's defense block in a game, in play order. */
function passBlocks(events: readonly MatchEventEnvelope[]): readonly Record<string, unknown>[] {
  return playsOf(events)
    .flatMap((s) => s.events.filter((e) => e.event.type === "PLAY_START").map((e) => e.event.payload as Record<string, unknown>))
    .filter((p) => p["kind"] === "PASS_PLAY_V1" && typeof p["defense"] === "object" && p["defense"] !== null)
    .map((p) => p["defense"] as Record<string, unknown>);
}

describe("ADR-089 step 7, S-22: X3 answers s7.x3 on J0's own streams, and on no other arm", () => {
  it("answers the filed clause s7.x3 through proof:x3-permutation, a structural clause", () => {
    const clause = CLAUSES.find((c) => c.id === X3_CLAUSE);
    expect(clause).toMatchObject({ id: "s7.x3", comparator: X3_PROOF, kind: "structural" });
    expect(PROOFS[X3_PROOF]).toBeDefined();
  });

  it("opens only for an arm whose graded clauses carry s7.x3 (J0 alone of the step-7 arms) under the registration by looks, and folds only with the look target it opened with", () => {
    expect(STEP7_ARM_DEFS.filter((d) => x3Refusal(d, J0) === undefined).map((d) => d.id)).toEqual(["J0"]);
    expect(() => emptyX3Fold(step7ArmDef("J1")!, J0)).toThrow(/graded clauses carry s7\.x3/);
    expect(x3Refusal(J0_ARM, step7TreeOf("J10"))).toMatch(/LOOKS.*ONE_ROLL/);
    expect(() => emptyX3Fold(J0_ARM, step7TreeOf("J10"))).toThrow(/ONE_ROLL/);
    expect(emptyX3Fold(J0_ARM, J0)).toMatchObject({ arm: "J0", target: TARGET, games: 0, plays: 0, looks: 0 });
    const sight = J0.pocket.sight!;
    const at60 = { ...J0, pocket: { ...J0.pocket, sight: { ...sight, registration: { ...sight.registration, target: 60 } } } } as unknown as Tunables;
    expect(() => foldX3Game(emptyX3Fold(J0_ARM, J0), gameOf(), PLAYERS, at60)).toThrow(/look target 50, and this game's tunables carry 60/);
  });
});

describe("ADR-089 step 7, S-22: the permutation of the call and its disguise (AM-20 x3, CHOSEN)", () => {
  it("takes the first of the same defense's other calls with another concept, and the first other disguise with another disguise row, each on its own; the held keys, the team and any other key stay as played", () => {
    const p = permutedDefenseOf({ ...CALL_1, extra: 7 }, [CALL_3, CALL_B, CALL_2]);
    expect([p.call, p.disguise]).toEqual(["OTHER", "OTHER"]);
    const d = p.defense as Record<string, unknown>;
    // CALL_3 carries CALL_1's call and CALL_B is the other defense's, so the call is CALL_2's; CALL_3's disguise rows are the first that differ.
    for (const k of X3_CALL_KEYS) expect(d[k], k).toEqual(CALL_2[k]);
    for (const k of X3_DISGUISE_KEYS) expect(d[k], k).toEqual(CALL_3[k]);
    for (const k of X3_HELD_KEYS) expect(d[k], k).toEqual(CALL_1[k]);
    expect(d["team"]).toBe("A");
    expect(d["extra"]).toBe(7);
  });

  it("takes another concept over a call of the same concept placed before it, and another disguise row over a disguise with the same rows placed before it; with only those, takes the first as another part only", () => {
    const part = (p: { readonly defense: unknown }, keys: readonly string[]): Record<string, unknown> => Object.fromEntries(keys.map((k) => [k, (p.defense as Record<string, unknown>)[k]]));
    const ofBlock = (b: Readonly<Record<string, unknown>>, keys: readonly string[]): Record<string, unknown> => Object.fromEntries(keys.map((k) => [k, b[k]]));
    const conceptFirst = permutedDefenseOf(CALL_1, [SAME_CONCEPT, CALL_2]);
    expect(conceptFirst.call).toBe("OTHER");
    expect(part(conceptFirst, X3_CALL_KEYS)).toEqual(ofBlock(CALL_2, X3_CALL_KEYS));
    const conceptOnly = permutedDefenseOf(CALL_1, [SAME_CONCEPT]);
    expect([conceptOnly.call, conceptOnly.disguise]).toEqual(["OTHER_PART", "SYNTHETIC"]);
    expect(part(conceptOnly, X3_CALL_KEYS)).toEqual(ofBlock(SAME_CONCEPT, X3_CALL_KEYS));
    const rowsFirst = permutedDefenseOf(CALL_1, [SAME_ROWS, CALL_3]);
    expect(rowsFirst.disguise).toBe("OTHER");
    expect(part(rowsFirst, X3_DISGUISE_KEYS)).toEqual(ofBlock(CALL_3, X3_DISGUISE_KEYS));
    const rowsOnly = permutedDefenseOf(CALL_1, [SAME_ROWS]);
    expect([rowsOnly.call, rowsOnly.disguise]).toEqual(["SYNTHETIC", "OTHER_PART"]);
    expect(part(rowsOnly, X3_DISGUISE_KEYS)).toEqual(ofBlock(SAME_ROWS, X3_DISGUISE_KEYS));
  });

  it("takes no block that differs from the play's only in personnel or what the protection left unaccounted as another call or disguise, and keeps both as played whatever it takes", () => {
    const heldOnly = permutedDefenseOf(CALL_1, [{ ...CALL_1, personnel: "Dime" }, { ...CALL_1, unaccountedRushers: [] }]);
    expect([heldOnly.call, heldOnly.disguise]).toEqual(["SYNTHETIC", "SYNTHETIC"]);
    const otherPersonnel = permutedDefenseOf(CALL_1, [{ ...CALL_2, personnel: "Dime", unaccountedRushers: ["w"] }]);
    expect([otherPersonnel.call, otherPersonnel.disguise]).toEqual(["OTHER", "OTHER"]);
    for (const p of [heldOnly, otherPersonnel, permutedDefenseOf(CALL_1, [])]) {
      for (const k of X3_HELD_KEYS) expect((p.defense as Record<string, unknown>)[k], k).toEqual(CALL_1[k]);
    }
  });

  it("makes one up from the play's own when the game holds no other: every value changed, a marker where nothing would change", () => {
    const p = permutedDefenseOf(CALL_1, [CALL_1, CALL_B]);
    expect([p.call, p.disguise]).toEqual(["SYNTHETIC", "SYNTHETIC"]);
    const d = p.defense as Record<string, unknown>;
    expect(d["call"]).toBe("Cover 2 Sink (x3)");
    expect(d["blitzDisguise"]).toBe("STANDARD (x3)");
    expect(d["rush"]).toEqual([...RUSH_A].reverse().map((r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, `${v} (x3)`]))));
    for (const k of [...X3_CALL_KEYS, ...X3_DISGUISE_KEYS]) {
      const empty = Array.isArray(CALL_1[k]) && (CALL_1[k] as readonly unknown[]).length === 0;
      if (empty) expect(d[k], k).toEqual([]);
      else expect(d[k], k).not.toEqual(CALL_1[k]);
    }
    for (const k of X3_HELD_KEYS) expect(d[k], k).toEqual(CALL_1[k]);
    expect(permutedDefenseOf({ team: "A" }, []).defense).toEqual({ team: "A", call: "x3 synthetic call", blitzDisguise: "x3 synthetic disguise" });
    expect(permutedDefenseOf(undefined, []).defense).toEqual({ call: "x3 synthetic call", blitzDisguise: "x3 synthetic disguise" });
  });

  it("never changes the blocks it reads, and withDefense changes PLAY_START.defense alone", () => {
    const one = deepFreeze(structuredClone(CALL_1));
    const two = deepFreeze(structuredClone(CALL_2));
    const before = JSON.stringify([one, two]);
    expect(() => permutedDefenseOf(one, [two])).not.toThrow();
    expect(() => permutedDefenseOf(one, [one])).not.toThrow();
    expect(JSON.stringify([one, two])).toBe(before);
    const play = playsOf(gameOf())[0]!.events;
    const swapped = withDefense(play, CALL_2);
    expect(startOf(swapped)["defense"]).toEqual(CALL_2);
    expect({ ...startOf(swapped), defense: CALL_1 }).toEqual(startOf(play));
    expect(swapped.slice(1)).toEqual(play.slice(1));
    expect("defense" in startOf(withDefense(play, undefined))).toBe(false);
    expect(startOf(play)["defense"]).toEqual(CALL_1);
  });

  it("names every key of the defense block the engine writes as the call, the disguise, a held key or the team (a legacy game on a four-team flat league), and finds another concept and another disguise row in that game for each of its pass plays, the held keys as played; X3 reads none of its plays", () => {
    const { events, players } = legacyGame();
    const blocks = passBlocks(events);
    // MEASURED: 96 pass blocks, every one OTHER for both parts, the held keys as played on every one (fb8e741's tree plus #410's
    // cal-b edits, 2026-12-03, kept log step7/fix410/build/logs/cal-b/x3-legacy-tiers.log); the floor holds about half.
    expect(blocks.length).toBeGreaterThanOrEqual(48);
    expect([...new Set(blocks.flatMap((b) => Object.keys(b)))].sort()).toEqual(["team", ...X3_CALL_KEYS, ...X3_HELD_KEYS, ...X3_DISGUISE_KEYS].sort());
    const sources = blocks.map((b, i) => {
      const p = permutedDefenseOf(b, [...blocks.slice(i + 1), ...blocks.slice(0, i)]);
      for (const k of X3_HELD_KEYS) expect((p.defense as Record<string, unknown>)[k], k).toEqual(b[k]);
      return `${p.call}/${p.disguise}`;
    });
    expect(sources.filter((s) => s !== "OTHER/OTHER")).toEqual([]);
    const fold = emptyX3Fold(J0_ARM, J0);
    foldX3Game(fold, events, players, J0);
    expect(fold).toMatchObject({ games: 1, plays: 0, looks: 0 });
    expect(x3VerdictOf(fold).verdict).toBe("NOT READ");
  });
});

describe("ADR-089 step 7, S-22: the fold on constructed J0 plays", () => {
  it("a clean game passes both checks, as played and with the call and disguise permuted, and reads a look of each label, from-class and cause", () => {
    const f = foldOf(gameOf());
    expect(x3VerdictOf(f)).toEqual({ verdict: "PASS", problems: [] });
    expect(counts(f)).toEqual(CLEAN);
    expect(f).toMatchObject({ arm: "J0", target: TARGET, games: 1, plays: 4, looks: 16, scheduled: 16 });
    expect(f.byLabel).toEqual({ sense: 14, return: 2 });
    expect(f.byFrom).toEqual({ FRONT: 4, SIDE: 6, BEHIND: 6 });
    expect(f.byCause).toEqual({ SNAP: 2, TICK: 8, BEAT: 4, RETURN: 2 });
    // Team A's three plays find another concept and another disguise row in the game; team B's one play finds none and gets made-up ones.
    expect(f.permuted).toEqual({ call: { OTHER: 3, OTHER_PART: 0, SYNTHETIC: 1 }, disguise: { OTHER: 3, OTHER_PART: 0, SYNTHETIC: 1 } });
  });

  it("counts each play's permuted call and disguise by tier, and the X3 line prints the counts, with a FAIL's problems after it", () => {
    expect(x3LineOf(foldOf(gameOf()))).toBe(
      "X3 (s7.x3, J0): PASS; 1 game(s), 4 play(s), 16 look(s), 16 scheduled; permuted calls: another concept 3, another part only 0, made up 1; permuted disguises: another disguise row 3, another part only 0, made up 1",
    );
    // Team A's blocks are CALL_1 twice and SAME_PART, so each of its plays finds another part only.
    const tiers = foldOf(gameOf(BODIES, [CALL_1, SAME_PART, CALL_1, CALL_B]));
    expect(tiers.permuted).toEqual({ call: { OTHER: 0, OTHER_PART: 3, SYNTHETIC: 1 }, disguise: { OTHER: 0, OTHER_PART: 3, SYNTHETIC: 1 } });
    expect(x3VerdictOf(tiers)).toEqual({ verdict: "PASS", problems: [] });
    expect(x3LineOf(tiers)).toMatch(/; permuted calls: another concept 0, another part only 3, made up 1; permuted disguises: another disguise row 0, another part only 3, made up 1$/);
    const failing = foldOf(gameOf(playsWith(0, editLook(STEP_UP, "t0.5/r1:sense", (b) => [withPayload(b, { margin: marginOf(b) + 1 })]))));
    const lines = x3LineOf(failing).split("\n");
    expect(lines[0]).toMatch(/^X3 \(s7\.x3, J0\): FAIL; 1 game\(s\), 4 play\(s\), 16 look\(s\), 16 scheduled; permuted calls: /);
    expect(lines.slice(1)).toEqual(x3VerdictOf(failing).problems.map((p) => `  ${p}`));
    expect(lines).toHaveLength(3);
  });

  it("gives each play the blocks of its own kind, in the game's play order after it and round to its start, and leaves a play of another kind out", () => {
    const seen: (readonly unknown[])[] = [];
    const recording: DefensePermutation = (defense, others) => {
      seen.push(others);
      return permutedDefenseOf(defense, others);
    };
    const inOrder = [
      [CALL_2, CALL_3, CALL_B],
      [CALL_3, CALL_B, CALL_1],
      [CALL_B, CALL_1, CALL_2],
      [CALL_1, CALL_2, CALL_3],
    ];
    foldOf(gameOf(), { options: { permute: recording } });
    expect(seen[1]).toEqual([CALL_3, CALL_B, CALL_1]);
    expect(seen).toEqual(inOrder);
    // A run play between plays 2 and 3 whose block differs from every other block: no pass play is given it.
    seen.length = 0;
    const run = gameOf([STEP_UP, DODGE, [tick(0.5)], PURSUIT, PUSH], [CALL_1, CALL_2, { ...CALL_2, call: "Run Blitz" }, CALL_3, CALL_B]).map((e) =>
      e.event.type === "PLAY_START" && (e.event as { readonly playId?: unknown }).playId === "g:play:3"
        ? ({ ...e, event: { ...e.event, payload: { ...(e.event.payload as Record<string, unknown>), kind: "RUN_PLAY_V1" } } } as MatchEventEnvelope)
        : e,
    );
    expect(foldOf(run, { options: { permute: recording } })).toMatchObject({ plays: 4, looks: 16 });
    expect(seen[1]).toEqual([CALL_3, CALL_B, CALL_1]);
    expect(seen).toEqual(inOrder);
  });

  it("is plain data, and the same game folded twice counts everything twice", () => {
    const f = foldOf(gameOf());
    expect(JSON.parse(JSON.stringify(f))).toEqual(f);
    const twice = emptyX3Fold(J0_ARM, J0);
    foldX3Game(twice, gameOf(), PLAYERS, J0);
    foldX3Game(twice, gameOf(), PLAYERS, J0);
    expect(twice).toMatchObject({ games: 2, plays: 2 * f.plays, looks: 2 * f.looks, scheduled: 2 * f.scheduled });
    expect(counts(twice)).toEqual(CLEAN);
  });

  const ONE_LOOK = { margin: 1, schedule: 0, marginPermuted: 1, schedulePermuted: 0 };
  const SCHEDULE = { margin: 0, schedule: 1, marginPermuted: 0, schedulePermuted: 1 };
  const BOTH = { margin: 1, schedule: 1, marginPermuted: 1, schedulePermuted: 1 };
  const FAR: readonly Body[] = [tick(0.5), threat7("far", "TRAVELLING", 13.0, ARC), drawn("far", 0.5, "sense", "SIDE", 125, MISS), tick(1.0), drawn("far", 1.0, "sense", "SIDE", 120, MISS)];
  const failing: readonly (readonly [string, readonly (readonly Body[])[], readonly unknown[], Record<string, number>, RegExp])[] = [
    ["a margin off by one", playsWith(0, editLook(STEP_UP, "t0.5/r1:sense", (b) => [withPayload(b, { margin: marginOf(b) + 1 })])), DEFENSES, ONE_LOOK, /g:play:1 r1@t0\.5:sense: drawn margin 41 EARLY, restated 40 EARLY/],
    ["a band that is not its margin's (LATE drawn as EARLY)", playsWith(1, editLook(DODGE, "t1.0/a:sense", (b) => [withPayload(b, { band: "EARLY" })])), DEFENSES, ONE_LOOK, /a@t1\.0:sense: drawn margin 90 EARLY, restated 90 LATE/],
    ["a target that is not the filed one (check B)", playsWith(2, editLook(PURSUIT, "t0.5/s:sense", (b) => [withPayload(b, { target: 49 })])), DEFENSES, ONE_LOOK, /its target 49, the overlay's filed 50/],
    ["a roll that names the wrong from-class", playsWith(0, editLook(STEP_UP, "t0.0/fr:sense", () => [drawn("fr", 0, "sense", "FRONT", 15, HIT, { named: "BEHIND" })])), DEFENSES, ONE_LOOK, /its roll names from BEHIND, the restated from-class is FRONT/],
    ["a SIDE look whose roll names a from-class (a term of 0 is left out)", playsWith(0, editLook(STEP_UP, "t0.5/w:sense", () => [drawn("w", 0.5, "sense", "SIDE", 15, MISS, { named: "SIDE" })])), DEFENSES, ONE_LOOK, /its roll names from SIDE, the restated from-class is SIDE \(named none\)/],
    ["a face outside the pinned grid (check A)", playsWith(2, editLook(PURSUIT, "t0.5/s:sense", () => [drawn("s", 0.5, "sense", "SIDE", 20, 0)])), DEFENSES, ONE_LOOK, /face 0\) lies outside the grid/],
    ["a remaining time outside the pinned grid (check A)", [FAR], [CALL_1], ONE_LOOK, /far@t0\.5:sense: its point \(awareness 50, trait off, SIDE, r10 125, face 1\) lies outside the grid/],
    ["a look missing", playsWith(2, editLook(PURSUIT, "t1.0/s:sense", () => [])), DEFENSES, SCHEDULE, /g:play:3: drawn 1 look\(s\) \[s@t0\.5:sense\], restated 2 \[s@t0\.5:sense, s@t1\.0:sense\]/],
    ["a look the scheduler does not give (at a man registered EARLY)", playsWith(1, editLook(DODGE, "t1.0/a:sense", (b) => [b, drawn("w", 1.0, "sense", "SIDE", 5, MISS)])), DEFENSES, BOTH, /w@t1\.0:sense: the restated scheduler gives no look at its key/],
    ["two looks out of order", playsWith(0, swapLooks(STEP_UP, "t0.5/w:sense", "t0.5/r1:sense")), DEFENSES, SCHEDULE, /drawn 9 look\(s\) \[fr@t0\.0:sense, r1@t0\.5:sense, w@t0\.5:sense/],
    ["a :return drawn as a :sense", playsWith(1, editLook(DODGE, "t1.5/w:return", () => [drawn("w", 1.5, "sense", "BEHIND", 5, MISS)])), DEFENSES, BOTH, /w@t1\.5:sense: the restated scheduler gives no look at its key/],
    ["a look whose roll carries no face (its raw removed)", playsWith(0, editLook(STEP_UP, "t0.5/w:sense", (b) => [withoutFace(b)])), DEFENSES, ONE_LOOK, /g:play:1 w@t0\.5:sense: its roll carries no face/],
  ];
  it.each(failing)("fails on %s, as played and permuted alike", (_name, bodies, defenses, expected, text) => {
    const f = foldOf(gameOf(bodies, defenses));
    expect(counts(f)).toEqual(expected);
    const verdict = x3VerdictOf(f);
    expect(verdict.verdict).toBe("FAIL");
    expect(verdict.problems.join("\n")).toMatch(text);
  });

  it("counts a play the restatement refuses as a fault of both checks in both runs", () => {
    const f = foldOf(gameOf(), { players: new Map() });
    expect(counts(f)).toEqual({ margin: 4, schedule: 4, marginPermuted: 4, schedulePermuted: 4 });
    expect(x3VerdictOf(f).problems.join("\n")).toMatch(/g:play:1: the restatement refused the play \(s7Restated: g:play:1: quarterback qb is not on the snapshot\)/);
  });

  // What each play's block was as played, for the two mutants below (a mutant reads what the real restatement never reads).
  const AS_PLAYED = new Map(DEFENSES.map((d, i) => [`g:play:${String(i + 1)}`, d as Record<string, unknown>]));
  const defenseOf = (events: readonly MatchEventEnvelope[]): Record<string, unknown> | undefined => startOf(events)["defense"] as Record<string, unknown> | undefined;

  it("fails only the permuted run of the margin check when a restated look reads the disguise: the permutation reaches it", () => {
    const readsDisguise: X3Restatement = {
      inputsOf: (events, players, tunables) => {
        const inputs = lookScheduleInputsOf(events, players, tunables);
        const same = defenseOf(events)?.["blitzDisguise"] === AS_PLAYED.get(inputs.playId)?.["blitzDisguise"];
        return same ? inputs : { ...inputs, awareness: inputs.awareness + 5 };
      },
      scheduleOf: lookScheduleOf,
    };
    const f = foldOf(gameOf(), { options: { restate: readsDisguise } });
    // awareness 55 adds 1 to every margin, and no band turns over at these faces, so every one of the 16 looks fails, the schedule none.
    expect(counts(f)).toEqual({ margin: 0, schedule: 0, marginPermuted: 16, schedulePermuted: 0 });
    expect(x3VerdictOf(f).problems.join("\n")).toMatch(/the call and disguise permuted: 16 fault\(s\), first g:play:1 fr@t0\.0:sense: drawn margin 70 EARLY, restated 71 EARLY/);
  });

  it("fails only the permuted runs when the restated scheduler reads the call: the schedule, and each drawn look it then gives none for", () => {
    const readsCall: X3Restatement = {
      inputsOf: (events, players, tunables) => {
        const inputs = lookScheduleInputsOf(events, players, tunables);
        const same = defenseOf(events)?.["call"] === AS_PLAYED.get(inputs.playId)?.["call"];
        return same ? inputs : { ...inputs, facts: inputs.facts.filter((x) => x.kind !== "STEP_UP") };
      },
      scheduleOf: lookScheduleOf,
    };
    const f = foldOf(gameOf(), { options: { restate: readsCall } });
    expect([f.faults.margin.n, f.faults.schedule.n, f.faults.schedulePermuted.n]).toEqual([0, 0, 1]);
    expect(f.faults.marginPermuted.n).toBeGreaterThan(0);
    expect(f.faults.schedulePermuted.first[0]).toMatch(/^g:play:1: drawn 9 look\(s\)/);
  });

  it("passes under every permutation of the call and disguise: another block, the other defense's, an empty one, none, and one that throws on any read", () => {
    const base = foldOf(gameOf());
    const blocks: readonly (readonly [string, unknown])[] = [
      ["another call", CALL_2],
      ["the other defense's call", CALL_B],
      ["an empty block", {}],
      ["no block", undefined],
      ["a block that throws on any read", throwsOnRead],
    ];
    for (const [name, block] of blocks) {
      const f = foldOf(gameOf(), { options: { permute: () => ({ defense: block, call: "OTHER", disguise: "OTHER" }) } });
      expect(x3VerdictOf(f).verdict, name).toBe("PASS");
      expect({ ...f, permuted: base.permuted }, name).toEqual(base);
      expect(f.permuted, name).toEqual({ call: { OTHER: 4, OTHER_PART: 0, SYNTHETIC: 0 }, disguise: { OTHER: 4, OTHER_PART: 0, SYNTHETIC: 0 } });
    }
  });

  it("reads no play whose stamp does not read step 7's facts, and a fold that read no look is NOT READ", () => {
    const s6 = foldOf(gameOf(BODIES, DEFENSES, "pocket-1.s6"));
    expect(s6).toMatchObject({ games: 1, plays: 0, looks: 0, scheduled: 0 });
    expect(x3VerdictOf(s6)).toEqual({ verdict: "NOT READ", problems: [] });
    const quiet = foldOf(gameOf([PUSH], [CALL_B]));
    expect(quiet).toMatchObject({ games: 1, plays: 1, looks: 0, scheduled: 0 });
    expect(counts(quiet)).toEqual(CLEAN);
    expect(x3VerdictOf(quiet)).toEqual({ verdict: "NOT READ", problems: [] });
  });
});

/** Why J0 may not play yet, or `undefined` once it may (as `pocketS7Parity.test.ts` holds its fixture test). */
function heldBy(id: string): string | undefined {
  const held = [
    ...(STEP7_AMENDMENTS_PIN === null ? ["FL3 is not committed (STEP7_AMENDMENTS_PIN is null), and no step-7 arm plays before it (step-7 plan §10.1 item 11)"] : []),
    ...[step7ArmRefusal(id)].filter((r): r is string => r !== undefined),
  ];
  return held.length === 0 ? undefined : held.join("; ");
}

/** Thrown by the visitor after the first game, to stop the season there. */
class FirstGame extends Error {}

describe("ADR-089 step 7, S-22: X3 on a game J0 plays (lifts with P13, P14, P15 and P21 and the look target)", () => {
  const held = heldBy("J0");
  it.skipIf(held !== undefined)(`seed set 1's first game on the generated league under J0's overlay passes X3, and its defense blocks carry no key X3 leaves unnamed${held === undefined ? "" : `; skipped until the lift: ${held}`}`, () => {
    const arm = buildStep7Arm(step7ArmDef("J0")!, RECOMMENDED_FEEL_OPTIONS, recordedStep7Targets(), S7_GRANTED);
    const fold = emptyX3Fold(J0_ARM, arm.tunables);
    let events: readonly MatchEventEnvelope[] = [];
    try {
      genSeason(
        1,
        (o, snapshot) => {
          events = o.events as readonly MatchEventEnvelope[];
          foldX3Game(fold, events, playersOfSnapshot(snapshot), arm.tunables);
          throw new FirstGame();
        },
        { tunables: arm.tunables },
      );
    } catch (e) {
      if (!(e instanceof FirstGame)) throw e;
    }
    expect(x3VerdictOf(fold)).toEqual({ verdict: "PASS", problems: [] });
    expect(fold.looks).toBeGreaterThan(0);
    expect([...new Set(passBlocks(events).flatMap((b) => Object.keys(b)))].sort()).toEqual(["team", ...X3_CALL_KEYS, ...X3_HELD_KEYS, ...X3_DISGUISE_KEYS].sort());
  });
});
