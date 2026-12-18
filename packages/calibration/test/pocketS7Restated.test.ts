/**
 * ADR-089 step 7, step-7 plan §3.2 ("The restatements", "The X3 shadow reader"; G2-02, D-b; M4 and
 * V-03, D-g): unit tests of calibration's restated look margin and band and its restated look scheduler
 * (`src/pocket/s7Restated.ts`), on constructed plays, most in the shape the engine writes behind its
 * petitions (`s7Fixtures.ts`): a case built beyond the engine's shapes says so in its title, and so does a
 * case built in an engine shape to show a clause the others cannot. The schedule's rules are AM-4's
 * (`rule.looks`): the snap looks, the top-of-tick looks, the beat looks, a bull rusher's push window,
 * the returns at a step-up and at a won dodge, one look a rusher a tick, none on or after his arrival,
 * none while he scrambles, nearest first and then the rusher's id. One test holds the scheduler's
 * inputs free of the defense's call and disguise (`PLAY_START.defense`): read as played, removed,
 * replaced, or a block that throws on any read, the inputs and the schedule are the same (plan §8.2
 * S-22's unit test).
 *
 * The faces are a test's own: 100 registers him on every look these plays draw (r10 at most 20), 1
 * misses on every one (CHOSEN; each band below is worked from AM-4's terms at awareness 50, no trait,
 * target 50, J0's tree built on the test's targets).
 */
import { traitId, type MatchEventEnvelope, type PlayerState } from "@ff/contracts";
import type { Tunables } from "@ff/engine";
import { describe, expect, it } from "vitest";
import { registryAttr } from "../src/pocket/freeRun.js";
import { senseModifier } from "../src/pocket/m7Sight.js";
import {
  fromNamedOnRoll,
  inLookGrid,
  LOOK_CONSTANTS,
  LOOK_GRID,
  LOOK_MODIFIER,
  lookAt,
  lookKeyOf,
  lookModifierOf,
  lookScheduleInputsOf,
  lookScheduleOf,
  remainingTenths,
  type LookPoint,
  type ScheduledLook,
} from "../src/pocket/s7Restated.js";
import { remainingTenthsOf } from "../src/pocket/s7Stream.js";
import { decision, onePlay, pursuit, tick, type Body } from "./s6Fixtures.js";
import { contest, contestLabel, dodge, hit7, pick, S7, sidestep, step7TreeOf, threat7 } from "./s7Fixtures.js";

const J0 = step7TreeOf("J0");
const AWARENESS = registryAttr("awareness") as unknown as string;
const POCKET_AWARENESS = traitId("pocketAwareness") as unknown as string;

/** A quarterback "qb" with his awareness (registry id `awareness`) and, if asked, the pocketAwareness trait. */
const qbWith = (awareness: number, trait = false): PlayerState =>
  ({ bio: { id: "qb", position: "QB" }, attributes: { kind: "true", values: { [AWARENESS]: awareness }, traits: new Set(trait ? [POCKET_AWARENESS] : []) } }) as unknown as PlayerState;
const PLAYERS: ReadonlyMap<string, PlayerState> = new Map([["qb", qbWith(50)]]);

const play = (body: readonly Body[]): MatchEventEnvelope[] => onePlay({ rules: S7, body });
const HIT = 100;
const MISS = 1;

/** The schedule of a play under `tunables`, every look's face MISS unless `hits` names its key. */
function scheduleOf(events: readonly MatchEventEnvelope[], hits: readonly string[] = [], tunables: Tunables = J0): ScheduledLook[] {
  const inputs = lookScheduleInputsOf(events, PLAYERS, tunables);
  return lookScheduleOf(inputs, (rusher, t, label) => (hits.includes(lookKeyOf(rusher, t, label)) ? HIT : MISS));
}
/** A look in one line: its key, why it fell, from where, his remaining tenths and its band. */
const brief = (looks: readonly ScheduledLook[]): string[] => looks.map((l) => `${lookKeyOf(l.rusher, l.tick, l.label)} ${l.by} ${l.from} r${String(l.r10)} ${l.band ?? "-"}`);

/** The tree J0 plays with no push window on its overlay. */
const withoutPushWindow = (t: Tunables): Tunables => {
  const beatClock = { ...t.passRush.beatClock! } as Record<string, unknown>;
  delete beatClock["pushWindow"];
  return { ...t, passRush: { ...t.passRush, beatClock: beatClock as unknown as NonNullable<Tunables["passRush"]["beatClock"]> } };
};

describe("ADR-089 step 7, plan §3.2: the restated look margin and band", () => {
  it("lookAt reads the point's five inputs (awareness, the trait, the from-class, r10, the face) and the target, nothing else", () => {
    const read = new Set<string>();
    const point = new Proxy({ awareness: 50, trait: true, from: "FRONT", r10: 7, face: 30 } as LookPoint, {
      get(target, key, receiver) {
        read.add(String(key));
        return Reflect.get(target, key, receiver) as unknown;
      },
    });
    expect(lookAt(point, 50)).toEqual({ margin: 30 + 10 + 10 + 20 + 0 - 50, band: "EARLY" });
    expect([...read].sort()).toEqual(["awareness", "face", "from", "r10", "trait"]);
  });

  it("the margin is the face, awareness/5, the trait's 10, the from term and the closeness term, less the target; the band is MISSED below 0, EARLY above 5 tenths, LATE within", () => {
    // awareness 50 (10), the trait (10), FRONT (20), r10 3 (closeness 2 x (10 - 5) = 10), target 50.
    expect(lookAt({ awareness: 50, trait: true, from: "FRONT", r10: 3, face: 30 }, 50)).toEqual({ margin: 30, band: "LATE" });
    // r10 6: closeness 2 x (10 - 10) = 0.
    expect(lookAt({ awareness: 50, trait: true, from: "FRONT", r10: 6, face: 30 }, 50)).toEqual({ margin: 20, band: "EARLY" });
    // BEHIND (-30), r10 20 (closeness -20), no trait: 30 + 10 - 30 - 20 - 50.
    expect(lookAt({ awareness: 50, trait: false, from: "BEHIND", r10: 20, face: 30 }, 50)).toEqual({ margin: -60, band: "MISSED" });
    // The boundary: a margin of 0 registers.
    expect(lookAt({ awareness: 0, trait: false, from: "SIDE", r10: 10, face: 50 }, 50)).toEqual({ margin: 0, band: "EARLY" });
    expect(lookAt({ awareness: 0, trait: false, from: "SIDE", r10: 10, face: 49 }, 50)).toEqual({ margin: -1, band: "MISSED" });
    expect(lookAt({ awareness: 0, trait: false, from: "SIDE", r10: 5, face: 40 }, 50)).toEqual({ margin: 0, band: "LATE" });
  });

  it("the modifier rounds awareness/5 as the one roll's does (awareness 7 gives 1, 8 gives 2) and adds the trait's 10", () => {
    expect([2, 3, 7, 8, 99].map((a) => lookModifierOf(a, false))).toEqual([0, 1, 1, 2, 20]);
    expect(lookModifierOf(99, true)).toBe(30);
    for (const awareness of [0, 37, 62, 99]) for (const trait of [false, true]) expect(lookModifierOf(awareness, trait)).toBe(senseModifier({ awareness, trait }));
  });

  it("J0's overlay carries the terms this restatement is written with (AM-4 `rule.margin`)", () => {
    const registration = J0.pocket.sight?.registration;
    expect(registration?.kind).toBe("LOOKS");
    if (registration?.kind !== "LOOKS") return;
    expect(registration.fromTerm).toEqual(LOOK_CONSTANTS.fromTerm);
    expect(registration.closeness).toEqual(LOOK_CONSTANTS.closeness);
    expect(registration.traitBonus).toBe(LOOK_MODIFIER.traitBonus);
  });

  it("his remaining tenths clear floating error (2.3 - 1.1 is 12 tenths), as s7Stream.ts's remainingTenthsOf reads them", () => {
    expect(2.3 - 1.1).not.toBe(1.2);
    expect(remainingTenths(2.3, 1.1)).toBe(12);
    for (let eta = 0; eta <= 60; eta++) for (let t = 0; t <= 60; t += 5) expect(remainingTenths(eta / 10, t / 10)).toBe(remainingTenthsOf(eta / 10, t / 10));
  });

  it("inLookGrid holds whole numbers in the grid's ranges and a named from-class; fromNamedOnRoll names no class whose term is 0", () => {
    const p: LookPoint = { awareness: 50, trait: false, from: "SIDE", r10: 10, face: 50 };
    expect(inLookGrid(p)).toBe(true);
    expect(inLookGrid({ ...p, r10: LOOK_GRID.r10.max })).toBe(true);
    for (const bad of [{ r10: 121 }, { r10: -1 }, { r10: 2.5 }, { face: 0 }, { face: 101 }, { awareness: 100 }, { awareness: Number.NaN }, { from: "ABOVE" }] as const) {
      expect(inLookGrid({ ...p, ...bad } as LookPoint), JSON.stringify(bad)).toBe(false);
    }
    expect(fromNamedOnRoll("SIDE")).toBeUndefined();
    expect(fromNamedOnRoll("FRONT")).toBe("FRONT");
    expect(fromNamedOnRoll("BEHIND")).toBe("BEHIND");
  });
});

describe("ADR-089 step 7, plan §3.2: the restated look scheduler (AM-4 `rule.looks`), on constructed plays", () => {
  it("the snap looks: each live threat at t0.0, nearest first and then by id; a registered man gets no top-of-tick look, and none once his arrival is not ahead", () => {
    const events = play([
      threat7("b", "TRAVELLING", 1.5, { approach: "FREE", alignment: "EDGE", origin: "UNBLOCKED" }),
      threat7("a", "TRAVELLING", 1.5, { approach: "FREE", alignment: "INTERIOR", origin: "UNBLOCKED" }),
      threat7("c", "TRAVELLING", 1.0, { approach: "FREE", alignment: "EDGE", origin: "UNBLOCKED" }),
      threat7("d", "TRAVELLING", 0.5, { approach: "FREE", alignment: "INTERIOR", origin: "PICKUP_LOST" }),
      tick(0.5),
      tick(1.0),
      tick(1.5),
    ]);
    const looks = scheduleOf(events, ["c@t0.0:sense", "b@t0.5:sense", "a@t1.0:sense"]);
    expect(brief(looks)).toEqual([
      "d@t0.0:sense SNAP FRONT r5 MISSED",
      "c@t0.0:sense SNAP SIDE r10 EARLY",
      "a@t0.0:sense SNAP FRONT r15 MISSED",
      "b@t0.0:sense SNAP SIDE r15 MISSED",
      "a@t0.5:sense TICK FRONT r10 MISSED",
      "b@t0.5:sense TICK SIDE r10 EARLY",
      "a@t1.0:sense TICK FRONT r5 LATE",
    ]);
    // Each margin is the look's own at its face (awareness 50, no trait, target 50).
    for (const l of looks) expect(l.margin).toBe(lookAt({ awareness: 50, trait: false, from: l.from, r10: l.r10, face: l.face! }, 50).margin);
  });

  it("the beat looks, on shapes beyond the engine's (an ARC man served a slide's owed DELAYED under a movement rollRef; a live man republished with a later arrival): a threat the line battle created, read with the publications of his that follow it at once, nearest first; none when the clock retired it at once; a later record of a live man is read as his threat", () => {
    // Beyond the engine's shapes: the engine owes a slide's DELAYED at creation only to a PUSH man, under his own
    // rollRef (the next test but one), and every TRAVELLING it republishes for a live man is sooner. A record that
    // replaced a live one is shown in an engine shape below; here g's has his look on the tick already.
    const events = play([
      tick(0.5),
      threat7("e", "TRAVELLING", 2.0, { approach: "ARC", alignment: "EDGE" }),
      threat7("e", "DELAYED", 2.5, { approach: "ARC", alignment: "EDGE", rollRef: "g:play:1/movement/t0.5:slide" }),
      threat7("f", "TRAVELLING", 6.5, { approach: "THROUGH", alignment: "INTERIOR" }),
      threat7("f", "RESET", 6.5, { approach: "THROUGH", alignment: "INTERIOR" }),
      threat7("g", "TRAVELLING", 2.0, { approach: "THROUGH", alignment: "INTERIOR" }),
      tick(1.0),
      threat7("g", "TRAVELLING", 2.5, { approach: "THROUGH", alignment: "INTERIOR" }),
      tick(1.5),
    ]);
    expect(brief(scheduleOf(events, ["e@t0.5:sense", "g@t1.5:sense"]))).toEqual([
      "g@t0.5:sense BEAT FRONT r15 MISSED",
      "e@t0.5:sense BEAT SIDE r20 EARLY",
      "g@t1.0:sense TICK FRONT r10 MISSED",
      "g@t1.5:sense TICK FRONT r10 EARLY",
    ]);
  });

  it("none for a record that replaced a live one (an engine shape): an unregistered PUSH man who arrived and shed is republished TRAVELLING one tick sooner by a slide on that tick, and draws no beat look there", () => {
    const P = { approach: "PUSH", alignment: "EDGE", origin: "WON_REP" } as const;
    const events = play([
      tick(0.5),
      // Created on the first tick, so the push window does not register him; his looks miss.
      threat7("p", "TRAVELLING", 1.5, P),
      tick(1.0),
      tick(1.5),
      threat7("p", "ARRIVED", 1.5, P),
      // Unregistered, he takes no contact choice: his contest at once (no pick, no decision), and he sheds.
      contest("p", 1.5, false),
      hit7("p", 1.5, "SHED", { rollRef: contestLabel("p", 1.5), approach: "PUSH", seen: false }),
      // A PUSH man's shed is 1.0 s (CHOSEN, the engine's `pushShedDelaySeconds` through `shedDelaySecondsOf`,
      // contactTick.ts:44-46), under his own rollRef.
      threat7("p", "DELAYED", 2.5, P),
      // The move branch's slide (its pick left out: the scheduler reads none) brings the live, unregistered man to the
      // next tick (`slideSooner`, passPlay.ts:2814-2821, sight.ts:961-963): a republished record, not a creation.
      decision("SLIDE_POCKET"),
      threat7("p", "TRAVELLING", 2.0, P),
      tick(2.0),
    ]);
    // Without `s.live === undefined` the republication is taken for a creation and draws "p@t1.5:sense BEAT SIDE r5 MISSED".
    expect(brief(scheduleOf(events))).toEqual(["p@t0.5:sense BEAT SIDE r10 MISSED", "p@t1.0:sense TICK SIDE r5 MISSED"]);
  });

  it("a bull rusher's push window: with the window on the overlay a PUSH from a won rep created a tick step after the first tick is registered with no look; created on the first tick, or with no window, he is looked at", () => {
    const late = play([tick(0.5), tick(1.0), threat7("p", "TRAVELLING", 2.0, { approach: "PUSH", alignment: "INTERIOR", origin: "WON_REP" }), tick(1.5), tick(2.0)]);
    expect(J0.passRush.beatClock?.pushWindow).toBeDefined();
    expect(brief(scheduleOf(late))).toEqual([]);
    expect(brief(scheduleOf(late, [], withoutPushWindow(J0)))).toEqual(["p@t1.0:sense BEAT FRONT r10 MISSED", "p@t1.5:sense TICK FRONT r5 MISSED"]);
    const first = play([tick(0.5), threat7("p", "TRAVELLING", 1.5, { approach: "PUSH", alignment: "EDGE", origin: "WON_REP" }), tick(1.0)]);
    expect(brief(scheduleOf(first))).toEqual(["p@t0.5:sense BEAT SIDE r10 MISSED", "p@t1.0:sense TICK SIDE r5 MISSED"]);
  });

  it("a bull rusher's owed slide delay (an engine shape, under J0): a PUSH man from a won rep created after the first tick, his owed DELAYED at once under his own rollRef, is registered by the push window with no beat look; with no window, his beat look reads the owed arrival", () => {
    const P = { approach: "PUSH", alignment: "INTERIOR", origin: "WON_REP" } as const;
    const events = play([
      tick(0.5),
      tick(1.0),
      // His push window's alarm and the slide it raised, before his beat (the slide's own pick read by no fact).
      pick("alarm", "p", 1.0),
      decision("SLIDE_POCKET"),
      tick(1.5),
      // His beat: the threat, and at once the slide's owed DELAYED under his own rollRef (threat7's default).
      threat7("p", "TRAVELLING", 2.5, P),
      threat7("p", "DELAYED", 3.0, P),
      tick(2.0),
      tick(2.5),
    ]);
    expect(J0.passRush.beatClock?.pushWindow).toBeDefined();
    expect(brief(scheduleOf(events))).toEqual([]);
    expect(brief(scheduleOf(events, [], withoutPushWindow(J0)))).toEqual(["p@t1.5:sense BEAT FRONT r15 MISSED", "p@t2.0:sense TICK FRONT r10 MISSED", "p@t2.5:sense TICK FRONT r5 MISSED"]);
  });

  it("the returns at a step-up: each ARC man whose arrival is still ahead comes round behind, unregistered, with one :return look after the walk unless he had a look on the tick; BEHIND from then on; a THROUGH man does not", () => {
    // r4's ARRIVED before a STEP_UP on the same tick is beyond the engine's shapes (its move branch runs only when nobody
    // has arrived, passPlay.ts:2717-2718), and his arrival bars his look there anyway, so the title claims nothing of him.
    const events = play([
      tick(0.5),
      threat7("r1", "TRAVELLING", 2.0, { approach: "ARC", alignment: "EDGE" }),
      threat7("r2", "TRAVELLING", 2.0, { approach: "THROUGH", alignment: "INTERIOR" }),
      threat7("r3", "TRAVELLING", 1.5, { approach: "ARC", alignment: "EDGE" }),
      threat7("r4", "TRAVELLING", 1.0, { approach: "ARC", alignment: "EDGE" }),
      tick(1.0),
      threat7("r4", "ARRIVED", 1.0, { approach: "ARC", alignment: "EDGE" }),
      decision("STEP_UP"),
      threat7("r1", "DELAYED", 2.5, { approach: "ARC", alignment: "EDGE" }),
      threat7("r3", "DELAYED", 2.0, { approach: "ARC", alignment: "EDGE" }),
      tick(1.5),
      tick(2.0),
    ]);
    expect(brief(scheduleOf(events, ["r1@t0.5:sense", "r2@t0.5:sense", "r1@t1.0:return", "r3@t1.5:sense"]))).toEqual([
      "r4@t0.5:sense BEAT SIDE r5 MISSED",
      "r3@t0.5:sense BEAT SIDE r10 MISSED",
      "r1@t0.5:sense BEAT SIDE r15 EARLY",
      "r2@t0.5:sense BEAT FRONT r15 EARLY",
      "r3@t1.0:sense TICK SIDE r5 MISSED",
      // r3 had his look on t1.0: no :return now, but he comes from BEHIND on his next look.
      "r1@t1.0:return RETURN BEHIND r15 EARLY",
      "r3@t1.5:sense TICK BEHIND r5 LATE",
    ]);
  });

  it("the beat looks come before a same-tick step-up's returns; a man looked at on the tick is unregistered by the return all the same, and looked at from BEHIND on the next tick", () => {
    const events = play([tick(0.5), tick(1.0), threat7("n", "TRAVELLING", 2.0, { approach: "ARC", alignment: "EDGE" }), decision("STEP_UP"), tick(1.5)]);
    expect(brief(scheduleOf(events, ["n@t1.0:sense"]))).toEqual(["n@t1.0:sense BEAT SIDE r10 EARLY", "n@t1.5:sense TICK BEHIND r5 MISSED"]);
  });

  it("a won dodge's return, on his threat as the dodge's DELAYED leaves it; a lost dodge that ends in his sack draws no :return", () => {
    const won = play([tick(0.5), threat7("w", "TRAVELLING", 1.5, { approach: "ARC", alignment: "EDGE" }), tick(1.0), tick(1.5), ...sidestep("w", 1.5, true, { delayedEta: 2.0 }), tick(2.0)]);
    expect(brief(scheduleOf(won, ["w@t0.5:sense"]))).toEqual(["w@t0.5:sense BEAT SIDE r10 EARLY", "w@t1.5:return RETURN BEHIND r5 MISSED"]);
    const lost = play([tick(0.5), threat7("l", "TRAVELLING", 1.5, { approach: "THROUGH", alignment: "INTERIOR" }), tick(1.0), tick(1.5), ...sidestep("l", 1.5, false)]);
    expect(brief(scheduleOf(lost, ["l@t0.5:sense"]))).toEqual(["l@t0.5:sense BEAT FRONT r10 EARLY"]);
    expect(lookScheduleInputsOf(lost, PLAYERS, J0).facts.filter((f) => f.kind === "DODGE")).toEqual([expect.objectContaining({ kind: "DODGE", rusher: "l", won: false, tick: 1.5 })]);
  });

  it("a lost dodge keeps his registration (an engine shape): a FREE man on the EDGE registered EARLY loses a dodge at his arrival and sheds, a step-up walks him, and he draws no look from BEHIND on the next tick", () => {
    const F = { approach: "FREE", alignment: "EDGE", origin: "UNBLOCKED" } as const;
    const events = play([
      threat7("f", "TRAVELLING", 1.5, F),
      tick(0.5),
      tick(1.0),
      tick(1.5),
      threat7("f", "ARRIVED", 1.5, F),
      // The contact site: his `:contact` pick, SIDESTEP, the dodge lost, then his contest (no return: the engine's
      // lost branch calls no cameRoundBehind, passPlay.ts:1493-1499), and he sheds.
      pick("contact", "f", 1.5),
      decision("SIDESTEP"),
      dodge("f", 1.5, false),
      contest("f", 1.5, false),
      hit7("f", 1.5, "SHED", { rollRef: contestLabel("f", 1.5), approach: "FREE" }),
      // The shed's DELAYED, 0.5 s on (CHOSEN, the engine's `shedDelaySeconds` through `shedDelaySecondsOf`,
      // contactTick.ts:44-46), under his own rollRef.
      threat7("f", "DELAYED", 2.0, F),
      // The move branch follows the shed's rebuild on the tick (its pick left out: the scheduler reads none): the
      // step-up walks a FREE man on the EDGE (DELAY, `stepUpWalkOf`, sight.ts:1028), 0.7 s in shotgun (CHOSEN: AM-20's
      // 7 yards a second over the shotgun's 5-yard drop, `stepUpDelaySeconds`), and brings no FREE man round.
      decision("STEP_UP"),
      threat7("f", "DELAYED", 2.7, F),
      tick(2.0),
    ]);
    // Without `if (f.won)` the lost dodge unregisters him and he draws "f@t2.0:sense TICK BEHIND r7 MISSED".
    expect(brief(scheduleOf(events, ["f@t0.0:sense"]))).toEqual(["f@t0.0:sense SNAP SIDE r15 EARLY"]);
    expect(lookScheduleInputsOf(events, PLAYERS, J0).facts.filter((f) => f.kind === "DODGE" || f.kind === "STEP_UP")).toEqual([
      expect.objectContaining({ kind: "DODGE", rusher: "f", won: false, tick: 1.5 }),
      expect.objectContaining({ kind: "STEP_UP", tick: 1.5 }),
    ]);
  });

  it("no look once he has escaped (QB_PURSUIT), even for a man whose threat still stands (a shape beyond the engine's, which publishes a RESET for every live threat right after QB_PURSUIT; this test alone reaches the scrambling guard)", () => {
    const events = play([tick(0.5), threat7("s", "TRAVELLING", 2.5, { approach: "ARC", alignment: "EDGE" }), tick(1.0), pursuit(1.0, 3.0, "g:play:1/movement/t1.0:scramble"), tick(1.5), tick(2.0)]);
    expect(brief(scheduleOf(events))).toEqual(["s@t0.5:sense BEAT SIDE r20 MISSED", "s@t1.0:sense TICK SIDE r15 MISSED"]);
  });

  it("a look's face comes from the drawn CHECK at its key; a look with none drawn there has no margin or band and registers no one", () => {
    const events = play([tick(0.5), threat7("u", "TRAVELLING", 1.5, { approach: "ARC", alignment: "EDGE" }), tick(1.0)]);
    const looks = lookScheduleOf(lookScheduleInputsOf(events, PLAYERS, J0), () => undefined);
    expect(looks.map((l) => [lookKeyOf(l.rusher, l.tick, l.label), l.face, l.margin, l.band])).toEqual([
      ["u@t0.5:sense", undefined, undefined, undefined],
      ["u@t1.0:sense", undefined, undefined, undefined],
    ]);
  });

  it("his awareness and trait come from the roster through the registry; the play's facts in stream order", () => {
    const events = play([tick(0.5), threat7("x", "TRAVELLING", 1.5, { approach: "ARC", alignment: "EDGE" }), decision("STEP_UP"), pursuit(0.5, 2.0, "g:play:1/movement/t0.5:scramble")]);
    const inputs = lookScheduleInputsOf(events, new Map([["qb", qbWith(77, true)]]), J0);
    expect(inputs).toMatchObject({ quarterback: "qb", awareness: 77, trait: true, registration: "LOOKS", target: 50, firstTick: 0.5, tickStepSeconds: 0.5, pushWindow: true });
    expect(inputs.facts.map((f) => f.kind)).toEqual(["TICK", "THREAT", "STEP_UP", "PURSUIT"]);
    expect(inputs.facts.map((f) => f.index)).toEqual([1, 2, 3, 4]);
  });

  it("refuses what it cannot restate: a registration other than LOOKS, a quarterback not on the roster, a looked-at threat with no approach", () => {
    const events = play([tick(0.5), threat7("x", "TRAVELLING", 1.5, { approach: "ARC", alignment: "EDGE" }), tick(1.0)]);
    expect(() => lookScheduleOf({ ...lookScheduleInputsOf(events, PLAYERS, J0), registration: "ONE_ROLL" }, () => MISS)).toThrow(/LOOKS/);
    expect(() => lookScheduleInputsOf(events, new Map(), J0)).toThrow(/not on the snapshot/);
    const noApproach = play([tick(0.5), threat7("x", "TRAVELLING", 1.5, { approach: "BLOCKED", alignment: "EDGE" })]);
    expect(() => scheduleOf(noApproach)).toThrow(/approach BLOCKED/);
  });
});

describe("ADR-089 step 7, plan §8.2 S-22: the scheduler's inputs exclude the defense's call and disguise (PLAY_START.defense)", () => {
  /** A play with a step-up return, a won dodge's return, beat, snap and top-of-tick looks. */
  const BODY: readonly Body[] = [
    threat7("fr", "TRAVELLING", 1.5, { approach: "FREE", alignment: "INTERIOR", origin: "UNBLOCKED" }),
    tick(0.5),
    threat7("r1", "TRAVELLING", 2.5, { approach: "ARC", alignment: "EDGE" }),
    threat7("w", "TRAVELLING", 2.0, { approach: "ARC", alignment: "EDGE" }),
    tick(1.0),
    decision("STEP_UP"),
    threat7("r1", "DELAYED", 3.0, { approach: "ARC", alignment: "EDGE" }),
    threat7("w", "DELAYED", 2.5, { approach: "ARC", alignment: "EDGE" }),
    tick(1.5),
    ...sidestep("w", 1.5, true, { delayedEta: 3.0 }),
    tick(2.0),
  ];
  const CALL = {
    team: "A",
    call: "Cover 2 Sink",
    personnel: "NICKEL",
    front: "OVER",
    coverage: "COVER_2",
    assignments: [{ defender: "cb1", kind: "ZONE", zone: "FLAT_L" }],
    shownAssignments: [{ defender: "cb1", kind: "MAN", target: "wr1" }],
    tags: { pressure: "FIRE_ZONE" },
    rush: [
      { rusher: "r1", move: "SPEED", alignment: "EDGE", side: "LEFT" },
      { rusher: "w", move: "SPEED", alignment: "EDGE", side: "RIGHT" },
    ],
    shownRush: [{ rusher: "r1", alignment: "EDGE", side: "LEFT" }],
    unaccountedRushers: ["fr"],
    blitzDisguise: "STANDARD",
    coverageDisguise: "BASIC",
    stunts: [],
  };
  const withDefense = (events: readonly MatchEventEnvelope[], defense: unknown): MatchEventEnvelope[] =>
    events.map((e) => {
      if (e.event.type !== "PLAY_START") return e;
      const payload = { ...(e.event.payload as Record<string, unknown>) };
      if (defense === undefined) delete payload["defense"];
      else payload["defense"] = defense;
      return { ...e, event: { ...e.event, payload } } as MatchEventEnvelope;
    });
  const throwsOnRead = new Proxy(
    {},
    Object.fromEntries(
      (["get", "has", "ownKeys", "getOwnPropertyDescriptor", "getPrototypeOf"] as const).map((trap) => [
        trap,
        () => {
          throw new Error(`the scheduler read PLAY_START.defense (${trap})`);
        },
      ]),
    ),
  );
  const HITS = ["fr@t0.0:sense", "r1@t0.5:sense"];

  it("the inputs and the schedule are the same with the call as played, another call and disguise, the block removed, and a block that throws on any read", () => {
    const base = play(BODY);
    const asPlayed = withDefense(base, CALL);
    const variants: readonly [string, unknown][] = [
      ["another call", { ...CALL, call: "Cover 0 Blitz", front: "UNDER", coverage: "COVER_0", assignments: [], tags: { pressure: "ZERO" }, rush: [...CALL.rush].reverse(), stunts: [{ kind: "TE", looper: "w" }] }],
      ["another disguise", { ...CALL, blitzDisguise: "DELAYED", coverageDisguise: "LATE_ROTATION", shownRush: [], shownAssignments: [] }],
      ["the alignments and sides flipped", { ...CALL, rush: CALL.rush.map((r) => ({ ...r, alignment: "INTERIOR", side: r.side === "LEFT" ? "RIGHT" : "LEFT" })) }],
      ["no defense block", undefined],
      ["a block that throws on any read", throwsOnRead],
    ];
    const inputs = lookScheduleInputsOf(asPlayed, PLAYERS, J0);
    const schedule = brief(lookScheduleOf(inputs, (r, t, l) => (HITS.includes(lookKeyOf(r, t, l)) ? HIT : MISS)));
    // Not vacuous: the play draws a snap, a beat, a top-of-tick and a return look, every from-class and both
    // labels. The won dodge's return at 1.5 is not drawn: w was looked at on that tick already.
    expect(schedule).toEqual([
      "fr@t0.0:sense SNAP FRONT r15 EARLY",
      "w@t0.5:sense BEAT SIDE r15 MISSED",
      "r1@t0.5:sense BEAT SIDE r20 EARLY",
      "w@t1.0:sense TICK SIDE r10 MISSED",
      "r1@t1.0:return RETURN BEHIND r20 MISSED",
      "w@t1.5:sense TICK BEHIND r10 MISSED",
      "r1@t1.5:sense TICK BEHIND r15 MISSED",
      "r1@t2.0:sense TICK BEHIND r10 MISSED",
      "w@t2.0:sense TICK BEHIND r10 MISSED",
    ]);
    for (const [name, defense] of variants) {
      const events = withDefense(base, defense);
      const again = lookScheduleInputsOf(events, PLAYERS, J0);
      expect(again, name).toEqual(inputs);
      expect(brief(lookScheduleOf(again, (r, t, l) => (HITS.includes(lookKeyOf(r, t, l)) ? HIT : MISS))), name).toEqual(schedule);
    }
  });
});
