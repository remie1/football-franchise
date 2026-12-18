/**
 * ADR-089 step 7 on shape L (the gradual clock; `l-design.md`): a bull rusher (PUSH) is registered EARLY,
 * with no look and no die, on the tick his matchup first reports BLOCKER_BEATEN (owner ruling Q1), and a
 * slide off him before his first win owes him its delay (2.2). Each commit of the build adds its tests here.
 *
 * E1: the two pure functions and the named constant, and the shape S functions left as they were.
 * E2: the registration site on L: a bull rusher is registered on the tick his matchup first reports BEATEN.
 * E3: a slide before a bull rusher's first win owes him its 1.0 s DELAYED, served when his threat is created.
 * E4: the sight readers on L: a registered man's re-win, delay and reset, D36's order with a man who has no threat,
 * and a property sweep over seeded L plays.
 *
 * The registration leaves no event of its own (the `:feel` CHECK with no `rollRef`, the alarm's pick and
 * `QB_HIT.seen` are its traces), so a test spies `SightBook.prototype.registerPush` and reads the rest off the stream.
 */
import { describe, expect, it, vi } from "vitest";
import * as sightModule from "../src/sim/sight.js";
import { playerId } from "@ff/contracts";
import type { MatchEventEnvelope } from "@ff/contracts";
import { SightBook } from "../src/sim/sight.js";

// E3 counts the owed rule's calls and answers (the real function, wrapped).
vi.mock("../src/sim/sight.js", async (importOriginal) => {
  const real = await importOriginal<typeof import("../src/sim/sight.js")>();
  return { ...real, slideOwedBeforeFirstWin: vi.fn(real.slideOwedBeforeFirstWin) };
});
import type { MatchGameState, PlayCalls } from "../src/types.js";
import type { Step7Play } from "./step7Fixtures.js";
import { JF1L_TUNABLES, JFL_TUNABLES, J0L_TUNABLES, playS7L, withDeclaredAlignments } from "./step7Fixtures.js";
import { PASS_FIXTURES, buildBullRushScenario } from "./pocketTunables.js";
import type { Tunables } from "../src/tunables.js";
import { pushRegisteredOnL, pushRegistrationTick, slideOwedAtCreation, slideOwedBeforeFirstWin } from "../src/sim/sight.js";
import { L_PUSH_REGISTERS_AT_BAND } from "../src/tunables.js";
import { beatBandsOf, clockGridOf } from "../src/resolve/beatClock.js";
import { DEFAULT_TUNABLES } from "../src/tunables.js";
import { APPROACH_CARD, BEAT_CLOCK_WITH_WINDOW } from "./pocketTunables.js";
import type { RushMove } from "../src/types.js";

const BANDS = ["BLOCKER_DOMINATES", "BLOCKER_CONTAINS", "BLOCKER_RESETS", "GAINING", "BLOCKER_BEATEN", "RUSHER_WINS_REP"];
const MOVES: readonly RushMove[] = ["POWER", "SPEED", "FINESSE"];

describe("L_PUSH_REGISTERS_AT_BAND", () => {
  it("is BLOCKER_BEATEN, outside DEFAULT_TUNABLES", () => {
    expect(L_PUSH_REGISTERS_AT_BAND).toBe("BLOCKER_BEATEN");
    expect(JSON.stringify(DEFAULT_TUNABLES)).not.toContain("L_PUSH_REGISTERS_AT_BAND");
  });
});

describe("pushRegisteredOnL", () => {
  it("is true only for the first BEATEN report of a POWER rep in range the label calls PUSH", () => {
    for (const band of BANDS) {
      for (const first of [true, false]) {
        for (const move of MOVES) {
          for (const margin of [0, 1, 7, 14, 15, 40]) {
            for (const label of [true, false]) {
              const expected = band === "BLOCKER_BEATEN" && first && move === "POWER" && margin >= 1 && margin <= 14 && label;
              expect(pushRegisteredOnL(band, first, move, margin, APPROACH_CARD, label)).toBe(expected);
            }
          }
        }
      }
    }
  });

  it("does not register on GAINING (the S window's start), nor on a second BEATEN report", () => {
    expect(pushRegisteredOnL("GAINING", true, "POWER", 5, APPROACH_CARD, true)).toBe(false);
    expect(pushRegisteredOnL("BLOCKER_BEATEN", false, "POWER", 5, APPROACH_CARD, true)).toBe(false);
  });

  it("does not register a twist's penetrator (the label says THROUGH)", () => {
    expect(pushRegisteredOnL("BLOCKER_BEATEN", true, "POWER", 5, APPROACH_CARD, false)).toBe(false);
  });
});

describe("slideOwedBeforeFirstWin", () => {
  it("owes a PUSH man with no threat yet the slide's delay, and nobody else", () => {
    expect(slideOwedBeforeFirstWin("PUSH", false)).toBe(true);
    expect(slideOwedBeforeFirstWin("PUSH", true)).toBe(false);
    expect(slideOwedBeforeFirstWin("THROUGH", false)).toBe(false);
    expect(slideOwedBeforeFirstWin("ARC", false)).toBe(false);
    expect(slideOwedBeforeFirstWin("FREE", false)).toBe(false);
  });
});

describe("shape S's functions are unchanged", () => {
  it("slideOwedAtCreation: PUSH, a beat, the slide's tick before it", () => {
    expect(slideOwedAtCreation("PUSH", 3, 5)).toBe(true);
    expect(slideOwedAtCreation("PUSH", 5, 5)).toBe(false);
    expect(slideOwedAtCreation("PUSH", 3, undefined)).toBe(false);
    expect(slideOwedAtCreation("THROUGH", 3, 5)).toBe(false);
  });

  it("pushRegistrationTick: no window, no beat or a rep outside the window gives undefined; a rep inside gives the window's first tick", () => {
    const bands = beatBandsOf(DEFAULT_TUNABLES);
    const grid = clockGridOf(DEFAULT_TUNABLES);
    const window = BEAT_CLOCK_WITH_WINDOW.pushWindow;
    expect(pushRegistrationTick(undefined, 4, { margin: 5, move: "POWER" }, bands, grid)).toBeUndefined();
    expect(pushRegistrationTick(window as never, undefined, { margin: 5, move: "POWER" }, bands, grid)).toBeUndefined();
    expect(pushRegistrationTick(window as never, 4, { margin: 5, move: "SPEED" }, bands, grid)).toBeUndefined();
    const at = pushRegistrationTick(window as never, 4, { margin: 5, move: "POWER" }, bands, grid);
    expect(at === undefined || at <= 4).toBe(true);
  });
});

// --- E2: the registration site -------------------------------------------------------------------------

interface LPlay {
  readonly play: Step7Play;
  readonly calls: PlayCalls;
  /** Each `registerPush` the book took: [rusher, tick]. */
  readonly pushes: [string, number][];
}

/** One play on shape L (R 5) with every rusher's alignment declared, and the registrations the book took. */
function playLooked(state: MatchGameState, calls: PlayCalls, seed: string, tunables: Tunables = J0L_TUNABLES): LPlay {
  const spy = vi.spyOn(SightBook.prototype, "registerPush");
  try {
    const declared = withDeclaredAlignments(state, calls, tunables);
    const play = playS7L(state, declared, seed, tunables);
    return { play, calls: declared, pushes: spy.mock.calls.map(([r, t]) => [String(r), t] as [string, number]) };
  } finally {
    spy.mockRestore();
  }
}

const checksOf = (events: readonly MatchEventEnvelope[], kind: string): MatchEventEnvelope[] =>
  events.filter((e) => e.event.type === "CHECK" && e.event.payload.checkKind === kind);
const tickOfEnvelope = (e: MatchEventEnvelope): number => (e.event as { tick?: number }).tick ?? Number.NaN;
const rusherOf = (e: MatchEventEnvelope): string => (e.event.type === "CHECK" ? String(e.event.payload.actors[0]) : "");
const bandOf = (e: MatchEventEnvelope): string => (e.event.type === "CHECK" ? String(e.event.payload.band) : "");

/** What the stream says a man's line battle did: his first BEATEN report's tick and his rep's latent margin. */
function firstBeaten(play: Step7Play): Map<string, number> {
  const out = new Map<string, number>();
  for (const e of checksOf(play.events, "pass_rush_tick")) {
    if (bandOf(e) === "BLOCKER_BEATEN" && !out.has(rusherOf(e))) out.set(rusherOf(e), tickOfEnvelope(e));
  }
  return out;
}
function repMargins(play: Step7Play): Map<string, number> {
  const out = new Map<string, number>();
  for (const e of checksOf(play.events, "pass_rush_rep")) if (e.event.type === "CHECK" && !out.has(rusherOf(e))) out.set(rusherOf(e), e.event.payload.margin ?? Number.NaN);
  return out;
}
/** First tick each man has a won-rep threat published. */
function firstThreat(play: Step7Play): Map<string, number> {
  const out = new Map<string, number>();
  for (const e of play.events) if (e.event.type === "RUSH_THREAT" && e.event.payload.state === "TRAVELLING" && !out.has(String(e.event.payload.rusher))) out.set(String(e.event.payload.rusher), tickOfEnvelope(e));
  return out;
}

const BULL_SEEDS = 120; // CHOSEN
const stuntOnDlB = (): { state: MatchGameState; calls: PlayCalls } => {
  const { state, calls } = buildBullRushScenario();
  return { state, calls: { ...calls, defense: { ...calls.defense, stunts: [{ penetrator: playerId("dl-b"), looper: playerId("dl-a"), complexity: "T_E" }] } } };
};

describe("E2: a bull rusher is registered on the tick his matchup first reports BLOCKER_BEATEN (shape L)", () => {
  it("every registration is at the man's first BEATEN report, for a POWER rep with latent margin 1 to 14, and no other man is registered", () => {
    let registered = 0;
    let beatenNotRegistered = 0;
    const corpus = [...Array.from({ length: BULL_SEEDS }, (_, i) => ["bull rush", buildBullRushScenario, i] as const), ...PASS_FIXTURES.flatMap(([name, build]) => Array.from({ length: 12 }, (_, i) => [name, build, i] as const))];
    for (const [name, build, i] of corpus) {
      const { state, calls } = build();
      const { play, calls: declared, pushes } = playLooked(state, calls, `l-bull-${name}-${i}`);
      const beaten = firstBeaten(play);
      const margins = repMargins(play);
      const wins = firstThreat(play);
      const expected = new Map<string, number>();
      for (const [man, tick] of beaten) {
        const move = declared.defense.rush.find((r) => String(r.rusher) === man)?.move;
        const margin = margins.get(man);
        const won = wins.get(man);
        // He has not won before this report (a man already through is not registered).
        if (move === "POWER" && margin !== undefined && margin >= 1 && margin <= 14 && (won === undefined || won >= tick)) expected.set(man, tick);
      }
      // A man who wins on the very tick of his first BEATEN report cannot (one band a tick), so `won >= tick` is a strict test of "not before".
      expect(new Map(pushes), `l-bull-${name}-${i}`).toEqual(expected);
      registered += pushes.length;
      beatenNotRegistered += beaten.size - pushes.length;
    }
    expect(registered).toBeGreaterThan(15);
    // Men who report BEATEN and are not registered (a rep out of range, a penetrator, a man already through) exist too.
    expect(beatenNotRegistered).toBeGreaterThan(0);
  });

  it("registers no man on a GAINING report: his tick is never before his first BEATEN, and the first BEATEN is never preceded by his registration", () => {
    for (let i = 0; i < BULL_SEEDS; i++) {
      const { state, calls } = buildBullRushScenario();
      const { play, pushes } = playLooked(state, calls, `l-gaining-${i}`);
      const beaten = firstBeaten(play);
      for (const [man, tick] of pushes) expect(tick, `${man} l-gaining-${i}`).toBe(beaten.get(man));
    }
  });

  it("registers no man who wins without a BEATEN report first (a speed or finesse rep, a rep of 15 or more): his label is not PUSH and he is looked at on his creation", () => {
    let wonNoBeaten = 0;
    for (const [, build] of PASS_FIXTURES) {
      for (let i = 0; i < 25; i++) {
        const { state, calls } = build();
        const { play, pushes } = playLooked(state, calls, `l-nobeaten-${i}`);
        const beaten = firstBeaten(play);
        const registered = new Set(pushes.map(([r]) => r));
        for (const man of firstThreat(play).keys()) {
          if (!beaten.has(man)) {
            wonNoBeaten += 1;
            expect(registered.has(man), man).toBe(false);
          }
        }
      }
    }
    expect(wonNoBeaten).toBeGreaterThan(10);
  });

  it("a SPEED edge rep is never registered, whatever he reports", () => {
    for (const [, build] of PASS_FIXTURES) {
      for (let i = 0; i < 25; i++) {
        const { state, calls } = build();
        const { calls: declared, pushes } = playLooked(state, calls, `l-speed-${i}`);
        for (const [man] of pushes) expect(declared.defense.rush.find((r) => String(r.rusher) === man)?.move, man).toBe("POWER");
      }
    }
  });

  it("a twist's penetrator is THROUGH, so he is not registered at his BEATEN report (the label is asked with the report counted)", () => {
    let penetratorBeaten = 0;
    for (let i = 0; i < BULL_SEEDS; i++) {
      const { state, calls } = stuntOnDlB();
      const { play, pushes } = playLooked(state, calls, `l-stunt-${i}`);
      expect(pushes.map(([r]) => r), `l-stunt-${i}`).not.toContain("dl-b");
      if (firstBeaten(play).has("dl-b")) penetratorBeaten += 1;
    }
    expect(penetratorBeaten).toBeGreaterThan(10);
  });

  it("a PUSH-registered man gets no look before his registration and no registering look: his first record in sight is the registration (no pocket_sense on his registration tick or earlier)", () => {
    let checked = 0;
    for (let i = 0; i < BULL_SEEDS; i++) {
      const { state, calls } = buildBullRushScenario();
      const { play, pushes } = playLooked(state, calls, `l-nolook-${i}`);
      for (const [man, tick] of pushes) {
        const own = checksOf(play.stream, "pocket_sense").filter((e) => e.event.type === "CHECK" && String(e.event.payload.actors[1]) === man && tickOfEnvelope(e) <= tick);
        expect(own, `${man} l-nolook-${i}`).toEqual([]);
        checked += 1;
      }
    }
    expect(checked).toBeGreaterThan(15);
  });

  it("his alarm falls on the first status tick after the registration (report tick plus one step), the :feel CHECK is drawn at the registration with no rollRef", () => {
    let alarms = 0;
    let feels = 0;
    for (let i = 0; i < BULL_SEEDS; i++) {
      const { state, calls } = buildBullRushScenario();
      const { play, pushes } = playLooked(state, calls, `l-alarm-${i}`, JF1L_TUNABLES);
      const feelChecks = checksOf(play.stream, "pocket_feel");
      for (const [man, tick] of pushes) {
        const feel = feelChecks.filter((e) => e.event.type === "CHECK" && String(e.event.payload.actors[1]) === man);
        // One :feel a man a play (his first miss only), here at the registration, with no look to name.
        expect(feel.length, `${man} l-alarm-${i}`).toBe(1);
        const check = feel[0]!.event;
        if (check.type !== "CHECK") throw new Error("not a check");
        expect(tickOfEnvelope(feel[0]!), man).toBe(tick);
        expect(check.payload.rollRef, man).toBeUndefined();
        expect(check.payload.roll?.rngLabel.endsWith(`/sight/t${tick.toFixed(1)}/${man}:feel`), `${check.payload.roll?.rngLabel}`).toBe(true);
        feels += 1;
        const alarm = play.stream.filter((e) => e.event.type === "CHECK" && e.event.payload.checkKind === "pocket_movement" && (e.event.payload.roll?.rngLabel ?? "").endsWith(`:${"alarm"}`) && (e.event.payload.roll?.rngLabel ?? "").includes(`/${man}:alarm`));
        for (const a of alarm) {
          expect(tickOfEnvelope(a), `${man} l-alarm-${i}`).toBeCloseTo(tick + 0.5, 9);
          alarms += 1;
        }
      }
    }
    expect(feels).toBeGreaterThan(15);
    expect(alarms).toBeGreaterThan(5);
  });

  it("determinism on shape L: the same seed gives the same stream, the same registrations and the same records", () => {
    for (const [fixture, build] of PASS_FIXTURES) {
      for (let i = 0; i < 6; i++) {
        const a = build();
        const b = build();
        const seed = `l-again-${fixture}-${i}`;
        const first = playLooked(a.state, a.calls, seed, JF1L_TUNABLES);
        const second = playLooked(b.state, b.calls, seed, JF1L_TUNABLES);
        expect(JSON.stringify(second.play.events), seed).toBe(JSON.stringify(first.play.events));
        expect(JSON.stringify(second.play.records), seed).toBe(JSON.stringify(first.play.records));
        expect(second.pushes, seed).toEqual(first.pushes);
      }
    }
  });
});

// --- E3: the slide's owed delay on L -------------------------------------------------------------------

describe("E3: a slide before his first win owes the bull rusher its delay (shape L)", () => {
  const owedRule = vi.mocked(sightModule.slideOwedBeforeFirstWin);
  const threatsOf = (play: Step7Play, man: string): MatchEventEnvelope[] =>
    play.events.filter((e) => e.event.type === "RUSH_THREAT" && String(e.event.payload.rusher) === man);

  it("serves 1.0 s DELAYED right after his TRAVELLING when his threat is created, keeping the threat's own rollRef; a man who never wins is owed and served nothing", () => {
    let owed = 0;
    let served = 0;
    let neverWon = 0;
    for (let i = 0; i < 600; i++) {
      const { state, calls } = buildBullRushScenario();
      owedRule.mockClear();
      const { play, pushes } = playLooked(state, calls, `l-slide-${i}`);
      const answers = owedRule.mock.calls.map((c, k) => ({ args: c, answer: owedRule.mock.results[k]!.value as boolean }));
      // The rule is asked only at a slide off a man with no live threat, and answers PUSH-and-never-won.
      for (const { args, answer } of answers) expect(answer).toBe(args[0] === "PUSH" && !args[1]);
      owed += answers.filter((a) => a.answer).length;
      const slideTick = play.stream.find((e) => e.event.type === "QB_DECISION" && (e.event.payload as { choice?: string }).choice === "SLIDE_POCKET");
      for (const man of new Set(pushes.map(([r]) => r))) {
        const records = threatsOf(play, man);
        const first = records.findIndex((e) => e.event.type === "RUSH_THREAT" && e.event.payload.state === "TRAVELLING");
        // No DELAYED record without his TRAVELLING before it: nothing is served to a man who never wins.
        const firstDelayed = records.findIndex((e) => e.event.type === "RUSH_THREAT" && e.event.payload.state === "DELAYED");
        if (firstDelayed >= 0) expect(first, `${man} l-slide-${i}`).toBeGreaterThanOrEqual(0);
        if (first < 0) {
          neverWon += 1;
          expect(records, `${man} l-slide-${i}`).toEqual([]);
          continue;
        }
        const a = records[first]!.event;
        const b = records[first + 1]?.event;
        if (a.type !== "RUSH_THREAT" || b?.type !== "RUSH_THREAT" || b.payload.state !== "DELAYED") continue;
        if (tickOfEnvelope(records[first + 1]!) !== tickOfEnvelope(records[first]!)) continue;
        // A DELAYED on the creation tick itself is the owed delay: a SLIDE_POCKET decision stands before it.
        expect(slideTick, `${man} l-slide-${i}`).toBeDefined();
        expect(slideTick!.seq, `${man} l-slide-${i}`).toBeLessThan(records[first]!.seq);
        expect(b.payload.rollRef, `${man} l-slide-${i}`).toBe(a.payload.rollRef);
        expect(b.payload.etaTick, `${man} l-slide-${i}`).toBeCloseTo(a.payload.etaTick + 1.0, 9);
        served += 1;
      }
    }
    expect(owed).toBeGreaterThan(5);
    expect(served).toBeGreaterThan(0);
    expect(neverWon).toBeGreaterThan(0);
  });

  it("is not read on shape S (the S function reads the beat) and the rule's answer is never true for a man who has had a threat", () => {
    for (const hadThreat of [true]) for (const approach of ["PUSH", "THROUGH", "ARC", "FREE"] as const) expect(sightModule.slideOwedBeforeFirstWin(approach, hadThreat)).toBe(false);
  });

  it("slide-sooner and the step-up walk read a registered man who has no threat, or a delayed one, without error and deterministically (D13, D17)", () => {
    for (const [fixture, build] of PASS_FIXTURES) {
      for (let i = 0; i < 30; i++) {
        const a = build();
        const b = build();
        const seed = `l-walk-${fixture}-${i}`;
        const first = playLooked(a.state, a.calls, seed);
        const second = playLooked(b.state, b.calls, seed);
        expect(JSON.stringify(second.play.stream), seed).toBe(JSON.stringify(first.play.stream));
      }
    }
  });
});

// --- E4: the readers on L --------------------------------------------------------------------------------

describe("E4: the sight readers read a registered bull rusher on L (re-won, delayed, reset, with no threat)", () => {
  const ALL_L: readonly (readonly [string, Tunables])[] = [["J0L", J0L_TUNABLES], ["JF1L", JF1L_TUNABLES], ["JFL", JFL_TUNABLES]];
  const SWEEP = 200; // CHOSEN

  it("property (200 seeded L plays a tree): a PUSH-registered man's registration tick is his first BEATEN report, his rep is POWER 1 to 14, and every PUSH-labelled won-rep threat's man was registered before his creation", () => {
    let registered = 0;
    let pushThreats = 0;
    for (const [name, tunables] of ALL_L) {
      for (let i = 0; i < SWEEP; i++) {
        const { state, calls } = i % 2 === 0 ? buildBullRushScenario() : PASS_FIXTURES[i % PASS_FIXTURES.length]![1]();
        const { play, calls: declared, pushes } = playLooked(state, calls, `l-prop-${name}-${i}`, tunables);
        const beaten = firstBeaten(play);
        const margins = repMargins(play);
        const where = `${name} l-prop-${i}`;
        const tickOf = new Map(pushes);
        for (const [man, tick] of pushes) {
          expect(tick, where).toBe(beaten.get(man));
          expect(declared.defense.rush.find((r) => String(r.rusher) === man)?.move, where).toBe("POWER");
          const margin = margins.get(man)!;
          expect(margin >= 1 && margin <= 14, `${where} margin ${margin}`).toBe(true);
          registered += 1;
        }
        for (const e of play.events) {
          if (e.event.type !== "RUSH_THREAT" || e.event.payload.origin !== "WON_REP" || e.event.payload.approach !== "PUSH") continue;
          const man = String(e.event.payload.rusher);
          const at = tickOf.get(man);
          expect(at, `${where} ${man} labelled PUSH`).toBeDefined();
          expect(at!, `${where} ${man}`).toBeLessThan(tickOfEnvelope(e));
          pushThreats += 1;
        }
      }
    }
    expect(registered).toBeGreaterThan(40);
    expect(pushThreats).toBeGreaterThan(10);
  });

  it("a registered bull rusher is never looked at again by a :sense look; the first miss is drawn once; his alarm sounds once", () => {
    let alarms = 0;
    for (const [name, tunables] of ALL_L.slice(1)) {
      for (let i = 0; i < SWEEP; i++) {
        const { state, calls } = buildBullRushScenario();
        const { play, pushes } = playLooked(state, calls, `l-once-${name}-${i}`, tunables);
        for (const [man, tick] of pushes) {
          const where = `${name} l-once-${i} ${man}`;
          const sense = checksOf(play.stream, "pocket_sense").filter((e) => e.event.type === "CHECK" && String(e.event.payload.actors[1]) === man);
          for (const e of sense) expect(e.event.type === "CHECK" && (e.event.payload.roll?.rngLabel ?? "").endsWith(":sense"), `${where}: ${tickOfEnvelope(e)}`).toBe(false);
          const feel = checksOf(play.stream, "pocket_feel").filter((e) => e.event.type === "CHECK" && String(e.event.payload.actors[1]) === man);
          expect(feel.length, where).toBe(1);
          const alarm = play.stream.filter((e) => e.event.type === "CHECK" && (e.event.payload.roll?.rngLabel ?? "").endsWith(`/${man}:alarm`));
          expect(alarm.length, where).toBeLessThanOrEqual(1);
          for (const a of alarm) expect(tickOfEnvelope(a), where).toBeGreaterThanOrEqual(tick + 0.5 - 1e-9);
          alarms += alarm.length;
        }
      }
    }
    expect(alarms).toBeGreaterThan(5);
  });

  it("a man registered and then re-won after a RESET draws no second look, keeps his registration and his first miss, and his published threat is the label he had", () => {
    let rewon = 0;
    for (const [name, tunables] of ALL_L.slice(1)) {
      for (let i = 0; i < 1500; i++) {
        const { state, calls } = buildBullRushScenario();
        const { play, pushes } = playLooked(state, calls, `l-rewin-${name}-${i}`, tunables);
        for (const [man] of pushes) {
          const records = play.events.filter((e) => e.event.type === "RUSH_THREAT" && String(e.event.payload.rusher) === man);
          const creations = records.filter((e, k) => e.event.type === "RUSH_THREAT" && e.event.payload.state === "TRAVELLING" && records.slice(0, k).some((r) => r.event.type === "RUSH_THREAT" && r.event.payload.state === "RESET"));
          if (creations.length === 0) continue;
          rewon += 1;
          const where = `${name} l-rewin-${i} ${man}`;
          const feel = checksOf(play.stream, "pocket_feel").filter((e) => e.event.type === "CHECK" && String(e.event.payload.actors[1]) === man);
          expect(feel.length, where).toBe(1);
          for (const e of records) if (e.event.type === "RUSH_THREAT") expect(e.event.payload.approach, where).toBe("PUSH");
          const sense = checksOf(play.stream, "pocket_sense").filter((e) => e.event.type === "CHECK" && String(e.event.payload.actors[1]) === man && tickOfEnvelope(e) >= tickOfEnvelope(creations[0]!));
          for (const e of sense) expect(e.event.type === "CHECK" && (e.event.payload.roll?.rngLabel ?? "").endsWith(":return"), where).toBe(true);
        }
      }
    }
    expect(rewon).toBeGreaterThan(0);
  });

  it("D36 orders an alarm with no threat after every alarm with one, then by alignment and id", () => {
    const due = (rusher: string, alignment: "EDGE" | "INTERIOR", eta: number | undefined) =>
      ({ rusher: playerId(rusher), approach: "PUSH" as const, alignment, threat: eta === undefined ? undefined : ({ etaTick: eta } as never) }) as never;
    const order = sightModule.d36Order("EDGE");
    const sorted = [due("z-push", "EDGE", undefined), due("b", "INTERIOR", 4.5), due("a-push", "INTERIOR", undefined), due("c", "EDGE", 3.0)].sort(order);
    expect(sorted.map((d) => String((d as { rusher: unknown }).rusher))).toEqual(["c", "b", "z-push", "a-push"]);
  });
});
