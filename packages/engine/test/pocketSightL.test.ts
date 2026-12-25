/**
 * ADR-089 step 7 on the block clock (`l-design.md`). Owner ruling of 2026-12-18 ("Look for him like anyone
 * else"): a bull rusher (PUSH) gets NO early registration. Under LOOKS he is looked for at his threat's creation
 * and at the top of each later half-second tick; under ONE_ROLL he draws the one roll at his creation like any
 * other rusher. A slide off a man with no live threat owes nothing.
 *
 * The registration leaves no event of its own, so a test spies the book's private `register` (its `by` names
 * the cause) and reads the rest off the stream.
 */
import { describe, expect, it, vi } from "vitest";
import * as tunablesModule from "../src/tunables.js";
import type { MatchEventEnvelope } from "@ff/contracts";
import { SightBook } from "../src/sim/sight.js";

import type { MatchGameState, PlayCalls } from "../src/types.js";
import type { Step7Play } from "./step7Fixtures.js";
import { J0L_TUNABLES, JF1L_TUNABLES, JFL_TUNABLES, J10L_TUNABLES, playS7L, withDeclaredAlignments } from "./step7Fixtures.js";
import { PASS_FIXTURES, buildBullRushScenario } from "./pocketTunables.js";
import type { Tunables } from "../src/tunables.js";
import { DEFAULT_TUNABLES } from "../src/tunables.js";

describe("the L-only early registration is gone", () => {
  it("the sight module and the tunables module no longer carry its pieces; DEFAULT_TUNABLES does not mention them", async () => {
    const real = await vi.importActual<Record<string, unknown>>("../src/sim/sight.js");
    expect(Object.keys(real)).not.toContain("pushRegisteredOnL");
    expect(Object.keys(real)).not.toContain("slideOwedBeforeFirstWin");
    expect(tunablesModule).not.toHaveProperty("L_PUSH_REGISTERS_AT_BAND");
    expect(JSON.stringify(DEFAULT_TUNABLES)).not.toContain("L_PUSH_REGISTERS_AT_BAND");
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
  /** Each registration the book made, by cause. */
  readonly registrations: Registration[];
}

/** One play with every rusher's alignment declared, and the registrations the book took. */
function playLooked(state: MatchGameState, calls: PlayCalls, seed: string, tunables: Tunables = J0L_TUNABLES): LPlay {
  const reg = vi.spyOn(SightBook.prototype as unknown as { register(s: { rusher: unknown }, band: string, tick: number, by: string): void }, "register");
  try {
    const declared = withDeclaredAlignments(state, calls, tunables);
    const play = playS7L(state, declared, seed, tunables);
    return {
      play,
      calls: declared,
      registrations: reg.mock.calls.map(([s, , tick, by]) => ({ rusher: String(s.rusher), by, tick })),
    };
  } finally {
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

describe("a bull rusher is looked for like anyone: no early registration (owner ruling of 2026-12-18)", () => {
  it("no registration is by PUSH, under LOOKS and under ONE_ROLL", () => {
    let registrations = 0;
    for (const [name, tunables] of ALL_L) {
      for (let i = 0; i < SWEEP; i++) {
        const { state, calls } = i % 2 === 0 ? buildBullRushScenario() : PASS_FIXTURES[i % PASS_FIXTURES.length]![1]();
        const { registrations: regs } = playLooked(state, calls, `l-nopush-${name}-${i}`, tunables);
        for (const r of regs) expect(r.by, `${name} ${i} ${r.rusher}`).not.toBe("PUSH");
        registrations += regs.length;
      }
    }
    expect(registrations).toBeGreaterThan(100);
  });

  it("false-alarm-free: every PUSH-labelled man registered was registered at or after his threat's creation, with a :sense look or roll (a :return after one) of his own on or before the registration tick", () => {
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

  it("determinism: the same seed gives the same stream, the same registrations and the same records", () => {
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

describe("the slide off a man with no live threat owes nothing", () => {
  it("no DELAYED is served on a threat's creation tick, while a slide off a live threat still delays it 1.0 s", () => {
    let slides = 0;
    let delayedLive = 0;
    for (let i = 0; i < 600; i++) {
      const { state, calls } = buildBullRushScenario();
      const { play } = playLooked(state, calls, `l-slide-${i}`);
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
});
