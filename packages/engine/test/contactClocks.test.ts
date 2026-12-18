/**
 * ADR-089 step 7, THE CONTACT CLOCKS AGAINST THE HALF-SECOND GRID (the Orchestrator's ruling D on the race's
 * bound, CHOSEN, open to the owner at FL3; `resolve/motion.ts` `throwingHit`'s `afterTick`).
 *
 * Why the race's bound rides on the sizing leaf alone: on every clock the contact book keeps (D21's
 * `ContactClock`), a man's contact time sits at his etaTick or in (etaTick - 0.5, etaTick], and every
 * filed delay but the walk moves his etaTick and his contact by the same whole ticks. So at every
 * half-second tick before his etaTick his contact is after the tick, and the bound (a man not ARRIVED whose
 * contact is at or before the decision tick, in seconds) can skip no one off the walk. Each clock is built
 * alone, then after a 0.5 s and a 1.0 s DELAYED, after the dodge's rounded delay and after a slide-sooner;
 * contact minus etaTick stays above -0.5 and at most 1e-9, and equals -0.5 only at T = 0.
 *
 * The two exceptions, named here:
 *  1. the shotgun's 0.7 s walk (the step-up sized by the drop, sized trees only, AM-20 `stepUp`, CHOSEN):
 *     it moves his etaTick off the half-second grid, so a tick before his etaTick can come after his
 *     contact; the bound is for him;
 *  2. a beat drawn at the snap with u = 1 (T = 0, `resolve/beatClock.ts` `breakingTimeSeconds` and
 *     `drawBeat`'s `u = 1 - next()`), about once in 2^32 draws (INFERRED): his contact is exactly the tick
 *     before his etaTick. The bound skips him under the leaf; elsewhere step 4's race writes him THROWING at
 *     his own tick, as it has since step 4.
 *
 * Every filed delay off the walk is whole ticks (the last block): the travel's quantum and its floor and
 * ceiling, `recoverySecondsByBand`, the contact block's shed delays, `edgeThreatDelaySeconds`, the slide's
 * delays, the dodge's rounding and the late block's `engageSeconds` (all CHOSEN, as filed in the trees the
 * step-7 tests play).
 */
import { describe, expect, it } from "vitest";
import { playerId } from "@ff/contracts";
import { beatTickOf } from "../src/resolve/beatClock.js";
import { crossingSeconds } from "../src/resolve/motion.js";
import type { ArrivalClock } from "../src/resolve/rushThreat.js";
import { ContactBook } from "../src/sim/contactBook.js";
import { dodgeDelaySeconds, slideDelaySeconds, stepUpDelaySeconds } from "../src/sim/sight.js";
import { DEFAULT_TUNABLES } from "../src/tunables.js";
import { SIDESTEP_FILED, SLIDE_FILED, STEP_UP_SIZING_FILED, S7W_TUNABLES, S7_TUNABLES } from "./step7Fixtures.js";

const STEP = DEFAULT_TUNABLES.clock.tickStepSeconds;
const MAN = playerId("de1");

function threat(wonAtTick: number, etaTick: number): ArrivalClock {
  return { rusher: MAN, alignment: "EDGE", wonAtTick, etaTick, rollRef: "x" };
}

/** One clock as the book starts it, with its threat. */
interface Built {
  readonly name: string;
  readonly book: ContactBook;
  readonly threat: ArrivalClock;
  /** A beat drawn at the snap with u = 1 (T = 0), the one case at exactly -0.5. */
  readonly atSnapEdge: boolean;
}

/** A free runner on the free-run clock: his etaTick in tenths. */
function freeRun(etaTick: number): Built {
  const book = new ContactBook("CONTINUOUS");
  const t = threat(0, etaTick);
  book.startFreeRunner(t);
  return { name: `FREE_RUN at ${String(etaTick)}`, book, threat: t, atSnapEdge: false };
}
/** The half-second reading and kind T: his published etaTick. */
function grid(etaTick: number): Built {
  const book = new ContactBook("CONTINUOUS");
  const t = threat(etaTick - 1.0, etaTick);
  book.startGrid(t);
  return { name: `GRID at ${String(etaTick)}`, book, threat: t, atSnapEdge: false };
}
/** A won rep under shape S: his beat tick is the first tick at or after T, his arrival that tick plus his travel. */
function breaking(T: number, travel = 1.0): Built {
  const b = beatTickOf(DEFAULT_TUNABLES, T);
  if (b === undefined) throw new Error(`T ${String(T)} is past the clock`);
  const book = new ContactBook("CONTINUOUS");
  const t = threat(b, Number((b + travel).toFixed(1)));
  book.startWonRepS(t, T);
  return { name: `BREAKING at T ${String(T)}`, book, threat: t, atSnapEdge: T === 0 };
}
/** A won rep under shape L: the crossing between the tick before the win and the win's, plus his travel. */
function crossing(tick: number, margin: number, previousMargin: number | undefined, travel = 1.0): Built {
  const book = new ContactBook("CONTINUOUS");
  const t = threat(tick, Number((tick + travel).toFixed(1)));
  book.startWonRepL(t, { tickStepSeconds: STEP, threshold: 15, margin, previousMargin });
  return { name: `CROSSING at ${String(tick)} (m ${String(margin)}, before ${String(previousMargin)})`, book, threat: t, atSnapEdge: false };
}

const BREAKING_TS: readonly number[] = [
  1.0 + 1e-6, // just after the tick before his beat tick (1.5)
  1.5, // at his beat tick
  1.5 + 4e-10, // inside the 1e-9 edge: still his beat tick 1.5
  0.25,
  2.2,
  3.999,
  0, // a beat drawn at the snap with u = 1
];
const CLOCKS: readonly (() => Built)[] = [
  () => freeRun(1.7),
  () => freeRun(2.3),
  () => grid(2.5),
  ...BREAKING_TS.map((T) => () => breaking(T)),
  () => crossing(2.0, 25, 5), // a crossing inside its tick (1.75)
  () => crossing(2.0, 1000, 14.999), // the one nearest the tick before
  () => crossing(2.0, 10, 12), // the fallback: the margin did not rise, so the win's tick
  () => crossing(0.5, 30, undefined), // the clock's first tick, m(0) = 0
];

/** The moves the filed rules make, each through the book as the pass play makes it. */
type Move = (b: Built, tick: number) => ArrivalClock;
const delayBy =
  (seconds: number): Move =>
  (b) => {
    const after = { ...b.threat, etaTick: Number((b.threat.etaTick + seconds).toFixed(1)) };
    b.book.delayed(b.threat, after);
    return after;
  };
/** A slide-sooner on `tick`: one tick sooner, never before the next tick (sight.ts `slideSooner`'s rule). */
const slideSooner: Move = (b, tick) => {
  const etaTick = Math.max(Number((tick + STEP).toFixed(1)), Number((b.threat.etaTick - STEP).toFixed(1)));
  const after = { ...b.threat, etaTick };
  b.book.sooner(b.threat, after);
  return after;
};
const MOVES: readonly (readonly [string, Move | undefined])[] = [
  ["alone", undefined],
  ["after a 0.5 s DELAYED", delayBy(0.5)],
  ["after a 1.0 s DELAYED", delayBy(1.0)],
  ["after the dodge's rounded delay at speed 60 (1.0 s)", delayBy(dodgeDelaySeconds(SIDESTEP_FILED, 60, STEP))],
  ["after the dodge's rounded delay at speed 90 (1.5 s)", delayBy(dodgeDelaySeconds(SIDESTEP_FILED, 90, STEP))],
  ["after a slide-sooner", slideSooner],
];

/** Contact minus etaTick, his place against the grid. */
function lead(b: Built, now: ArrivalClock): number {
  return b.book.contactSeconds(MAN) - now.etaTick;
}
/** The half-second ticks strictly before his etaTick, from the clock's first. */
function ticksBefore(etaTick: number): number[] {
  const out: number[] = [];
  for (let t: number = DEFAULT_TUNABLES.clock.firstTick; t < etaTick - 1e-9; t = Number((t + STEP).toFixed(1))) out.push(t);
  return out;
}

describe("ADR-089 step 7: every contact clock sits at his etaTick or in (etaTick - 0.5, etaTick], whatever filed delay he serves (ruling D)", () => {
  for (const make of CLOCKS) {
    const probe = make();
    it(`${probe.name}: alone, after a 0.5 s and a 1.0 s DELAYED, after the dodge's rounded delay and after a slide-sooner, contact minus etaTick is above -0.5 and at most 1e-9, so he is after every tick before his etaTick${probe.atSnapEdge ? " (at T = 0, exactly -0.5: the named exception)" : ""}`, () => {
      for (const [moveName, move] of MOVES) {
        const b = make();
        // A slide-sooner on the tick before his etaTick less one (so the floor at the next tick can bind too).
        const now = move === undefined ? b.threat : move(b, Math.max(DEFAULT_TUNABLES.clock.firstTick, Number((b.threat.etaTick - 1.0).toFixed(1))));
        const d = lead(b, now);
        const where = `${b.name}, ${moveName}`;
        expect(d, where).toBeLessThanOrEqual(1e-9);
        if (b.atSnapEdge) {
          expect(d, where).toBeCloseTo(-0.5, 12);
          continue;
        }
        expect(d, where).toBeGreaterThan(-0.5);
        for (const t of ticksBefore(now.etaTick)) expect(b.book.contactSeconds(MAN), `${where}, tick ${String(t)}`).toBeGreaterThan(t);
      }
    });
  }

  it("over a sweep of breaking times on the clock (every millisecond from 0.001 s to 5.5 s) a won rep under shape S is never at -0.5 or below; only T = 0 is", () => {
    let n = 0;
    for (let ms = 1; ms <= 5500; ms++) {
      const b = breaking(ms / 1000);
      const d = lead(b, b.threat);
      expect(d, b.name).toBeGreaterThan(-0.5);
      expect(d, b.name).toBeLessThanOrEqual(1e-9);
      n += 1;
    }
    expect(n).toBe(5500);
    expect(lead(breaking(0), breaking(0).threat)).toBeCloseTo(-0.5, 12);
  });

  it("the crossing is clamped into (tick - 0.5, tick], so shape L's clock is never at -0.5 or below", () => {
    for (const previous of [0, 5, 10, 14, 14.9, 14.999]) {
      for (const margin of [15, 16, 20, 40, 1000]) {
        const c = crossingSeconds({ tick: 2.0, tickStepSeconds: STEP, threshold: 15, margin, previousMargin: previous });
        expect(c, `${String(previous)} to ${String(margin)}`).toBeGreaterThan(1.5);
        expect(c, `${String(previous)} to ${String(margin)}`).toBeLessThanOrEqual(2.0);
      }
    }
  });

  it("the named exception: the shotgun's 0.7 s walk moves his etaTick off the grid, so a tick before his etaTick can come at or after his contact (the bound is for him)", () => {
    const walk = stepUpDelaySeconds(STEP_UP_SIZING_FILED, 5.0);
    expect(walk).toBe(0.7);
    // Beaten at T 2.1 (beat tick 2.5) with travel 1.0: etaTick 3.5, contact 3.1; the walk at 3.0 moves him to 4.2 and 3.8.
    const b = breaking(2.1);
    const now = delayBy(walk)(b, 3.0);
    expect(now.etaTick).toBe(4.2);
    expect(b.book.contactSeconds(MAN)).toBeCloseTo(3.8, 12);
    expect(ticksBefore(now.etaTick).filter((t) => b.book.contactSeconds(MAN) <= t)).toEqual([4.0]);
    // Under center (7.0 yards) the walk is 1.0 s, on the grid: no tick before his etaTick is at or after his contact.
    const c = breaking(2.1);
    const under = delayBy(stepUpDelaySeconds(STEP_UP_SIZING_FILED, 7.0))(c, 3.0);
    expect(ticksBefore(under.etaTick).filter((t) => c.book.contactSeconds(MAN) <= t)).toEqual([]);
  });
});

describe("ADR-089 step 7: every filed delay off the walk is whole ticks (ruling D; all CHOSEN as filed)", () => {
  const whole = (seconds: number, what: string): void => {
    expect(Number.isInteger(Math.round(seconds * 1e9) / Math.round(STEP * 1e9)), `${what}: ${String(seconds)} s`).toBe(true);
  };
  it("the clock's tick step is half a second on every tree the step-7 tests play", () => {
    for (const t of [DEFAULT_TUNABLES, S7_TUNABLES, S7W_TUNABLES]) expect(t.clock.tickStepSeconds).toBe(0.5);
  });
  it("travel: the quantum 0.5, the floor 1.0 and the ceiling 3.0", () => {
    for (const t of [DEFAULT_TUNABLES, S7_TUNABLES, S7W_TUNABLES]) {
      whole(t.arrival.quantizeSeconds, "arrival.quantizeSeconds");
      whole(t.arrival.minTravelSeconds, "arrival.minTravelSeconds");
      whole(t.arrival.maxTravelSeconds, "arrival.maxTravelSeconds");
    }
  });
  it("recoverySecondsByBand, every band", () => {
    for (const t of [DEFAULT_TUNABLES, S7_TUNABLES, S7W_TUNABLES]) {
      for (const [band, s] of Object.entries(t.arrival.recoverySecondsByBand)) whole(s, `recoverySecondsByBand.${band}`);
    }
  });
  it("the contact block's shed delays (shedDelaySeconds 0.5, pushShedDelaySeconds 1.0)", () => {
    for (const t of [S7_TUNABLES, S7W_TUNABLES]) {
      const contact = t.pocket.contact;
      expect(contact).toBeDefined();
      whole(contact!.shedDelaySeconds, "pocket.contact.shedDelaySeconds");
      whole(contact!.pushShedDelaySeconds, "pocket.contact.pushShedDelaySeconds");
    }
  });
  it("the step-up's edgeThreatDelaySeconds (today's 1.0 s, the walk's size under center)", () => {
    for (const t of [DEFAULT_TUNABLES, S7_TUNABLES, S7W_TUNABLES]) whole(t.pocketMovement.stepUp.edgeThreatDelaySeconds, "pocketMovement.stepUp.edgeThreatDelaySeconds");
  });
  it("the slide's delays (PUSH 1.0 s, THROUGH 0.5 s)", () => {
    whole(slideDelaySeconds(SLIDE_FILED, "PUSH")!, "slide off PUSH");
    whole(slideDelaySeconds(SLIDE_FILED, "THROUGH")!, "slide off THROUGH");
  });
  it("the dodge's delay, rounded up to the tick grid, at every speed from 0 to 100", () => {
    for (let speed = 0; speed <= 100; speed++) whole(dodgeDelaySeconds(SIDESTEP_FILED, speed, STEP), `dodge at speed ${String(speed)}`);
  });
  it("the late block's engageSeconds (1.0 s)", () => {
    const late = S7_TUNABLES.blitzPickup.lateBlock;
    expect(late).toBeDefined();
    whole(late!.engageSeconds, "blitzPickup.lateBlock.engageSeconds");
  });
  it("and the walk itself: under center 1.0 s (whole ticks), in shotgun 0.7 s (off the grid, the exception)", () => {
    whole(stepUpDelaySeconds(STEP_UP_SIZING_FILED, 7.0), "the walk under center");
    expect(Number.isInteger(Math.round(stepUpDelaySeconds(STEP_UP_SIZING_FILED, 5.0) * 1e9) / Math.round(STEP * 1e9))).toBe(false);
  });
});
