/**
 * ADR-089 step 7: THE ORCHESTRATOR'S RULING C ON CALIBRATION'S READERS (FOR CAL-2 (2), restated at
 * 72141b3), tested on constructed step-7 streams (`s7Fixtures.ts`).
 *
 *  - **Ruling C** (FOR CAL-2 (2)(e)): on a tree whose sight block carries the contact choice (J6, J0)
 *    the throwaway rule's restatement lifts step 6's contest-tick bar (`contactChoiceLiftsBar`), in
 *    `throwawayLegalAt`, `throwawayAvailableAt`, S-15 and both must-act witnesses; off the leaf (H1,
 *    J3, P-18c's tree) the bar stands as at step 6; the floor and a route at its break stay required.
 *
 * No step-7 arm is played: the J trees are built on the test's own targets and petitions and only read
 * constructed streams (step-7 plan §10.1 item 11).
 */
import { traitId, type PlayerState } from "@ff/contracts";
import type { Tunables } from "@ff/engine";
import { describe, expect, it } from "vitest";
import { cleanPocketOf, restatedFloorSeconds } from "../src/pocket/cleanPick.js";
import { registryAttr } from "../src/pocket/freeRun.js";
import { forcingRuleOf } from "../src/pocket/m2ForcingSource.js";
import { emptyMustActFold, mustActCheck, mustActPartsOf, readS2Play, s2PlaysOf, type S2Context } from "../src/pocket/s2Stream.js";
import { checkS6Play, emptyStep6LeagueFolds, indexed, type Step6LeagueFolds } from "../src/pocket/s6Checks.js";
import { contactChoiceLiftsBar, outsOf, readS6Play, throwawayAvailableAt, throwawayLegalAt } from "../src/pocket/s6Stream.js";
import { dropbacksOf } from "../src/pocket/throwClass.js";
import { constructedGame, decision, onePlay, route, status, throwaway, tick, type Body, type PlaySpec } from "./s6Fixtures.js";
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

/** One play through `checkS6Play` under `tunables` (`pocketStep6Proofs.test.ts`'s reading, with no step-5 reading). */
function proofsOn(spec: PlaySpec, tunables: Tunables): Step6LeagueFolds {
  const L = emptyStep6LeagueFolds();
  const events = onePlay(spec);
  const d = dropbacksOf(constructedGame("g", [spec]))[0];
  const s6 = readS6Play(events, tunables);
  if (d === undefined || s6 === undefined) throw new Error("the play is not a step-6 dropback");
  checkS6Play(L, tunables, d, s6, undefined, indexed(events), {});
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
const hold = (): PlaySpec => shedThen([decision("HOLD")], { after: T + 2 });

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
});
