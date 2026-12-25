/**
 * ADR-089 step 7 (step-7 plan §2.11, §10.2 commit 9): THE RENDERER PRINTS WHAT STEP 7 ADDS (`debug/renderPlay.ts`).
 *
 * The plays are the statline test's kind (`pocketS7.statline.test.ts`): the step-7 test tree with JF's block
 * (`JFL_TUNABLES`) and H0's tree with the same blocks, each pass fixture (with the snap picture on H0's tree, and the
 * front with two extras there), 120 seeds a fixture. The records the log writes on the stream since the lift (a look's
 * `pocket_sense` CHECK, a `pocket_feel` or `box_feel` CHECK, a SLIDE_POCKET or SIDESTEP decision; P13, P14, P15 and P22
 * are lifted) are in place as written (`liftedS7` gives the stream). Each expected row is built here from the
 * event's own fields.
 *
 * 1. His looks and his guesses: a row for each `pocket_sense` CHECK (a `:return` look says so) and each `pocket_feel`
 *    CHECK, in a section of their own, and his feel for the box (`box_feel`) as a pocket movement row; the stream
 *    before the lift carries none of them and prints no such row.
 * 2. The step-7 picks: the alarm's, the contact choice's and the hemmed-in pick's `pocket_movement` rows say which
 *    they are; SLIDE_POCKET (with its side) and SIDESTEP print as decisions; the contact choice's THROWAWAY says so.
 * 3. A TRAVELLING published again after a SLIDE_POCKET or a STEP_UP (each threat the engine's own `slideSooner` or
 *    `stepUpNextTick` moved, read through a test device that only watches them) prints as that decision's effect, in
 *    the arrival list and beside the decision, never as a won rep or a beaten late block (half2 W5); a DELAYED naming a
 *    `:dodge` CHECK prints as the dodge's.
 * 4. The hemmed-in pick forced (test devices, as `pocketGrounding.test.ts` forces it): its THROWAWAY says so; a DRILL's
 *    reps say so, and an escape's do not; the grounding call (the pick forced to THROWAWAY with no route at its break)
 *    prints its FOUL, the officials' CHECK, the PENALTY_OPTION and the PENALTY in the flags section from their own
 *    fields, and a foul of another kind in their place prints the same way with its own kind and man; a safety and a
 *    declined flag (a synthetic stream) print from their fields too.
 * 5. Each RollDetail on a lifted stream is printed at most once (ADR-004, rendered), each step-7 CHECK's exactly once.
 * 6. Legacy and every set of steps 1 to 6 (the test bundles, a game each, the picture where the bundle needs it) print
 *    as before: every play of each game prints the printout measured with the renderer as at the base (649e8cf),
 *    digest for digest, and none of the new words is in it.
 */
import { afterEach, describe, expect, it, vi } from "vitest";

const G = vi.hoisted(() => ({
  only: undefined as string | undefined,
  noRoute: false,
  armed: false,
  /** The pick's label on the play being played (labels name the tick, not the play): one pick, one arming. */
  last: undefined as string | undefined,
  /** Each threat slide-sooner or the step-up's next tick moved on the play being played, as the engine moved it. */
  moved: [] as { readonly rusher: string; readonly rollRef: string; readonly tick: number; readonly eta: number; readonly by: "SLIDE_POCKET" | "STEP_UP" }[],
}));

vi.mock("../src/sim/hemmed.js", async (importOriginal) => {
  const real = await importOriginal<typeof import("../src/sim/hemmed.js")>();
  return {
    ...real,
    hemmedRanking: (...a: Parameters<typeof real.hemmedRanking>) => {
      const ranked = real.hemmedRanking(...a);
      const only = G.only as import("../src/sim/hemmed.js").HemmedOption | undefined;
      return only === undefined ? ranked : ranked.map((x) => ({ ...x, response: only }));
    },
    hemmedRng: (...a: Parameters<typeof real.hemmedRng>) => {
      const rng = real.hemmedRng(...a);
      // The call draws on the pick's own generator again (its officials child): one pick, one arming.
      if (G.last !== rng.label) {
        G.armed = true;
        G.last = rng.label;
      }
      return rng;
    },
  };
});
// Watches only: each threat `slideSooner` or `stepUpNextTick` returns moved is noted, and returned as it is.
vi.mock("../src/sim/sight.js", async (importOriginal) => {
  const real = await importOriginal<typeof import("../src/sim/sight.js")>();
  return {
    ...real,
    slideSooner: (...a: Parameters<typeof real.slideSooner>) => {
      const after = real.slideSooner(...a);
      if (after !== a[0]) G.moved.push({ rusher: String(after.rusher), rollRef: after.rollRef, tick: a[1], eta: after.etaTick, by: "SLIDE_POCKET" });
      return after;
    },
    stepUpNextTick: (...a: Parameters<typeof real.stepUpNextTick>) => {
      const after = real.stepUpNextTick(...a);
      if (after !== a[0]) G.moved.push({ rusher: String(after.rusher), rollRef: after.rollRef, tick: a[1], eta: after.etaTick, by: "STEP_UP" });
      return after;
    },
  };
});
vi.mock("../src/sim/outs.js", async (importOriginal) => {
  const real = await importOriginal<typeof import("../src/sim/outs.js")>();
  return {
    ...real,
    throwawayLegalInPocket: (...a: Parameters<typeof real.throwawayLegalInPocket>) => {
      const own = real.throwawayLegalInPocket(...a);
      if (!G.armed) return own;
      G.armed = false;
      return G.noRoute ? false : own;
    },
  };
});

import type { MatchEventEnvelope, PlayerId, RollDetail, TeamId } from "@ff/contracts";
import { formatRoll, renderPlay } from "../src/debug/renderPlay.js";
import { simulateGame } from "../src/index.js";
import type { Tunables } from "../src/tunables.js";
import type { MatchGameState, PlayCalls } from "../src/types.js";
import { buildGameFixture } from "./gameFixtures.js";
import { PASS_FIXTURES, L5F_TUNABLES, L3_TUNABLES, L5_TUNABLES } from "./pocketTunables.js";
import { frontWithPicture, withLineUp, withPicture } from "./snapFixtures.js";
import { S4_TUNABLES, T_TUNABLES } from "./step4Fixtures.js";
import { S5_TUNABLES, checkOf, tickOfEvent } from "./step5Fixtures.js";
import { S6L_TUNABLES, S6_TUNABLES, withOuts } from "./step6Fixtures.js";
import {
  FEEL_FILED,
  JFL_TUNABLES,
  ONE_ROLL_FILED,
  OUTS_UNSEEN,
  S7LW_TUNABLES,
  S7_TUNABLES,
  SIGHT_FILED,
  SIGHT_J10,
  liftedS7,
  playS7,
  withDeclaredAlignments,
  withStep7,
} from "./step7Fixtures.js";

afterEach(() => {
  G.only = undefined;
  G.noRoute = false;
  G.armed = false;
  G.last = undefined;
  G.moved = [];
});

type Env = MatchEventEnvelope;
type Build = () => { readonly state: MatchGameState; readonly calls: PlayCalls };

const NAMES = (id: PlayerId): string => `#${String(id)}`;

/** H0's tree (the sight block on the step-7 test tree, the outs unseen) with JF's block. */
const H0_JF: Tunables = withStep7(withStep7(withOuts(S7_TUNABLES, OUTS_UNSEEN), { sight: SIGHT_FILED }), { feel: FEEL_FILED });
/** H0's fixtures: each pass fixture with the picture, and the front with two extras. */
const H0_BUILDS: readonly (readonly [string, Build])[] = [
  ...PASS_FIXTURES.map(([name, build]) => [`${name}, pictured`, () => { const { state, calls } = build(); return { state, calls: withPicture(state, calls) }; }] as const),
  ["front +2", () => { const f = frontWithPicture({ extras: 2 }); return { state: f.scenario.state, calls: f.calls }; }],
];
/** Seeds a fixture (CHOSEN, as the statline test and `pocketGrounding.test.ts` play JF). */
const SEEDS = 120;
interface Tree {
  readonly name: string;
  readonly tunables: Tunables;
  readonly builds: readonly (readonly [string, Build])[];
  readonly seeds: number;
}
const TREES: readonly Tree[] = [
  { name: "JF", tunables: JFL_TUNABLES, builds: PASS_FIXTURES, seeds: SEEDS },
  { name: "H0 JF", tunables: H0_JF, builds: H0_BUILDS, seeds: SEEDS },
];

/** The step-up's two climbs used from the snap: the climb lane shut with no threat, so a clean MOVE is a slide. */
function noClimbs(t: Tunables): Tunables {
  // The tunables' type holds the literal 2 (they are `as const`); 0 is a test value, hence the cast.
  return { ...t, pocketMovement: { ...t.pocketMovement, stepUp: { ...t.pocketMovement.stepUp, maxPerPlay: 0 } } } as unknown as Tunables;
}
/** A one-roll target no roll reaches, so no man is registered (CHOSEN, as `pocketOneRoll.test.ts` sets it). */
const NEVER_REGISTERS = 1000;
const passFixture = (name: string): Build => PASS_FIXTURES.find(([n]) => n === name)![1];
const picturedPass = (name: string): readonly [string, Build] => [
  `${name}, pictured`,
  () => {
    const { state, calls } = passFixture(name)();
    return { state, calls: withPicture(state, calls) };
  },
];
/**
 * The plays where the slide and the step-up bring men sooner: JF's and H0's trees above bring none (MEASURED,
 * step7/build/logs/engine-docs/commitD/measure/render-3.log:15), so W5's rows are played on the two trees
 * `pocketOneRoll.test.ts` reaches them on (R8's roll-4), with the same fixtures and seed counts (CHOSEN there): H0's
 * tree with the climbs used up and no man registered (a clean expiry slides with men live on its side), and the
 * shape-L test tree at target 100 (a step-up meets a THROUGH man the one roll has not registered).
 */
const SOONER_TREES: readonly Tree[] = [
  {
    name: "H0, no climbs, no man registered",
    tunables: noClimbs(withStep7(withOuts(S7_TUNABLES, OUTS_UNSEEN), { sight: { ...SIGHT_J10, registration: { ...ONE_ROLL_FILED, target: NEVER_REGISTERS } } })),
    builds: [["front", () => { const f = frontWithPicture(); return { state: f.scenario.state, calls: f.calls }; }], picturedPass("front")],
    seeds: 400,
  },
  {
    name: "shape L, target 100",
    tunables: withStep7(withOuts(S7LW_TUNABLES, OUTS_UNSEEN), { sight: { ...SIGHT_J10, registration: { ...ONE_ROLL_FILED, target: 100 } } }),
    builds: [["front +2", passFixture("front +2")], picturedPass("front +2")],
    seeds: 160,
  },
];

interface Played {
  readonly where: string;
  readonly quarterback: string;
  readonly offense: TeamId;
  /** A man of the defense (the first rusher on the card) and his team, for the foul of another kind. */
  readonly defender: PlayerId;
  readonly defense: TeamId;
  readonly events: readonly Env[];
  readonly lifted: readonly Env[];
  /** The threats slide-sooner and the step-up's next tick moved on this play (the sight device). */
  readonly moved: typeof G.moved;
}

function corpus(prefix: string, trees: readonly Tree[] = TREES): Played[] {
  const out: Played[] = [];
  for (const tree of trees) {
    for (const [fixture, build] of tree.builds) {
      for (let i = 0; i < tree.seeds; i++) {
        G.armed = false;
        G.last = undefined;
        G.moved = [];
        const { state, calls } = build();
        const declared = withDeclaredAlignments(state, calls, tree.tunables);
        const p = playS7(state, declared, `${prefix}-${fixture}-${i}`, tree.tunables);
        out.push({
          where: `${tree.name} ${fixture} ${i}`,
          quarterback: String(state.quarterback),
          offense: state.offenseTeam,
          defender: declared.defense.rush[0]!.rusher,
          defense: state.defenseTeam,
          events: p.events,
          lifted: liftedS7(p),
          moved: G.moved,
        });
      }
    }
  }
  return out;
}

let atRest: Played[] | undefined;
/** The plays with no device, played once for the file. */
const plays = (): Played[] => (atRest ??= corpus("render-s7"));
let soonerAtRest: Played[] | undefined;
/** The plays on the trees where men are brought sooner, with no device. */
const soonerPlays = (): Played[] => (soonerAtRest ??= corpus("render-s7-sooner", SOONER_TREES));

const labelOf = (e: Env): string => checkOf(e)?.roll?.rngLabel ?? "";
const at = (e: Env): string => {
  const tick = tickOfEvent(e);
  return tick === undefined ? "-" : tick.toFixed(1);
};
const signed = (n: number): string => (n >= 0 ? `+${n}` : `${n}`);
const count = (text: string, word: string): number => text.split(word).length - 1;
const tally = (counts: Record<string, number>, key: string, by = 1): void => {
  counts[key] = (counts[key] ?? 0) + by;
};
const sorted = (counts: Record<string, number>): string => JSON.stringify(Object.fromEntries(Object.entries(counts).sort()));
const rollOf = (e: Env): RollDetail => {
  const roll = checkOf(e)?.roll;
  if (roll === undefined) throw new Error("no roll");
  return roll;
};

const ALARM = /\/movement\/t\d+\.\d\/[^/:]+:alarm$/;
const CONTACT = /\/movement\/t\d+\.\d\/[^/:]+:contact$/;
const DODGE = /\/rush\/t\d+\.\d\/[^/:]+:dodge$/;
const HEMMED = /\/movement\/t\d+\.\d:hemmed$/;
const PICKS: readonly (readonly [string, RegExp, string])[] = [
  ["alarm", ALARM, "(the alarm)"],
  ["contact choice", CONTACT, "(contact choice: a hand on him)"],
  ["hemmed-in pick", HEMMED, "(hemmed in)"],
];
/** Every word the renderer prints for step 7 alone. */
const NEW_WORDS = [
  "SIGHT AND FEEL",
  ": look at ",
  ": his guess at ",
  ": his feel for the box",
  "(the alarm)",
  "(contact choice: a hand on him)",
  "(hemmed in)",
  "hemmed-in",
  "with a hand on him",
  "comes sooner after",
  "dodged (SIDESTEP)",
  "FLAGS (",
  "FOUL ",
  "PENALTY ",
  "Officials (",
];

/** The decision row the renderer prints for a QB_DECISION with no target and no tier. */
const decisionRow = (e: Env): string => {
  if (e.event.type !== "QB_DECISION") throw new Error("no decision");
  const p = e.event.payload;
  expect(p.target).toBeUndefined();
  expect(p.tier).toBeUndefined();
  return `  ├─ Tick ${at(e)}: ${p.choice}${p.direction === undefined ? "" : ` (direction ${p.direction})`}`;
};

/**
 * The TRAVELLING each threat the engine moved was published as (passPlay publishes every move slide-sooner or the
 * step-up's next tick makes, and only those), by its place in `events`, with the decision that moved it: the man,
 * his threat's own `rollRef`, the new arrival and the tick, from the sight device, apart from the renderer's rule. A
 * rep won again under a block clock names the same beat label, so the label alone cannot tell them apart.
 */
function movedBy(where: string, events: readonly Env[], moved: Played["moved"]): Map<number, "SLIDE_POCKET" | "STEP_UP"> {
  const out = new Map<number, "SLIDE_POCKET" | "STEP_UP">();
  for (const m of moved) {
    const i = events.findIndex(
      (e, j) =>
        !out.has(j) &&
        e.event.type === "RUSH_THREAT" &&
        e.event.payload.state === "TRAVELLING" &&
        String(e.event.payload.rusher) === m.rusher &&
        e.event.payload.rollRef === m.rollRef &&
        e.event.payload.etaTick === m.eta &&
        tickOfEvent(e) === m.tick,
    );
    expect(i, `${where} ${m.rusher} ${m.by} at ${m.tick}`).toBeGreaterThanOrEqual(0);
    out.set(i, m.by);
  }
  return out;
}

describe("ADR-089 step 7: the renderer prints what both halves add", () => {
  it("his looks and his guesses print a row each, his feel for the box a pocket movement row; the stream before the lift prints none of them", { timeout: 300_000 }, () => {
    const counts: Record<string, number> = {};
    for (const { where, events, lifted } of plays()) {
      const text = renderPlay(lifted, NAMES);
      let sight = 0;
      for (const e of lifted) {
        const c = checkOf(e);
        if (c === undefined) continue;
        if (c.checkKind === "pocket_sense") {
          sight += 1;
          const back = labelOf(e).endsWith(":return");
          tally(counts, back ? "return look" : "look");
          expect(text, where).toContain(
            `  ├─ Tick ${at(e)}: look at #${String(c.actors[1])}${back ? " (his return: he came round behind)" : ""}\n` +
              `  │    ${formatRoll(rollOf(e))} vs. target ${String(c.target)}\n  │    Result: ${String(c.band)} (${signed(c.margin)})\n`,
          );
        } else if (c.checkKind === "pocket_feel") {
          sight += 1;
          tally(counts, "guess");
          expect(text, where).toContain(
            `  ├─ Tick ${at(e)}: his guess at #${String(c.actors[1])}'s arrival\n` +
              `  │    ${formatRoll(rollOf(e))}\n  │    Result: ${String(c.band)} (miss ${signed(c.margin)}%)\n`,
          );
        } else if (c.checkKind === "box_feel") {
          tally(counts, "feel for the box");
          expect(text, where).toContain(
            `  ├─ Tick ${at(e)}: his feel for the box (#${String(c.actors[0])})\n` +
              `  │    ${formatRoll(rollOf(e))} vs. target ${String(c.target)}\n  │    Result: ${String(c.band)} (${signed(c.margin)})\n`,
          );
        }
      }
      expect(text.includes("SIGHT AND FEEL ("), where).toBe(sight > 0);
      const before = renderPlay(events, NAMES);
      for (const word of ["SIGHT AND FEEL", ": look at ", ": his guess at ", ": his feel for the box"]) expect(before, `${where} ${word}`).not.toContain(word);
    }
    console.log(`2.11 render sight and feel, ${plays().length} plays: ${sorted(counts)}`);
    // MEASURED on these seeds (2026-12-06, step7/build/logs/engine-docs/commitD/measure/render-3.log:9): 1264 looks,
    // 189 return looks, 966 guesses, 62 feels for the box in 3240 plays. The floors are about half each (CHOSEN), so
    // each row's assert stays exercised.
    const FLOORS: Readonly<Record<string, number>> = { look: 600, "return look": 90, guess: 480, "feel for the box": 30 };
    for (const [key, floor] of Object.entries(FLOORS)) expect(counts[key] ?? 0, key).toBeGreaterThanOrEqual(floor);
  });

  it("the alarm's, the contact choice's and the hemmed-in pick's rows say which they are; SLIDE_POCKET and SIDESTEP print as decisions", { timeout: 300_000 }, () => {
    const counts: Record<string, number> = {};
    for (const { where, quarterback, events, lifted } of plays()) {
      const text = renderPlay(lifted, NAMES);
      const before = renderPlay(events, NAMES);
      for (const e of lifted) {
        if (e.event.type === "QB_DECISION" && (e.event.payload.choice === "SLIDE_POCKET" || e.event.payload.choice === "SIDESTEP")) {
          tally(counts, `decision ${e.event.payload.choice}`);
          expect(text, where).toContain(`${decisionRow(e)}\n`);
          // Before the lift the decision is a record off the stream, so no row prints it.
          expect(before, where).not.toContain(`${decisionRow(e)}\n`);
          continue;
        }
        if (e.event.type === "THROWAWAY" && CONTACT.test(e.event.payload.rollRef ?? "")) {
          tally(counts, "contact choice throwaway");
          expect(e.event.payload.cause, where).toBe("POCKET_DURESS");
          expect(text, where).toContain(
            `  ├─ Tick ${at(e)}: throws it away with a hand on him (POCKET_DURESS${e.event.payload.outsideTackleBox === true ? ", outside the tackle box" : ""}; the contact choice)\n`,
          );
          continue;
        }
        const c = checkOf(e);
        if (c?.checkKind !== "pocket_movement") continue;
        for (const [key, label, words] of PICKS) {
          if (!label.test(labelOf(e))) continue;
          tally(counts, key);
          const row = `  ├─ Tick ${at(e)}: pocket movement ${words} (#${quarterback})\n  │    ${formatRoll(rollOf(e))} vs. target ${String(c.target ?? "-")}\n`;
          // On the stream before the lift as after it: these CHECKs are in contracts' kinds.
          expect(text, where).toContain(row);
          expect(before, where).toContain(row);
        }
      }
    }
    console.log(`2.11 render picks and decisions, ${plays().length} plays: ${sorted(counts)}`);
    // MEASURED on these seeds (2026-12-06, step7/build/logs/engine-docs/commitD/measure/render-3.log:12): 352 alarm
    // picks, 66 contact choices (11 of them a THROWAWAY), 62 hemmed-in picks, 47 SLIDE_POCKET and 219 SIDESTEP
    // decisions. The floors are about half each (CHOSEN).
    const FLOORS: Readonly<Record<string, number>> = {
      alarm: 170,
      "contact choice": 30,
      "contact choice throwaway": 5,
      "hemmed-in pick": 30,
      "decision SLIDE_POCKET": 20,
      "decision SIDESTEP": 100,
    };
    for (const [key, floor] of Object.entries(FLOORS)) expect(counts[key] ?? 0, key).toBeGreaterThanOrEqual(floor);
  });

  it("a TRAVELLING the slide or the step-up publishes again prints as that decision's effect, in the arrival list and beside the decision, never as a won rep or a beaten late block; a DELAYED naming a dodge prints as the dodge's", { timeout: 300_000 }, () => {
    const counts: Record<string, number> = {};
    for (const [corpusName, played] of [["JF and H0", plays()], ["sooner", soonerPlays()]] as const) {
      for (const { where, lifted, moved } of played) {
        const text = renderPlay(lifted, NAMES);
        const again = movedBy(where, lifted, moved);
        let decision: Env | undefined;
        let beside: string[] = [];
        const blocks: string[] = [];
        // A decision's row with every effect row under it, as the decision section prints them.
        const close = (): void => {
          if (decision !== undefined && beside.length > 0) blocks.push(`${decisionRow(decision)}\n${beside.join("")}`);
          beside = [];
        };
        let reps = 0;
        let lateBlocks = 0;
        for (const [i, e] of lifted.entries()) {
          if (e.event.type === "QB_DECISION") {
            close();
            decision = e;
          }
          if (e.event.type !== "RUSH_THREAT") continue;
          const p = e.event.payload;
          const who = `#${String(p.rusher)}`;
          const eta = p.etaTick.toFixed(1);
          if (p.state === "DELAYED" && DODGE.test(p.rollRef)) {
            tally(counts, `${corpusName}: DELAYED naming a dodge`);
            expect(text, where).toContain(`  │    Tick ${at(e)}: ${who} dodged (SIDESTEP), arrival now ${eta}\n`);
          }
          if (p.state !== "TRAVELLING" || tickOfEvent(e) === undefined) continue;
          const by = again.get(i);
          if (by === undefined) {
            if (p.origin === "WON_REP") reps += 1;
            else lateBlocks += 1;
            continue;
          }
          // Published again: right after the SLIDE_POCKET or the STEP_UP that moved him, on its tick.
          const choice = decision?.event.type === "QB_DECISION" ? decision.event.payload.choice : undefined;
          expect(choice, where).toBe(by);
          expect(tickOfEvent(decision!), where).toBe(tickOfEvent(e));
          tally(counts, `${corpusName}: TRAVELLING again after ${by}`);
          const words = by === "SLIDE_POCKET" ? "the slide (SLIDE_POCKET)" : "the step-up (STEP_UP)";
          const approach = p.approach === undefined ? "" : ` [${p.approach}]`;
          expect(text, where).toContain(`  │    Tick ${at(e)}: ${who} comes sooner after ${words}, arrival now ${eta}${approach}\n`);
          beside.push(`  │    ${who} comes sooner after ${words}, arrival now ${eta}\n`);
        }
        close();
        for (const block of blocks) expect(text, where).toContain(block);
        // Every won rep and every beaten late block prints as one, and nothing else does.
        expect(count(text, " wins the rep "), where).toBe(reps);
        expect(count(text, " beats his late block "), where).toBe(lateBlocks);
        expect(count(text, " comes sooner after "), where).toBe(2 * again.size);
      }
    }
    console.log(`2.11 render effects, ${plays().length} and ${soonerPlays().length} plays: ${sorted(counts)}`);
    // MEASURED on these seeds (2026-12-06, step7/build/logs/engine-docs/commitD/measure/render-3.log:15): JF's and H0's
    // 3240 plays bring no man sooner and have 132 DELAYEDs naming a dodge; the 880 sooner plays have 5 TRAVELLINGs
    // after a SLIDE_POCKET, 3 after a STEP_UP and 31 DELAYEDs naming a dodge (before the trees moved to shape L on 2026-12-25).
    // The floors are about half each (CHOSEN),
    // at least 1, so each row's assert stays exercised; with the effects not read (a mutant, decisionEffects finding
    // none) this test fails (step7/build/logs/engine-docs/commitD/mutant/w5-mutant.log, exit 1 by design).
    const FLOORS: Readonly<Record<string, number>> = {
      "JF and H0: DELAYED naming a dodge": 60,
      "sooner: TRAVELLING again after SLIDE_POCKET": 1,
      "sooner: TRAVELLING again after STEP_UP": 1,
    };
    for (const [key, floor] of Object.entries(FLOORS)) expect(counts[key] ?? 0, key).toBeGreaterThanOrEqual(floor);
  });

  it("each RollDetail on a lifted stream is printed at most once, and each step-7 CHECK's exactly once", { timeout: 300_000 }, () => {
    let checks = 0;
    for (const { where, lifted } of plays()) {
      const text = renderPlay(lifted, NAMES);
      for (const e of lifted) {
        const c = checkOf(e);
        if (c === undefined) continue;
        for (const roll of [c.roll, c.opposedRoll]) {
          if (roll === undefined) continue;
          expect(count(text, `[${roll.rngLabel}]`), `${where} ${roll.rngLabel}`).toBeLessThanOrEqual(1);
        }
        const step7 =
          c.checkKind === "pocket_sense" || c.checkKind === "pocket_feel" || c.checkKind === "box_feel" || [ALARM, CONTACT, DODGE, HEMMED].some((r) => r.test(labelOf(e)));
        if (!step7) continue;
        checks += 1;
        expect(count(text, `[${labelOf(e)}]`), `${where} ${labelOf(e)}`).toBe(1);
      }
    }
    console.log(`2.11 render step-7 CHECKs printed once: ${String(checks)}`);
    // MEASURED on these seeds (2026-12-06, step7/build/logs/engine-docs/commitD/measure/render-3.log:18): 3180; the
    // floor is about half (CHOSEN).
    expect(checks).toBeGreaterThan(1500);
  });
});

describe("ADR-089 step 7: the hemmed-in pick forced, and the grounding call", () => {
  const pickOf = (events: readonly Env[]): Env | undefined => events.find((e) => HEMMED.test(labelOf(e)));

  it("a forced THROWAWAY says it is the hemmed-in pick's; a forced DRILL's reps say so, and an escape's do not", { timeout: 300_000 }, () => {
    const counts: Record<string, number> = {};
    G.only = "THROWAWAY";
    for (const { where, lifted } of corpus("render-s7-throwaway")) {
      const pick = pickOf(lifted);
      if (pick === undefined) continue;
      const thrown = lifted.find((e) => e.event.type === "THROWAWAY" && e.event.payload.rollRef === labelOf(pick));
      expect(thrown, where).toBeDefined();
      if (thrown?.event.type !== "THROWAWAY") continue;
      expect(thrown.event.payload.outsideTackleBox, where).toBe(false);
      tally(counts, "hemmed-in throwaway");
      expect(renderPlay(lifted, NAMES), where).toContain(`  ├─ Tick ${at(thrown)}: throws it away hemmed in (POCKET_DURESS; the hemmed-in pick)\n`);
    }
    G.only = "DRILL";
    for (const { where, lifted } of corpus("render-s7-drill")) {
      const text = renderPlay(lifted, NAMES);
      const pick = pickOf(lifted);
      for (const e of lifted) {
        const c = checkOf(e);
        if (c?.checkKind !== "scramble_drill") continue;
        const hemmed = pick !== undefined && c.rollRef === labelOf(pick);
        tally(counts, hemmed ? "hemmed-in drill rep" : "escape drill rep");
        const row = `  ├─ Tick ${at(e)}: #${String(c.actors[0])} vs. ${c.actors[1] === undefined ? "nobody" : `#${String(c.actors[1])}`}`;
        expect(text, where).toContain(`${row}${hemmed ? " (the hemmed-in DRILL)" : ""}\n`);
      }
    }
    console.log(`2.11 render hemmed-in pick forced: ${sorted(counts)}`);
    // MEASURED on these seeds (2026-12-06, step7/build/logs/engine-docs/commitD/measure/render-3.log:21): 74 forced
    // THROWAWAYs, 209 hemmed-in DRILL reps and 801 escape DRILL reps. The floors are about half each (CHOSEN).
    const FLOORS: Readonly<Record<string, number>> = { "hemmed-in throwaway": 15, "hemmed-in drill rep": 100, "escape drill rep": 400 };
    for (const [key, floor] of Object.entries(FLOORS)) expect(counts[key] ?? 0, key).toBeGreaterThanOrEqual(floor);
  });

  it("the grounding call prints its FOUL, the officials' CHECK, the PENALTY_OPTION and the PENALTY from their own fields, and a foul of another kind prints the same way", { timeout: 300_000 }, () => {
    G.only = "THROWAWAY";
    G.noRoute = true;
    const seen = { called: 0, flagged: 0 };
    for (const { where, quarterback, offense, defender, defense, lifted } of corpus("render-s7-call")) {
      if (pickOf(lifted) === undefined) continue;
      const text = renderPlay(lifted, NAMES);
      const foul = lifted.find((e) => e.event.type === "FOUL");
      const officials = lifted.find((e) => checkOf(e)?.checkKind === "official_sees");
      expect(foul, where).toBeDefined();
      expect(officials, where).toBeDefined();
      if (foul?.event.type !== "FOUL" || officials === undefined) continue;
      seen.called += 1;
      const f = foul.event.payload;
      expect([f.kind, f.player, f.team, f.when], where).toEqual(["INTENTIONAL_GROUNDING", quarterback, offense, "DURING_PLAY"]);
      const foulRow = `FOUL INTENTIONAL_GROUNDING by #${quarterback} (team ${String(offense)})`;
      expect(text, where).toContain(`FLAGS (ADR-093: the foul, the officials' roll, the option and the penalty):\n  ├─ Tick ${at(foul)}: ${foulRow}, DURING_PLAY, at yard line ${f.yardLine}: ${f.flagged ? "flagged" : "no flag"}\n`);
      const o = checkOf(officials)!;
      expect(o.band, where).toBeUndefined();
      expect(text, where).toContain(`  │    Officials (official_sees): ${formatRoll(rollOf(officials))} vs. target ${String(o.target)}\n  │    Result: - (${signed(o.margin)}) [${o.tier}]\n`);
      const option = lifted.find((e) => e.event.type === "COACH_DECISION");
      const penalty = lifted.find((e) => e.event.type === "PENALTY");
      expect(option !== undefined, where).toBe(f.flagged);
      expect(penalty !== undefined, where).toBe(f.flagged);
      let penaltyRow = "";
      if (option?.event.type === "COACH_DECISION" && penalty?.event.type === "PENALTY") {
        seen.flagged += 1;
        expect(text, where).toContain(`  │    Option: team ${String(option.event.payload.team)} takes ${option.event.payload.choice}\n`);
        const p = penalty.event.payload;
        expect(p.outcome, where).toBe("ENFORCED");
        if (p.outcome !== "ENFORCED") continue;
        const enf = p.enforcement;
        const tail = enf.safety
          ? `: a safety, ${enf.yards} yards from ${enf.spot}`
          : `: ${enf.yards} yards from ${enf.spot}${enf.halfTheDistance ? " (half the distance)" : ""}, ${enf.down}`;
        penaltyRow = `PENALTY INTENTIONAL_GROUNDING on #${quarterback} (team ${String(offense)})`;
        expect(text, where).toContain(`  │    ${penaltyRow}: ENFORCED${tail}${p.freePlay ? ", a free play" : ""}\n`);
      }
      // The flag's yards are its enforcement's, never the play's (ADR-010): the result is the throwaway's.
      expect(text, where).toContain("PLAY RESULT:\n  ├─ Yards: 0\n");
      // A foul of another kind on a man of the defense in the call's place prints the same way, its kind and man its
      // own.
      const other = lifted.map((e): Env => {
        if (e.event.type === "FOUL") return { ...e, event: { ...e.event, payload: { ...e.event.payload, kind: "DEFENSIVE_HOLDING", player: defender, team: defense } } };
        if (e.event.type === "PENALTY") return { ...e, event: { ...e.event, payload: { ...e.event.payload, kind: "DEFENSIVE_HOLDING", player: defender, team: defense } } };
        return e;
      });
      let expected = text.replace(foulRow, `FOUL DEFENSIVE_HOLDING by #${String(defender)} (team ${String(defense)})`);
      if (penaltyRow !== "") expected = expected.replace(penaltyRow, `PENALTY DEFENSIVE_HOLDING on #${String(defender)} (team ${String(defense)})`);
      expect(renderPlay(other, NAMES), where).toBe(expected);
    }
    console.log(`2.11 render grounding calls: ${JSON.stringify(seen)}`);
    // MEASURED on these seeds (2026-12-06, step7/build/logs/engine-docs/commitD/measure/render-3.log:24): 63 calls, 60
    // of them flagged. The floors are about half each (CHOSEN).
    expect(seen.called).toBeGreaterThanOrEqual(30);
    expect(seen.flagged).toBeGreaterThanOrEqual(30);
  });

  it("a safety and a declined flag print from their own fields (a synthetic stream: the call's PENALTY changed)", { timeout: 300_000 }, () => {
    G.only = "THROWAWAY";
    G.noRoute = true;
    const flagged = corpus("render-s7-call").find((p) => p.lifted.some((e) => e.event.type === "PENALTY"));
    expect(flagged).toBeDefined();
    const { quarterback, offense, lifted } = flagged!;
    const swap = (enf: (p: Extract<Env["event"], { type: "PENALTY" }>["payload"]) => Extract<Env["event"], { type: "PENALTY" }>["payload"]): Env[] =>
      lifted.map((e): Env => (e.event.type === "PENALTY" ? { ...e, event: { ...e.event, payload: enf(e.event.payload) } } : e));
    const head = `  │    PENALTY INTENTIONAL_GROUNDING on #${quarterback} (team ${String(offense)})`;
    const safety = swap((p) => ({ kind: p.kind, player: p.player, team: p.team, rollRef: p.rollRef, freePlay: false, outcome: "ENFORCED", enforcement: { safety: true, spot: "SPOT_OF_FOUL", yards: 0 } }));
    expect(renderPlay(safety, NAMES)).toContain(`${head}: ENFORCED: a safety, 0 yards from SPOT_OF_FOUL\n`);
    const declined = swap((p) => ({ kind: p.kind, player: p.player, team: p.team, rollRef: p.rollRef, freePlay: true, outcome: "DECLINED" }));
    expect(renderPlay(declined, NAMES)).toContain(`${head}: DECLINED, a free play\n`);
  });
});

describe("ADR-089 step 7: a legacy or pocket-1.s1 to s6 game prints as before", () => {
  const fixture = buildGameFixture({ seed: "render-s7-games" });
  const pictured = { ...fixture.inputs, callers: { home: withLineUp(fixture.inputs.callers.home), away: withLineUp(fixture.inputs.callers.away) } };
  /** Legacy with no picture; every set of steps 1 to 6 (the test bundles) with the picture, as their shape needs it. */
  const GAMES: readonly (readonly [string, Tunables | undefined])[] = [
    ["legacy", undefined],
    ["s1", L5_TUNABLES],
    ["s2", L5F_TUNABLES],
    ["s3", L3_TUNABLES],
    ["s4", S4_TUNABLES],
    ["T", T_TUNABLES],
    ["s5", S5_TUNABLES],
    ["s6", S6_TUNABLES],
    ["s6 shape L", S6L_TUNABLES],
  ];
  /** FNV-1a over UTF-16 code units, printed `fnv1a:` and eight hex digits (the digest form of plan §3.2). */
  const fnv1a = (text: string): string => {
    let h = 0x811c9dc5;
    for (let i = 0; i < text.length; i++) {
      h ^= text.charCodeAt(i);
      h = Math.imul(h, 0x01000193);
    }
    return `fnv1a:${(h >>> 0).toString(16).padStart(8, "0")}`;
  };

  it("every play of each game prints the printout measured at the base, with none of the new words", { timeout: 300_000 }, () => {
    const digests: Record<string, string> = {};
    for (const [name, tunables] of GAMES) {
      const result = tunables === undefined ? simulateGame(fixture.state, fixture.inputs, fixture.seed) : simulateGame(fixture.state, pictured, fixture.seed, tunables);
      const byPlay = new Map<string, Env[]>();
      for (const e of result.events as readonly Env[]) {
        const playId = (e.event as { readonly playId?: string }).playId;
        if (playId === undefined) continue;
        const list = byPlay.get(playId) ?? [];
        list.push(e);
        byPlay.set(playId, list);
      }
      let text = "";
      for (const events of byPlay.values()) text += renderPlay(events, NAMES);
      for (const word of NEW_WORDS) expect(text, `${name} ${word}`).not.toContain(word);
      digests[name] = `${String(byPlay.size)} plays, ${String(text.length)} characters, ${fnv1a(text)}`;
    }
    console.log(`2.11 render digests: ${JSON.stringify(digests)}`);
    // MEASURED (2026-12-06, step7/build/logs/engine-docs/commitD/measure/render-base.log:8) with the renderer as at the
    // base: no file under packages/engine/src/debug, packages/engine/src/sim or packages/contracts differed from
    // 649e8cf (measure/src-at-base-2.log). `legacy` and `T` are those values. The others were measured again on
    // 2026-12-25, when their test bundles moved onto shape L, and are the same with the engine's source as at
    // `29f847ef`.
    expect(digests).toEqual({
      legacy: "169 plays, 668045 characters, fnv1a:7469fd5f",
      s1: "183 plays, 727637 characters, fnv1a:ef6754a0",
      s2: "186 plays, 738093 characters, fnv1a:979519de",
      s3: "181 plays, 729819 characters, fnv1a:03ab6f66",
      s4: "193 plays, 787196 characters, fnv1a:4d87f8a9",
      T: "169 plays, 677751 characters, fnv1a:1a730b14",
      s5: "194 plays, 805920 characters, fnv1a:cb339d3f",
      s6: "187 plays, 793418 characters, fnv1a:df2b2652",
      "s6 shape L": "201 plays, 853834 characters, fnv1a:fb7b4198",
    });
  });
});
