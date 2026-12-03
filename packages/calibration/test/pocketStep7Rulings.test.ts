/**
 * ADR-089 step 7: THE ORCHESTRATOR'S RULINGS C AND E ON CALIBRATION'S READERS (FOR CAL-2 (2) and (3),
 * restated at 72141b3), tested on constructed step-7 streams (`s7Fixtures.ts`) and on fixture games
 * played through the ADR-012 surface.
 *
 *  - **Ruling C** (FOR CAL-2 (2)(e)): on a tree whose sight block carries the contact choice (J6, J0)
 *    the throwaway rule's restatement lifts step 6's contest-tick bar (`contactChoiceLiftsBar`), in
 *    `throwawayLegalAt`, `throwawayAvailableAt`, S-15 and both must-act witnesses; off the leaf (H1,
 *    J3, P-18c's tree) the bar stands as at step 6; the floor and a route at its break stay required.
 *  - **Ruling E** (FOR CAL-2 (3)(d)): the source-text tie to the engine's `traitInSight`, and the played
 *    half: s2's must-act self-check and witnesses on a holder's plays, each arm read with its own
 *    tunables. H0's game plays now (its stamp is recorded); J0's, J1's, J2's, J7's and J10's wait on the
 *    lift by name (`P13_IN_CONTRACTS`).
 *    Ruling E's unit tests (FOR CAL-2 (3)(c)) sit beside step 2's budget tests in
 *    `pocketStep2Stream.test.ts`.
 *
 * No step-7 arm is played: the J trees are built on the test's own targets and petitions and only read
 * constructed streams (step-7 plan §10.1 item 11).
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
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
import { P13_IN_CONTRACTS } from "../src/pocket/rules.js";
import { emptyMustActFold, forcedActsOf, mustActCheck, mustActPartsOf, readS2Play, s2ContextOf, s2PlaysOf, traitInSight, type S2Context } from "../src/pocket/s2Stream.js";
import { checkS6Play, emptyStep6LeagueFolds, indexed, type Step6LeagueFolds } from "../src/pocket/s6Checks.js";
import { contactChoiceLiftsBar, outsOf, readS6Play, throwawayAvailableAt, throwawayLegalAt } from "../src/pocket/s6Stream.js";
import { STEP1_CALLER } from "../src/pocket/step1.js";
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

// --- ruling E: the source-text tie and the played half ---------------------------------------------------

describe("ruling E (FOR CAL-2 (3)(d)): the trait counted once, tied to the engine's traitInSight", () => {
  it("the engine's passPlay.ts holds traitInSight as exactly LOOKS or ONE_ROLL and leaves the trait's term out of timeBudgetSeconds by it", () => {
    const source = readFileSync(fileURLToPath(new URL("../../engine/src/sim/passPlay.ts", import.meta.url)), "utf8");
    const defined = [...source.matchAll(/^\s*const traitInSight = (.+);$/gm)].map((m) => m[1]!);
    expect(defined, "traitInSight is declared once").toHaveLength(1);
    const kinds = [...defined[0]!.matchAll(/registration\?\.kind === "([A-Z_]+)"/g)].map((m) => m[1]);
    expect(kinds).toEqual(["LOOKS", "ONE_ROLL"]);
    expect(defined[0]).toMatch(/^sightRules\?\.registration\?\.kind === "LOOKS" \|\| sightRules\?\.registration\?\.kind === "ONE_ROLL"$/);
    const budgetCalls = [...source.matchAll(/timeBudgetSeconds\(tunables, qb, system(.*)\);$/gm)].map((m) => m[1]);
    expect(budgetCalls).toEqual([", traitInSight ? { traitTerm: false } : {}"]);
    // Calibration's restatement names the same two kinds (`s2Stream.ts`'s traitInSight).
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

/** s2's must-act fold (its self-check and its witnesses) on a holder's game read with `reader`'s tunables, and the forced acts the count part alone explains. */
function holderReading(events: readonly MatchEventEnvelope[], snapshot: GameSnapshot, reader: Tunables): { readonly exceptions: readonly string[]; readonly countForced: number } {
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
  return { exceptions: [...fold.problems, ...fold.witness.problems], countForced };
}

const SEEDS = ["ruling-e-1", "ruling-e-2"] as const;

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
});

const TERM_OUT = ["J0", "J1"] as const;
const TERM_IN = ["J2", "J7"] as const;
describe.skipIf(!P13_IN_CONTRACTS)(`ruling E's played half on step-7 trees (turns on at the lift${P13_IN_CONTRACTS ? "" : "; skipped while P13 is out of contracts"})`, () => {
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
      // The floor is MEASURED at the lift's first run and stated here then; until it is, above 0.
      expect(countForced, id).toBeGreaterThan(0);
    });
  }
  it("the negative control: J0's holder streams read with H0's tunables (the trait's term kept) raise an exception", () => {
    const exceptions = SEEDS.flatMap((seed) => {
      const { events, snapshot } = holderGame(J0, seed);
      return holderReading(events, snapshot, H0).exceptions;
    });
    expect(exceptions.length).toBeGreaterThan(0);
  });
});
describe.skipIf(!P13_IN_CONTRACTS)(
  `ruling E's played half on J10 (turns on at the lift${P13_IN_CONTRACTS ? "" : "; skipped while P13 is out of contracts"})`,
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
