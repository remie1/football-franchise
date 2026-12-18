/**
 * ADR-089 step 7: THE ORCHESTRATOR'S RULINGS C, E, F AND G ON CALIBRATION'S READERS (FOR CAL-2 (2), (3)
 * and (4), restated at 72141b3), tested on constructed step-7 streams (`s7Fixtures.ts`) and on fixture
 * games played through the ADR-012 surface.
 *
 *  - **Ruling C** (FOR CAL-2 (2)(e)): on a tree whose sight block carries the contact choice (J6, J0)
 *    the throwaway rule's restatement lifts step 6's contest-tick bar (`contactChoiceLiftsBar`), in
 *    `throwawayLegalAt`, `throwawayAvailableAt`, S-15 and both must-act witnesses; off the leaf (H1,
 *    J3, P-18c's tree) the bar stands as at step 6; the floor and a route at its break stay required,
 *    on the leaf in each of those readers and a closing HOLD (R14 rulings-2: S-15 with a step-5 floor
 *    past the tick, both witnesses in the leaf's words).
 *  - **Ruling E** (FOR CAL-2 (3)(d); #410's Step 0 (h) item 5): calibration's `traitInSight` names
 *    LOOKS and ONE_ROLL (true on J0, J1 and J10, false on H0, J2, J7, J3 and P-18c). The engine's half
 *    is pinned in its own test (`pocketSigns.test.ts`, whose :351 and :359 hold every direction). The
 *    played half, s2's must-act self-check and witnesses on a holder's plays, each arm read with its own
 *    tunables, ties the two by behavior from the lift on, in the direction its negative control shows
 *    (the engine dropping the term where calibration keeps it). No engine source is read. H0's game
 *    plays now (its stamp is recorded) but does not exercise `traitInSight`: H0 has no sight block, so
 *    both packages keep the term there by construction. Its inverse control shows the witnesses catch
 *    the other direction (a reader dropping the term the engine keeps raises the closing-hold witness);
 *    J2's and J7's turn on at the lift. J0's, J1's, J2's, J7's and J10's plays wait on the lift by name
 *    (`P13_IN_CONTRACTS`, and for J10 `P13R_IN_CONTRACTS` and `P21R_IN_CONTRACTS`). Ruling E's unit
 *    tests (FOR CAL-2 (3)(c)) sit beside step 2's budget tests in `pocketStep2Stream.test.ts`.
 *  - **Rulings F and G** (FOR CAL-2 (4)(d)): `registeredAt` under ONE_ROLL, LOOKS, FIRST_LOOK and a bull
 *    rusher's push, and S-19's seen for a live catcher on a step-7 tree (FOR CAL-2 (4)(c)).
 *
 * No step-7 arm is played: the J trees are built on the test's own targets and petitions and only read
 * constructed streams (step-7 plan §10.1 item 11).
 */
import { traitId, type MatchEventEnvelope, type PlayerState } from "@ff/contracts";
import type { GameSnapshot, Tunables } from "@ff/engine";
import { describe, expect, it } from "vitest";
import { FROZEN_FOURTH_DOWN, FROZEN_TENDENCIES } from "../src/caller/frozenTendencies.js";
import { runOneGame } from "../src/harness/runGame.js";
import { buildFixture, buildFixtures } from "../src/harness/schedule.js";
import { buildFlatLeague } from "../src/league/flat.js";
import { indexLeague } from "../src/league/snapshot.js";
import { STEP7_PROBE_RATINGS } from "../src/pocket/arms.js";
import { cleanPocketOf, restatedFloorSeconds } from "../src/pocket/cleanPick.js";
import { registryAttr } from "../src/pocket/freeRun.js";
import { forcingRuleOf } from "../src/pocket/m2ForcingSource.js";
import { applyRatingOverrides } from "../src/pocket/ratingOverride.js";
import { P13_IN_CONTRACTS, P13R_IN_CONTRACTS, P21R_IN_CONTRACTS } from "../src/pocket/rules.js";
import { emptyMustActFold, forcedActsOf, mustActCheck, mustActPartsOf, readS2Play, s2ContextOf, s2PlaysOf, traitInSight, type S2Context } from "../src/pocket/s2Stream.js";
import type { S5Dropback } from "../src/pocket/s5Stream.js";
import { checkS6Play, emptyStep6LeagueFolds, indexed, type Step6LeagueFolds } from "../src/pocket/s6Checks.js";
import { contactChoiceLiftsBar, outsOf, readS6Play, throwawayAvailableAt, throwawayLegalAt } from "../src/pocket/s6Stream.js";
import { gradeAt, readS7Play, registeredAt, registeredBy, registrationKindOf, registrationOf, type S7Play } from "../src/pocket/s7Stream.js";
import { STEP1_CALLER } from "../src/pocket/step1.js";
import { dropbacksOf } from "../src/pocket/throwClass.js";
import { check, constructedGame, decision, onePlay, qbHit, route, status, throwaway, tick, type Body, type PlaySpec } from "./s6Fixtures.js";
import { contest, contestLabel, hit7, look, mustActPick, P18C_TREE, S7, step6TreeOf, step7TreeOf, threat7, tl } from "./s7Fixtures.js";

const H0 = step6TreeOf("H0");
const H1 = step6TreeOf("H1");
const J0 = step7TreeOf("J0");
const J3 = step7TreeOf("J3");
const J6 = step7TreeOf("J6");
const ON: readonly (readonly [string, Tunables])[] = [
  ["J6", J6],
  ["J0", J0],
];
const OFF: readonly (readonly [string, Tunables])[] = [
  ["H1", H1],
  ["J3", J3],
  ["P-18c", P18C_TREE],
];

/** A quarterback "qb" with every rating at the registry's fallback but pocketPatience 70, with or without the pocketAwareness trait. */
const PATIENCE = String(registryAttr("pocketPatience"));
const qbOf = (aware: boolean): PlayerState => ({ bio: { id: "qb", position: "QB" }, attributes: { kind: "true", values: { [PATIENCE]: 70 }, traits: new Set(aware ? [traitId("pocketAwareness") as unknown as string] : []) } }) as unknown as PlayerState;

/** The context a check reads, as `s2ContextOf` builds it, with the constructed quarterback. */
function ctxOf(tunables: Tunables, qb: PlayerState = qbOf(false)): S2Context {
  return {
    tunables,
    rule: forcingRuleOf(tunables),
    C: tunables.arrival.collapsingWithinSeconds,
    P: tunables.arrival.pressureWithinSeconds,
    forcing: new Set<string>(tunables.pocket.forcesDecision as readonly string[]),
    players: new Map([["qb", qb]]),
    positions: new Map(),
  };
}

/**
 * One play through `checkS6Play` under `tunables` (`pocketStep6Proofs.test.ts`'s reading): with no step-5
 * reading, or, given `floorSeconds`, one that carries only that floor (no clean expiry, no pick).
 */
function proofsOn(spec: PlaySpec, tunables: Tunables, floorSeconds?: number): Step6LeagueFolds {
  const L = emptyStep6LeagueFolds();
  const events = onePlay(spec);
  const d = dropbacksOf(constructedGame("g", [spec]))[0];
  const s6 = readS6Play(events, tunables);
  if (d === undefined || s6 === undefined) throw new Error("the play is not a step-6 dropback");
  const x5 = floorSeconds === undefined ? undefined : ({ playId: d.playId, floorSeconds, cleanExpiries: [], picks: [] } as unknown as S5Dropback);
  checkS6Play(L, tunables, d, s6, x5, indexed(events), {});
  return L;
}
const why = (L: Step6LeagueFolds, proof: string): string => (L.faults[proof]?.first ?? []).join(" | ");

/** The tick every shed case below falls on: past each tree's budget for the constructed quarterback and its drop floor (asserted). */
const T = 3.5;

/**
 * A shed on tick T (de1 ARRIVED, his contest QB_SHEDS and its hit, then his threat DELAYED to `after`),
 * then `rest` on the same tick. A route reached its break at 1.0 s unless `route` is false; under LOOKS
 * de1 was looked at EARLY at 1.0 s, so he counts registered on every tree.
 */
function shedThen(rest: readonly Body[], o: { readonly after: number; readonly route?: boolean }): PlaySpec {
  return {
    rules: S7,
    body: [
      tick(1),
      threat7("de1", "TRAVELLING", T),
      look("de1", 1, "EARLY"),
      status("CLEAN"),
      o.route === false ? route("wr1", "DEVELOPING") : route("wr1", "OPEN", 40),
      tick(T),
      threat7("de1", "ARRIVED", T),
      status("IMMEDIATE"),
      contest("de1", T, false),
      hit7("de1", T, "SHED", { rollRef: contestLabel("de1", T) }),
      threat7("de1", "DELAYED", o.after),
      ...rest,
    ],
  };
}
/** Must act's throwaway after the shed: his own pick, THROWAWAY, POCKET_DURESS naming the pick (de1 back within C). */
const duress = (tunables: Tunables, o: { readonly route?: boolean } = {}): PlaySpec =>
  shedThen([mustActPick(T), decision("THROWAWAY"), throwaway("POCKET_DURESS", { rollRef: `g:play:1/movement/${tl(T)}:movement`, outsideTackleBox: false })], { after: T + tunables.arrival.collapsingWithinSeconds, ...o });
/** The clock's throwaway after the shed (de1 put back 2.0 s, so must act's threat part does not hold). */
const clock = (o: { readonly route?: boolean } = {}): PlaySpec => shedThen([decision("THROWAWAY"), throwaway("CLOCK_EXPIRED", { outsideTackleBox: false })], { after: T + 2, ...o });
/** A closing HOLD after the shed (no pick on the tick; de1 put back 2.0 s). */
const hold = (o: { readonly route?: boolean } = {}): PlaySpec => shedThen([decision("HOLD")], { after: T + 2, ...o });

/** The must-act fold on one constructed play under `tunables`. */
function mustActOn(spec: PlaySpec, tunables: Tunables): ReturnType<typeof emptyMustActFold> {
  const fold = emptyMustActFold();
  const play = s2PlaysOf(constructedGame("g", [spec]))[0];
  if (play === undefined) throw new Error("not a pass play");
  mustActCheck(fold, play, ctxOf(tunables));
  return fold;
}

// --- ruling C ------------------------------------------------------------------------------------------

describe("ruling C (FOR CAL-2 (2)(e)): the contact choice's leaf lifts step 6's contest-tick bar on the throwaway rule's restatement", () => {
  const facts = {
    routes: [
      { tick: 0.5, receiver: "wr1", phase: "DEVELOPING" },
      { tick: 1.5, receiver: "wr1", phase: "OPEN" },
    ],
    checks: [{ tick: 2, checkKind: "arrival_contest" }],
  };

  it("every tree here carries the real throwaway rule; the leaf is on J6 and J0 and off H1, J3 and P-18c's tree", () => {
    for (const [id, t] of [...ON, ...OFF]) expect(outsOf(t)?.throwawayRule, id).toBe(true);
    for (const [id, t] of ON) expect(contactChoiceLiftsBar(t), id).toBe(true);
    for (const [id, t] of OFF) expect(contactChoiceLiftsBar(t), id).toBe(false);
  });

  it("throwawayLegalAt and throwawayAvailableAt: a tick that ran a contest is legal on the leaf and not off it; the floor and a route at its break stay required", () => {
    for (const [id, t] of ON) {
      expect(throwawayLegalAt(facts, 2, 0, t), id).toBe(true);
      expect(throwawayAvailableAt(t, facts, 2, 0), id).toBe(true);
      expect(throwawayLegalAt(facts, 2, 2.5, t), `${id}: the floor`).toBe(false);
      expect(throwawayLegalAt({ ...facts, routes: [{ tick: 0.5, receiver: "wr1", phase: "DEVELOPING" }] }, 2, 0, t), `${id}: no route at its break`).toBe(false);
      expect(throwawayLegalAt(facts, 1, 0, t), `${id}: before the break`).toBe(false);
    }
    for (const [id, t] of OFF) {
      expect(throwawayLegalAt(facts, 2, 0, t), id).toBe(false);
      expect(throwawayAvailableAt(t, facts, 2, 0), id).toBe(false);
      expect(throwawayLegalAt(facts, 1.5, 0, t), `${id}: no contest on the tick`).toBe(true);
    }
    // Step 6's cases are unchanged on step 6's own tree (pocketStep6Readers.test.ts keeps them all).
    expect([throwawayLegalAt(facts, 2, 0, H0), throwawayLegalAt(facts, 1.5, 0, H0), throwawayLegalAt(facts, 1.5, 1.8, H0)]).toEqual([false, true, false]);
  });

  it("S-15: a POCKET_DURESS and a CLOCK_EXPIRED throwaway after a shed on its tick pass on the leaf and fault off it", () => {
    for (const [id, t] of ON) {
      expect(why(proofsOn(duress(t), t), "S-15"), id).toBe("");
      expect(why(proofsOn(clock(), t), "S-15"), id).toBe("");
      // The leaf lifts the contest's bar only: with no route at its break the rule still refuses.
      expect(why(proofsOn(duress(t, { route: false }), t), "S-15"), id).toBe(`g:play:1 t${String(T)}: a POCKET_DURESS throwaway the real rule does not allow (floor 0 s)`);
      expect(why(proofsOn(clock({ route: false }), t), "S-15"), id).toBe(`g:play:1 t${String(T)}: a CLOCK_EXPIRED throwaway the real rule does not allow (floor 0 s)`);
    }
    for (const [id, t] of OFF) {
      expect(why(proofsOn(duress(t), t), "S-15"), id).toBe(`g:play:1 t${String(T)}: a POCKET_DURESS throwaway the real rule does not allow (floor 0 s)`);
      expect(why(proofsOn(clock(), t), "S-15"), id).toBe(`g:play:1 t${String(T)}: a CLOCK_EXPIRED throwaway the real rule does not allow (floor 0 s)`);
    }
  });

  it("the must-act witnesses: the throwaways read legal on the leaf, too narrow off it; a closing HOLD after a shed whose count part holds is the witness's exception on the leaf only", () => {
    const qb = qbOf(false);
    for (const [id, t] of [...ON, ...OFF]) {
      // The shed tick is past the restated budget and the drop floor on every tree, so the count part holds there.
      const budget = mustActPartsOf(readS2Play("g:play:1", onePlay(hold()))!, ctxOf(t, qb)).budget;
      expect(budget, `${id}: the budget`).toBeLessThanOrEqual(T);
      const block = cleanPocketOf(t);
      expect(block === undefined ? 0 : restatedFloorSeconds(block, readS2Play("g:play:1", onePlay(hold()))!.firstRead), `${id}: the floor`).toBeLessThanOrEqual(T);
    }
    for (const [id, t] of ON) {
      for (const spec of [duress(t), clock()]) {
        const f = mustActOn(spec, t);
        expect(f.witness.ruleThrowaways, id).toBe(1);
        expect(f.witness.problems, id).toEqual([]);
        expect(f.problems, `${id}: the act's own part`).toEqual([]);
      }
      const h = mustActOn(hold(), t);
      expect(h.witness.countHolds, id).toBe(1);
      expect(h.witness.problems.length, id).toBe(1);
      expect(h.witness.problems[0], id).toMatch(/witness: a closing HOLD on a tick the real throwaway rule's restatement allows \(a route at its break, at or past the floor 0 s, an arrival contest on it allowed, the contact choice lifting the bar\) whose restated count part holds/);
    }
    for (const [id, t] of OFF) {
      for (const spec of [duress(t), clock()]) {
        const f = mustActOn(spec, t);
        expect(f.witness.ruleThrowaways, id).toBe(1);
        // Off the leaf the bar stands, so the restatement refuses the tick. (On step 6's H1, which reads the threat
        // part at the published status as every tree before step 7 does, the CLOCK_EXPIRED's status still holds the
        // ARRIVED de1, so its rule-part witness speaks too: a stream no engine writes, read here for the bar alone.)
        const narrow = f.witness.problems.filter((p) => /throwaway on a tick the real throwaway rule's restatement does not allow \(floor 0 s, no route at its break, or an arrival contest on the tick\): the restatement is too narrow/.test(p));
        expect(narrow.length, id).toBe(1);
      }
      const h = mustActOn(hold(), t);
      expect([h.witness.holds, h.witness.countHolds], id).toEqual([1, 0]);
      expect(h.witness.problems.filter((p) => /whose restated count part holds/.test(p)), id).toEqual([]);
    }
  });

  it("on the leaf (R14 rulings-2), the lift leaves the floor and a route at its break required: both witnesses, a closing HOLD, S-15 and throwawayAvailableAt", () => {
    for (const [id, t] of ON) {
      // Both witnesses with no route at its break: each one too-narrow problem, in the leaf's words, never the bar's.
      for (const spec of [duress(t, { route: false }), clock({ route: false })]) {
        const f = mustActOn(spec, t);
        expect(f.witness.ruleThrowaways, id).toBe(1);
        expect(f.witness.problems.length, `${id}: ${f.witness.problems.join(" | ")}`).toBe(1);
        expect(f.witness.problems[0], id).toMatch(/throwaway on a tick the real throwaway rule's restatement does not allow \(floor 0 s, no route at its break, the contact choice lifts the arrival contest's bar\): the restatement is too narrow$/);
      }
      // A closing HOLD with no route at its break: the rule does not allow the tick, so the count part is not read.
      const h = mustActOn(hold({ route: false }), t);
      expect([h.witness.holds, h.witness.countHolds], id).toEqual([1, 0]);
      expect(h.witness.problems, id).toEqual([]);
      // S-15 with the step-5 reading's floor past the tick: the rule refuses both throwaways, the bar's lift notwithstanding.
      expect(why(proofsOn(duress(t), t, T + 0.5), "S-15"), id).toBe(`g:play:1 t${String(T)}: a POCKET_DURESS throwaway the real rule does not allow (floor ${String(T + 0.5)} s)`);
      expect(why(proofsOn(clock(), t, T + 0.5), "S-15"), id).toBe(`g:play:1 t${String(T)}: a CLOCK_EXPIRED throwaway the real rule does not allow (floor ${String(T + 0.5)} s)`);
      expect(why(proofsOn(duress(t), t, T), "S-15"), `${id}: the floor at the tick`).toBe("");
      // throwawayAvailableAt on a tick that ran a contest: a floor past the tick, and no route at its break.
      expect(throwawayAvailableAt(t, facts, 2, 2.5), `${id}: the floor`).toBe(false);
      expect(throwawayAvailableAt(t, { ...facts, routes: [{ tick: 0.5, receiver: "wr1", phase: "DEVELOPING" }] }, 2, 0), `${id}: no route at its break`).toBe(false);
    }
  });
});

// --- ruling E: calibration's traitInSight and the played half --------------------------------------------

describe("ruling E (FOR CAL-2 (3)(d)): the trait counted once; calibration's traitInSight names LOOKS and ONE_ROLL, and the engine pins its own half", () => {
  it("calibration's traitInSight is true on J0, J1 and J10 and false on H0, J2, J7, J3 and P-18c", () => {
    // Calibration's half alone (`s2Stream.ts`'s traitInSight). The engine's half is pinned in its own test
    // (pocketSigns.test.ts, :351 and :359: the term kept on every tree that keeps it, dropped on every tree that
    // drops it); the played half below ties the two by behavior from the lift on. No engine source is read
    // (ADR-012, plan 3.2; #410's Step 0 (h)).
    expect([J0, step7TreeOf("J1"), step7TreeOf("J10")].map(traitInSight)).toEqual([true, true, true]);
    expect([H0, step7TreeOf("J2"), step7TreeOf("J7"), J3, P18C_TREE].map(traitInSight)).toEqual([false, false, false, false, false]);
  });
});

/** The flat league's synthetic pair, its one fixture, as `caller.test.ts` builds it. */
function pairFixture(): ReturnType<typeof buildFixture> {
  const index = indexLeague(buildFlatLeague({ teams: 2 }));
  const teams = index.teamIds();
  return buildFixture(index, buildFixtures(index, { kind: "SYNTHETIC_PAIR", home: teams[0]!, away: teams[1]!, games: 1, season: 2024 })[0]!);
}

/** A fixture game under `tunables` with step 1's caller (every pocket harness's) and J24's grant (every quarterback holds the pocketAwareness trait): its events and the snapshot it played on. */
function holderGame(tunables: Tunables, seed: string): { readonly events: readonly MatchEventEnvelope[]; readonly snapshot: GameSnapshot } {
  const built = pairFixture();
  const ratings = STEP7_PROBE_RATINGS.J24;
  const out = runOneGame({ built, seed, tendencies: FROZEN_TENDENCIES, fourthDown: FROZEN_FOURTH_DOWN, callerVersion: STEP1_CALLER, tunables, ratings });
  return { events: out.observation.events, snapshot: applyRatingOverrides(built.snapshot, ratings) };
}

/**
 * s2's must-act fold (its self-check and its witnesses) on a holder's game read with `reader`'s tunables, and the
 * forced acts the count part alone explains. `exceptions` is the fold's sample (at most `S2_PROBLEM_SAMPLE` lines
 * from the self-check and as many from the witnesses); `selfCheckCount` and `witnessCount` are their full counts.
 */
function holderReading(
  events: readonly MatchEventEnvelope[],
  snapshot: GameSnapshot,
  reader: Tunables,
): { readonly exceptions: readonly string[]; readonly selfCheckCount: number; readonly witnessCount: number; readonly countForced: number } {
  const fold = emptyMustActFold();
  const ctx = s2ContextOf(reader, snapshot);
  let countForced = 0;
  for (const play of s2PlaysOf(events)) {
    mustActCheck(fold, play, ctx);
    const parts = mustActPartsOf(play, ctx);
    for (const act of forcedActsOf(play, reader)) {
      const s = parts.statusAt.get(act.tick);
      if (s === undefined || act.afterPursuit) continue;
      const p = parts.at(s, act.tick, act.index);
      if (p.count && !p.rulePart) countForced += 1;
    }
  }
  return { exceptions: [...fold.problems, ...fold.witness.problems], selfCheckCount: fold.problemCount, witnessCount: fold.witness.problemCount, countForced };
}

const SEEDS = ["ruling-e-1", "ruling-e-2"] as const;

// H0's play does not exercise traitInSight: H0 has no sight block, so both packages keep the trait's term on it by
// construction, whatever either one's traitInSight says of LOOKS and ONE_ROLL. It shows that s2's reading of the term
// matches the engine's on a holder's plays, and (the inverse control) that the closing-hold witness catches a reader
// dropping the term the engine keeps, the direction the step-7 negative control below does not show.
describe("ruling E's played half on H0 (term in; its stamp is recorded, so it plays now)", () => {
  it("a holder's plays raise no must-act exception read with H0's own tunables, and the count part forces some of his acts (floor MEASURED here)", () => {
    let countForced = 0;
    for (const seed of SEEDS) {
      const { events, snapshot } = holderGame(H0, seed);
      const r = holderReading(events, snapshot, H0);
      expect(r.exceptions, seed).toEqual([]);
      countForced += r.countForced;
    }
    // MEASURED at this build (72141b3's tree plus this stage's readers): 59 on the two seeds above, printed; held above 0 so the reading is not vacuous.
    console.log(`ruling E, H0: ${String(countForced)} holder's acts forced by the count part alone on ${String(SEEDS.length)} fixture games`);
    expect(countForced).toBeGreaterThan(0);
  });

  it("the inverse control: the same streams read on the snapshot without J24's grant (the term dropped alone) raise the closing-hold witness, and nothing else", () => {
    // The reader that drops the term alone: H0's own tunables on the game's snapshot without J24's grant. The grant
    // is the only difference between the two snapshots (it gives both starting quarterbacks the trait; no man on the
    // flat league holds it without it), and s2's must-act reading reads the trait only in the budget's term
    // (`restatedBudgetSeconds`), so this is the reading calibration would make if its traitInSight held the term out
    // where the engine keeps it. The engine held where its own count part did not hold; the shorter budget makes the
    // reader's hold there, so the closing-hold witness speaks ("too generous").
    let witnesses = 0;
    for (const seed of SEEDS) {
      const built = pairFixture();
      const { events } = holderGame(H0, seed);
      const r = holderReading(events, built.snapshot, H0);
      // Nothing else: the self-check raises nothing, and every line of the witnesses' sample is this kind.
      expect(r.selfCheckCount, seed).toBe(0);
      for (const e of r.exceptions) expect(e, seed).toMatch(/witness: a closing HOLD on a tick the real throwaway rule's restatement allows \(.*\) whose restated count part holds \(.*\): the engine would have thrown it away on the clock, so the restatement is too generous$/);
      witnesses += r.witnessCount;
    }
    // MEASURED: 58 on the two seeds above (32 and 26), the witnesses' full count, every sampled line of this kind (the
    // sample holds at most `S2_PROBLEM_SAMPLE` lines a seed, so it reads 20 and 20), on fb8e741's tree plus #410's
    // cal-b edits (2026-12-03, kept log step7/fix410/build/logs/cal-b/ruling-e-inverse-h0-full.log); the floor holds
    // about half.
    expect(witnesses).toBeGreaterThanOrEqual(29);
  });
});

const TERM_OUT = ["J0", "J1"] as const;
const TERM_IN = ["J2", "J7"] as const;
// Floors: about half of what the lift's first run MEASURED (aeea75e's engine, the two seeds above): the count part alone
// forces 90 (J0), 88 (J1), 51 (J2) and 59 (J7) of a holder's acts; the control (J0's streams read with H0's tunables) 83
// exceptions; the inverse control 54 (J2) and 58 (J7) closing-hold witnesses (H0's is 58).
const COUNT_FLOOR = { J0: 45, J1: 44, J2: 25, J7: 29 } as const;
const CONTROL_FLOOR = 41;
const INVERSE_FLOOR = { J2: 27, J7: 29 } as const;
describe.skipIf(!P13_IN_CONTRACTS)(`ruling E's played half on step-7 trees (on since the lift; floors MEASURED there)`, () => {
  for (const id of [...TERM_OUT, ...TERM_IN]) {
    it(`${id}: a holder's plays raise no must-act exception read with the arm's own tunables, and the count part forces some of his acts`, () => {
      const t = step7TreeOf(id);
      expect(traitInSight(t), id).toBe((TERM_OUT as readonly string[]).includes(id));
      let countForced = 0;
      for (const seed of SEEDS) {
        const { events, snapshot } = holderGame(t, seed);
        const r = holderReading(events, snapshot, t);
        expect(r.exceptions, `${id} ${seed}`).toEqual([]);
        countForced += r.countForced;
      }
      expect(countForced, id).toBeGreaterThanOrEqual(COUNT_FLOOR[id as keyof typeof COUNT_FLOOR]);
    });
  }
  it("the negative control: J0's holder streams read with H0's tunables (the trait's term kept) raise exceptions (floor MEASURED here)", () => {
    // A mutant that keeps the trait's term where the engine drops it (J0's tree read as H0's): its reading budget is 0.5 s
    // too long, so the reader's must-act reading disagrees with J0's own streams. The full counts (self-check and witness),
    // not the sample.
    let exceptions = 0;
    for (const seed of SEEDS) {
      const { events, snapshot } = holderGame(J0, seed);
      const r = holderReading(events, snapshot, H0);
      exceptions += r.selfCheckCount + r.witnessCount;
    }
    // MEASURED at the lift (aeea75e's engine, on the two seeds above): 83, printed; the floor holds about half.
    expect(exceptions).toBeGreaterThanOrEqual(CONTROL_FLOOR);
  });
  for (const id of TERM_IN) {
    it(`the inverse control: ${id}'s holder streams read with ${id}'s own tunables on the snapshot without J24's grant (the term dropped alone) raise the closing-hold witness`, () => {
      // H0's inverse control, on a term-in step-7 tree: the reading calibration would make if its traitInSight
      // held the term out where the engine keeps it. MEASURED on H0 (58 on these seeds, the witnesses' full count,
      // kept log step7/fix410/build/logs/cal-b/ruling-e-inverse-h0-full.log); this tree's count is measured at the
      // lift's first run as H0's is read (`witnessCount`, not the sample) and its floor stated here then; until it
      // is, above 0.
      const t = step7TreeOf(id);
      let witnesses = 0;
      for (const seed of SEEDS) {
        const { events } = holderGame(t, seed);
        witnesses += holderReading(events, pairFixture().snapshot, t).witnessCount;
      }
      expect(witnesses, id).toBeGreaterThanOrEqual(INVERSE_FLOOR[id as "J2" | "J7"]);
    });
  }
});
describe.skipIf(!P13_IN_CONTRACTS || !P13R_IN_CONTRACTS || !P21R_IN_CONTRACTS)(
  `ruling E's played half on J10 (on since P13r and P21r were lifted (the owner's yes of 2026-12-16)${P13_IN_CONTRACTS && P13R_IN_CONTRACTS && P21R_IN_CONTRACTS ? "" : "; skipped while P13r or P21r is out"})`,
  () => {
    it("J10: a holder's plays raise no must-act exception read with J10's own tunables (term out), and its negative control under H0's raises", () => {
      const J10 = step7TreeOf("J10");
      expect(traitInSight(J10)).toBe(true);
      let countForced = 0;
      const control: string[] = [];
      for (const seed of SEEDS) {
        const { events, snapshot } = holderGame(J10, seed);
        const r = holderReading(events, snapshot, J10);
        expect(r.exceptions, seed).toEqual([]);
        countForced += r.countForced;
        control.push(...holderReading(events, snapshot, H0).exceptions);
      }
      expect(countForced).toBeGreaterThan(0);
      expect(control.length).toBeGreaterThan(0);
    });
  },
);

// --- rulings F and G: registered at a tick ---------------------------------------------------------------

/** One constructed step-7 play's facts under `tunables`, and the index of the first event matching `pred` at or after `from`. */
function s7Of(body: readonly Body[], tunables: Tunables): { readonly play: S7Play; readonly at: (pred: (type: string, payload: Readonly<Record<string, unknown>>) => boolean, from?: number) => number } {
  const events = onePlay({ rules: S7, body });
  const play = readS7Play(events, tunables);
  if (play === undefined) throw new Error("not a step-7 pass play");
  const at = (pred: (type: string, payload: Readonly<Record<string, unknown>>) => boolean, from = 0): number => {
    const i = events.findIndex((e, j) => j >= from && pred(e.event.type, (e.event as { readonly payload: Readonly<Record<string, unknown>> }).payload));
    if (i < 0) throw new Error("no such event");
    return i;
  };
  return { play, at };
}
const isTick = (t: number) => (type: string, p: Readonly<Record<string, unknown>>): boolean => type === "TICK" && p["tick"] === t;
const isLook = (rusher: string) => (type: string, p: Readonly<Record<string, unknown>>): boolean => type === "CHECK" && p["checkKind"] === "pocket_sense" && (p["actors"] as readonly string[])[1] === rusher;
const END = 1e9;

describe("rulings F and G (FOR CAL-2 (4)(b), (4)(d)): registeredAt, keyed on the arm's own registration kind", () => {
  const J10 = step7TreeOf("J10");
  const J1 = step7TreeOf("J1");
  const J2 = step7TreeOf("J2");

  it("reads the kind from the arm's tunables, never the stamp: ONE_ROLL on J10, LOOKS on J1 and J0, FIRST_LOOK on J2, none on J3, no block on H0", () => {
    expect([J10, J1, J0, J2, J3, H0].map(registrationKindOf)).toEqual(["ONE_ROLL", "LOOKS", "LOOKS", "FIRST_LOOK", "NONE", undefined]);
  });

  it("ONE_ROLL: an EARLY man from his roll; a LATE man within half a second at once; a LATE man farther out at the top of his first tick within it; a MISSED man never", () => {
    const body = [
      tick(1),
      threat7("e1", "TRAVELLING", 3),
      look("e1", 1, "EARLY"),
      threat7("l1", "TRAVELLING", 1.5),
      look("l1", 1, "LATE"),
      threat7("l2", "TRAVELLING", 3),
      look("l2", 1, "LATE"),
      threat7("m1", "TRAVELLING", 3),
      look("m1", 1, "MISSED"),
      status("CLEAN"),
      tick(2),
      status("PRESSURE"),
      tick(2.5),
      status("COLLAPSING"),
      tick(3),
      threat7("e1", "ARRIVED", 3),
      status("IMMEDIATE"),
    ];
    const { play, at } = s7Of(body, J10);
    const rollOf = (r: string): number => at(isLook(r));
    // EARLY: registered from his roll, not before it.
    expect([registeredAt(play, "e1", rollOf("e1")), registeredAt(play, "e1", rollOf("e1") + 1)]).toEqual([false, true]);
    expect(gradeAt(play, "e1", END)).toBe("EARLY");
    // LATE within half a second (r10 5) on his threat as published on the roll's tick: registered at the roll.
    expect([registeredAt(play, "l1", rollOf("l1")), registeredAt(play, "l1", rollOf("l1") + 1)]).toEqual([false, true]);
    expect(registeredBy(play, "l1", END)?.cause).toBe("ROLL");
    // LATE with 2.0 s left: pending through tick 2.0 (r10 10), registered right after the TICK of 2.5 (r10 5).
    expect(registeredAt(play, "l2", at(isTick(2.5)))).toBe(false);
    expect(registeredAt(play, "l2", at(isTick(2.5)) + 1)).toBe(true);
    expect(registrationOf(play, "l2").map((s) => [s.tick, s.cause, s.grade])).toEqual([[2.5, "PENDING_LATE", "LATE"]]);
    expect(registeredBy(play, "l2", END)).toMatchObject({ cause: "PENDING_LATE", look: { rusher: "l2", band: "LATE" } });
    // MISSED: never registered, NEVER at any contact.
    expect([registeredAt(play, "m1", END), gradeAt(play, "m1", END)]).toEqual([false, "NEVER"]);
    // A man with no roll is no man he registered.
    expect(registeredAt(play, "nobody", END)).toBe(false);
  });

  it("ONE_ROLL: a later roll of a MISSED man registers him; a pending LATE does not register while he scrambles", () => {
    const after = [
      tick(1),
      threat7("m1", "TRAVELLING", 3),
      look("m1", 1, "MISSED"),
      status("CLEAN"),
      tick(2),
      threat7("m1", "DELAYED", 3, { rollRef: "g:play:1/rush/t2.0/m1:dodge" }),
      look("m1", 2, "EARLY", { label: "return" }),
      status("CLEAN"),
    ];
    const r = s7Of(after, J10);
    expect(registeredAt(r.play, "m1", r.at(isTick(2)))).toBe(false);
    expect([registeredAt(r.play, "m1", END), gradeAt(r.play, "m1", END)]).toEqual([true, "EARLY"]);
    const scrambling = [tick(1), threat7("l2", "TRAVELLING", 3), look("l2", 1, "LATE"), status("CLEAN"), check("scramble", "g:play:1/movement/t1.5:scramble", { band: "ESCAPED", margin: 10 }), { type: "QB_PURSUIT", payload: { sinceTick: 1.5, deadlineTick: 6, rollRef: "g:play:1/movement/t1.5:scramble" } }, tick(2.5), tick(3)];
    const s = s7Of(scrambling, J10);
    expect(registeredAt(s.play, "l2", END)).toBe(false);
  });

  it("LOOKS: a man looked at EARLY or LATE is registered from the look; one never looked at, or only MISSED, is not", () => {
    const body = [tick(1), threat7("a", "TRAVELLING", 3), threat7("b", "TRAVELLING", 3), threat7("c", "TRAVELLING", 3), look("a", 1, "LATE"), look("c", 1, "MISSED"), status("CLEAN"), tick(1.5), status("CLEAN")];
    for (const t of [J1, J0]) {
      const { play, at } = s7Of(body, t);
      expect([registeredAt(play, "a", at(isLook("a"))), registeredAt(play, "a", END), gradeAt(play, "a", END)]).toEqual([false, true, "LATE"]);
      expect([registeredAt(play, "b", END), gradeAt(play, "b", END)]).toEqual([false, "NEVER"]);
      expect([registeredAt(play, "c", END), gradeAt(play, "c", END)]).toEqual([false, "NEVER"]);
    }
  });

  it("a bull rusher (noLook.PUSH): registered EARLY from his PUSH threat's first publication with no CHECK, under both kinds", () => {
    const body = [tick(1), threat7("dt1", "TRAVELLING", 3, { approach: "PUSH", alignment: "INTERIOR" }), status("CLEAN")];
    for (const t of [J10, J0]) {
      const { play, at } = s7Of(body, t);
      const pub = at((type) => type === "RUSH_THREAT");
      expect([registeredAt(play, "dt1", pub - 1), registeredAt(play, "dt1", pub), gradeAt(play, "dt1", END), registeredBy(play, "dt1", END)?.cause]).toEqual([false, true, "EARLY", "PUSH"]);
    }
  });

  it("FIRST_LOOK and a sight block with no registration: every man counts registered, with no grade", () => {
    const body = [tick(1), threat7("a", "TRAVELLING", 3), status("CLEAN")];
    for (const t of [J2, J3, P18C_TREE]) {
      const { play } = s7Of(body, t);
      expect([registeredAt(play, "a", 0), registeredAt(play, "anyone", END), gradeAt(play, "a", END)]).toEqual([true, true, undefined]);
    }
  });
});

// --- ruling G: S-19's seen for a live catcher on a step-7 tree ----------------------------------------------

/** A caught escape at 1.5 s by de1, ARRIVED (a live catcher), shed; de1 looked at EARLY at 1.0 s when `looked`; his hit carries `seen`. */
function liveCatch(o: { readonly looked: boolean; readonly seen: boolean }): PlaySpec {
  return {
    rules: S7,
    body: [
      tick(1),
      threat7("de1", "TRAVELLING", 1.5),
      ...(o.looked ? [look("de1", 1, "EARLY")] : []),
      status("PRESSURE"),
      tick(1.5),
      status("COLLAPSING"),
      mustActPick(1.5),
      check("scramble", "g:play:1/movement/t1.5:scramble", { band: "CAUGHT_FROM_BEHIND", margin: -30 }),
      threat7("de1", "ARRIVED", 1.5),
      check("arrival_contest", contestLabel("de1", 1.5), { band: "QB_SHEDS", actors: ["de1", "qb"], margin: 3 }),
      qbHit({ rusher: "de1", rollRef: contestLabel("de1", 1.5), phase: "SHED", approach: "ARC", from: "FRONT", seen: o.seen, contactSeconds: 1.5 }),
      threat7("de1", "DELAYED", 2),
      decision("HOLD"),
    ],
  };
}

describe("ruling G (FOR CAL-2 (4)(c)): S-19's seen for a live catcher is his registration at the hit on a step-7 tree that rolls", () => {
  it("on J0 (LOOKS): seen true when he had registered him, false when not; the other answer faults with the reading's words", () => {
    expect(why(proofsOn(liveCatch({ looked: true, seen: true }), J0), "S-19")).toBe("");
    expect(why(proofsOn(liveCatch({ looked: false, seen: false }), J0), "S-19")).toBe("");
    expect(why(proofsOn(liveCatch({ looked: false, seen: true }), J0), "S-19")).toBe("g:play:1 t1.5: QB_HIT seen true, his registration at the hit gives false");
    expect(why(proofsOn(liveCatch({ looked: true, seen: false }), J0), "S-19")).toBe("g:play:1 t1.5: QB_HIT seen false, his registration at the hit gives true");
  });

  it("step 6's rule (seen true for every live catcher) would fault J0's unregistered catcher: it still reads so on step 6's tree and on FIRST_LOOK's", () => {
    expect(why(proofsOn(liveCatch({ looked: false, seen: false }), H0), "S-19")).toMatch(/^g:play:1 t1\.5: QB_HIT seen false, the answer \w+ gives true$/);
    expect(why(proofsOn(liveCatch({ looked: false, seen: true }), step7TreeOf("J2")), "S-19")).toBe("");
    expect(why(proofsOn(liveCatch({ looked: false, seen: false }), step7TreeOf("J2")), "S-19")).toMatch(/QB_HIT seen false, the answer \w+ gives true$/);
  });

  it("a blocked catcher keeps step 6's answer on J0 (UNSEEN_IF_UNREGISTERED: seen false)", () => {
    expect(outsOf(J0)?.caughtSeen).toBe("UNSEEN_IF_UNREGISTERED");
    const blocked = (seen: boolean): PlaySpec => ({
      rules: S7,
      body: [
        tick(1.5),
        threat7("de2", "TRAVELLING", 3),
        status("COLLAPSING"),
        mustActPick(1.5),
        check("scramble", "g:play:1/movement/t1.5:scramble", { band: "CAUGHT_FROM_BEHIND", margin: -25 }),
        check("arrival_contest", contestLabel("de1", 1.5), { band: "RUSHER_SACKS", actors: ["de1", "qb"], margin: -5 }),
        qbHit({ rusher: "de1", rollRef: contestLabel("de1", 1.5), phase: "SACK", approach: "BLOCKED", from: "SIDE", seen, contactSeconds: 1.5 }),
      ],
      yards: -6,
    });
    expect(why(proofsOn(blocked(false), J0), "S-19")).toBe("");
    expect(why(proofsOn(blocked(true), J0), "S-19")).toBe("g:play:1 t1.5: QB_HIT seen true, the answer UNSEEN_IF_UNREGISTERED gives false");
  });
});
