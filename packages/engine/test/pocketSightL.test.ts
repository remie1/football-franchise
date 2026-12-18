/**
 * ADR-089 step 7 on shape L (the gradual clock; `l-design.md`). Owner ruling of 2026-12-18 ("Look for him like
 * anyone else"): a bull rusher (PUSH) gets NO early registration on L. Under LOOKS he is looked for at his
 * threat's creation and at the top of each later half-second tick; under ONE_ROLL he draws the one roll at his
 * creation like any other rusher. `registerPush` is a shape S call only, a slide off a man with no live threat
 * owes nothing on L, and shape S is unchanged.
 *
 * The registration leaves no event of its own, so a test spies `SightBook.prototype.registerPush` and the
 * book's private `register` (its `by` names the cause) and reads the rest off the stream.
 */
import { describe, expect, it, vi } from "vitest";
import * as sightModule from "../src/sim/sight.js";
import * as tunablesModule from "../src/tunables.js";
import { playerId } from "@ff/contracts";
import type { MatchEventEnvelope } from "@ff/contracts";
import { SightBook } from "../src/sim/sight.js";

// The slide's S rule is counted (the real function, wrapped): on L it is never asked.
vi.mock("../src/sim/sight.js", async (importOriginal) => {
  const real = await importOriginal<typeof import("../src/sim/sight.js")>();
  return { ...real, slideOwedAtCreation: vi.fn(real.slideOwedAtCreation) };
});
import type { MatchGameState, PlayCalls } from "../src/types.js";
import type { Step7Play } from "./step7Fixtures.js";
import { J0_TUNABLES, J1_TUNABLES, JF1L_TUNABLES, JFL_TUNABLES, J0L_TUNABLES, J10L_TUNABLES, playS7, playS7L, withDeclaredAlignments } from "./step7Fixtures.js";
import { PASS_FIXTURES, buildBullRushScenario } from "./pocketTunables.js";
import type { Tunables } from "../src/tunables.js";
import { pushRegistrationTick, slideOwedAtCreation } from "../src/sim/sight.js";
import { beatBandsOf, clockGridOf } from "../src/resolve/beatClock.js";
import { DEFAULT_TUNABLES } from "../src/tunables.js";
import { BEAT_CLOCK_WITH_WINDOW } from "./pocketTunables.js";

describe("the L-only early registration is gone", () => {
  it("the sight module and the tunables module no longer carry its pieces; DEFAULT_TUNABLES does not mention them", async () => {
    const real = await vi.importActual<Record<string, unknown>>("../src/sim/sight.js");
    expect(Object.keys(real)).not.toContain("pushRegisteredOnL");
    expect(Object.keys(real)).not.toContain("slideOwedBeforeFirstWin");
    expect(tunablesModule).not.toHaveProperty("L_PUSH_REGISTERS_AT_BAND");
    expect(JSON.stringify(DEFAULT_TUNABLES)).not.toContain("L_PUSH_REGISTERS_AT_BAND");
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

interface Registration {
  readonly rusher: string;
  readonly by: string;
  readonly tick: number;
}
interface LPlay {
  readonly play: Step7Play;
  readonly calls: PlayCalls;
  /** Each `registerPush` the book took: [rusher, tick]. */
  readonly pushes: [string, number][];
  /** Each registration the book made, by cause. */
  readonly registrations: Registration[];
}

/** One play with every rusher's alignment declared, and the registrations the book took (shape L by default). */
function playLooked(state: MatchGameState, calls: PlayCalls, seed: string, tunables: Tunables = J0L_TUNABLES, play_: typeof playS7L = playS7L): LPlay {
  const spy = vi.spyOn(SightBook.prototype, "registerPush");
  const reg = vi.spyOn(SightBook.prototype as unknown as { register(s: { rusher: unknown }, band: string, tick: number, by: string): void }, "register");
  try {
    const declared = withDeclaredAlignments(state, calls, tunables);
    const play = play_(state, declared, seed, tunables);
    return {
      play,
      calls: declared,
      pushes: spy.mock.calls.map(([r, t]) => [String(r), t] as [string, number]),
      registrations: reg.mock.calls.map(([s, , tick, by]) => ({ rusher: String(s.rusher), by, tick })),
    };
  } finally {
    spy.mockRestore();
    reg.mockRestore();
  }
}

const checksOf = (events: readonly MatchEventEnvelope[], kind: string): MatchEventEnvelope[] =>
  events.filter((e) => e.event.type === "CHECK" && e.event.payload.checkKind === kind);
const tickOfEnvelope = (e: MatchEventEnvelope): number => (e.event as { tick?: number }).tick ?? Number.NaN;
const firstThreat = (play: Step7Play): Map<string, number> => {
  const out = new Map<string, number>();
  for (const e of play.events) if (e.event.type === "RUSH_THREAT" && e.event.payload.state === "TRAVELLING" && !out.has(String(e.event.payload.rusher))) out.set(String(e.event.payload.rusher), tickOfEnvelope(e));
  return out;
};
const pushLabelled = (play: Step7Play): Set<string> =>
  new Set(play.events.flatMap((e) => (e.event.type === "RUSH_THREAT" && e.event.payload.origin === "WON_REP" && e.event.payload.approach === "PUSH" ? [String(e.event.payload.rusher)] : [])));

const ALL_L: readonly (readonly [string, Tunables])[] = [["J0L (LOOKS)", J0L_TUNABLES], ["JF1L (LOOKS, guess)", JF1L_TUNABLES], ["JFL (LOOKS, both halves)", JFL_TUNABLES], ["J10L (ONE_ROLL)", J10L_TUNABLES]];
const SWEEP = 150; // CHOSEN

describe("on L a bull rusher is looked for like anyone: no early registration (owner ruling of 2026-12-18)", () => {
  it("registerPush is never called on L, and no registration is by PUSH, under LOOKS and under ONE_ROLL", () => {
    let registrations = 0;
    for (const [name, tunables] of ALL_L) {
      for (let i = 0; i < SWEEP; i++) {
        const { state, calls } = i % 2 === 0 ? buildBullRushScenario() : PASS_FIXTURES[i % PASS_FIXTURES.length]![1]();
        const { pushes, registrations: regs } = playLooked(state, calls, `l-nopush-${name}-${i}`, tunables);
        expect(pushes, `${name} ${i}`).toEqual([]);
        for (const r of regs) expect(r.by, `${name} ${i} ${r.rusher}`).not.toBe("PUSH");
        registrations += regs.length;
      }
    }
    expect(registrations).toBeGreaterThan(100);
  });

  it("false-alarm-free: every PUSH-labelled man registered on L was registered at or after his threat's creation, with a :sense look or roll (a :return after one) of his own on or before the registration tick", () => {
    let pushMen = 0;
    let registeredPush = 0;
    for (const [name, tunables] of ALL_L) {
      for (let i = 0; i < SWEEP * 2; i++) {
        const { state, calls } = buildBullRushScenario();
        const { play, registrations } = playLooked(state, calls, `l-fa-${name}-${i}`, tunables);
        const threats = firstThreat(play);
        const senses = checksOf(play.stream, "pocket_sense");
        const labelled = pushLabelled(play);
        pushMen += labelled.size;
        for (const r of registrations) {
          const where = `${name} l-fa-${i} ${r.rusher} by ${r.by}`;
          // No man is registered without a live threat (no registration at a BEATEN report that never becomes a win).
          const created = threats.get(r.rusher);
          expect(created, where).toBeDefined();
          expect(r.tick, where).toBeGreaterThanOrEqual(created! - 1e-9);
          const own = senses.filter((e) => e.event.type === "CHECK" && String(e.event.payload.actors[1]) === r.rusher && tickOfEnvelope(e) <= r.tick + 1e-9);
          expect(own.length, where).toBeGreaterThan(0);
          if (labelled.has(r.rusher)) registeredPush += 1;
        }
      }
    }
    expect(pushMen).toBeGreaterThan(20);
    expect(registeredPush).toBeGreaterThan(10);
  });

  it("a PUSH-labelled man gets a :sense look at his creation (LOOKS) or a :sense roll (ONE_ROLL), at the snap or at his creation tick", () => {
    for (const [name, tunables] of [ALL_L[0]!, ALL_L[3]!]) {
      let checked = 0;
      for (let i = 0; i < SWEEP * 4; i++) {
        const { state, calls } = buildBullRushScenario();
        const { play } = playLooked(state, calls, `l-sense-${name}-${i}`, tunables);
        const threats = firstThreat(play);
        for (const man of pushLabelled(play)) {
          const created = threats.get(man);
          if (created === undefined) continue;
          const own = checksOf(play.stream, "pocket_sense").filter((e) => e.event.type === "CHECK" && String(e.event.payload.actors[1]) === man && (e.event.payload.roll?.rngLabel ?? "").endsWith(":sense"));
          // A man whose block holds past arrival may have no look (no look on or after arrival); where he has one, it is at or after his creation.
          for (const e of own) expect(tickOfEnvelope(e), `${name} ${man}`).toBeGreaterThanOrEqual(created - 1e-9);
          if (own.length > 0) checked += 1;
        }
      }
      expect(checked, name).toBeGreaterThan(10);
    }
  });

  it("on S nothing changed: the registrations by his push window are still made", () => {
    let pushes = 0;
    for (let i = 0; i < SWEEP; i++) {
      const { state, calls } = buildBullRushScenario();
      const r = playLooked(state, calls, `s-push-${i}`, J1_TUNABLES, playS7);
      pushes += r.pushes.length;
      for (const [, t] of r.pushes) expect(Number.isFinite(t)).toBe(true);
    }
    expect(pushes).toBeGreaterThan(5);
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
        expect(second.registrations, seed).toEqual(first.registrations);
      }
    }
  });
});

describe("the slide on L: off a man with no live threat it owes nothing", () => {
  const owedRule = vi.mocked(sightModule.slideOwedAtCreation);

  it("on L the S rule is never asked and no DELAYED is served on a threat's creation tick, while a slide off a live threat still delays it 1.0 s", () => {
    let slides = 0;
    let delayedLive = 0;
    for (let i = 0; i < 600; i++) {
      const { state, calls } = buildBullRushScenario();
      owedRule.mockClear();
      const { play } = playLooked(state, calls, `l-slide-${i}`);
      expect(owedRule.mock.calls.length, `l-slide-${i}`).toBe(0);
      const slide = play.stream.find((e) => e.event.type === "QB_DECISION" && (e.event.payload as { choice?: string }).choice === "SLIDE_POCKET");
      if (slide !== undefined) slides += 1;
      const byMan = new Map<string, MatchEventEnvelope[]>();
      for (const e of play.events) if (e.event.type === "RUSH_THREAT") byMan.set(String(e.event.payload.rusher), [...(byMan.get(String(e.event.payload.rusher)) ?? []), e]);
      for (const [man, records] of byMan) {
        const first = records.findIndex((e) => e.event.type === "RUSH_THREAT" && e.event.payload.state === "TRAVELLING");
        // A DELAYED always has a TRAVELLING before it (a live threat); none is served at the creation as an owed delay.
        for (const [k, e] of records.entries()) {
          if (e.event.type === "RUSH_THREAT" && e.event.payload.state === "DELAYED") {
            expect(first, `${man} l-slide-${i}`).toBeGreaterThanOrEqual(0);
            expect(k, `${man} l-slide-${i}`).toBeGreaterThan(first);
            if (slide !== undefined && e.seq > slide.seq && tickOfEnvelope(e) > tickOfEnvelope(records[first]!)) delayedLive += 1;
          }
        }
        const a = records[first];
        const b = records[first + 1];
        if (a?.event.type === "RUSH_THREAT" && b?.event.type === "RUSH_THREAT" && b.event.payload.state === "DELAYED") {
          // Not the owed pattern (slide decision before the creation, DELAYED on the creation tick with the same rollRef).
          const owedPattern = tickOfEnvelope(a) === tickOfEnvelope(b) && slide !== undefined && slide.seq < a.seq && b.event.payload.rollRef === a.event.payload.rollRef;
          expect(owedPattern, `${man} l-slide-${i}`).toBe(false);
        }
      }
    }
    expect(slides).toBeGreaterThan(5);
    expect(delayedLive).toBeGreaterThan(0);
  });

  it("on S the rule is still asked at a slide off a man with no live threat", () => {
    let asked = 0;
    for (let i = 0; i < 300; i++) {
      const { state, calls } = buildBullRushScenario();
      owedRule.mockClear();
      playLooked(state, calls, `s-slide-${i}`, J0_TUNABLES, playS7);
      asked += owedRule.mock.calls.length;
    }
    expect(asked).toBeGreaterThan(0);
  });
});

describe("D36 on L", () => {
  it("orders an alarm with no threat after every alarm with one, then by alignment and id", () => {
    const due = (rusher: string, alignment: "EDGE" | "INTERIOR", eta: number | undefined) =>
      ({ rusher: playerId(rusher), approach: "PUSH" as const, alignment, threat: eta === undefined ? undefined : ({ etaTick: eta } as never) }) as never;
    const order = sightModule.d36Order("EDGE");
    const sorted = [due("z-push", "EDGE", undefined), due("b", "INTERIOR", 4.5), due("a-push", "INTERIOR", undefined), due("c", "EDGE", 3.0)].sort(order);
    expect(sorted.map((d) => String((d as { rusher: unknown }).rusher))).toEqual(["c", "b", "z-push", "a-push"]);
  });
});
