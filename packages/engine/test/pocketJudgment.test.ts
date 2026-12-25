/**
 * ADR-089 M.17, the quarterback's judgment (`pocket.judgment`; R45 to R47; contracts P31 and P32): each
 * piece behind its own leaf, on a tree of `pocket-1.s7l`'s parts (shape L, the places, the outs and the
 * sight block with the dodge).
 */
import { describe, expect, it } from "vitest";
import type { MatchEventEnvelope, PlayerState } from "@ff/contracts";
import { ATTR } from "../src/attrs.js";
import { simulateGame } from "../src/game/simulateGame.js";
import { arrivalContest, dodgeContest, feelTermOf, NO_TILT, secondArrival } from "../src/resolve/contact.js";
import type { ContactTilt, ContestRolls } from "../src/resolve/contact.js";
import { rankResponses } from "../src/resolve/pocketMovement.js";
import { judgmentThrowawayAppeal } from "../src/sim/judgment.js";
import { deadlineRanking, caughtEscapeContest } from "../src/sim/outs.js";
import { PocketRulesError, pocketRulesOf, pocketRulesUnder } from "../src/sim/pocketRules.js";
import { rankApproachTable, rankContactChoice } from "../src/sim/sight.js";
import { DEFAULT_TUNABLES } from "../src/tunables.js";
import type { JudgmentTunables, Tunables } from "../src/tunables.js";
import { buildGameFixture } from "./gameFixtures.js";
import { PASS_FIXTURES } from "./pocketTunables.js";
import { makePlayer } from "./fixtures.js";
import { placesTree, runPlay } from "./placesFixtures.js";
import { pictureWithBlockersFor } from "./snapFixtures.js";
import type { PlayCaller } from "../src/game/types.js";
import type { PlayCalls } from "../src/types.js";
import { ALARM_TABLES_FILED, CONTACT_CHOICE_FILED, GRANTED_S7_L, withQbRatings } from "./step7Fixtures.js";

const TREE = placesTree(["pressure", "push", "giveGround"]);
const FEEL = Object.freeze({ center: 60, divisor: 2.5 });
const FULL: JudgmentTunables = Object.freeze({ feel: FEEL, throwaway: Object.freeze({ base: 0, terms: "JUDGMENT" as const }), holdAtClockEnd: true });

function judged(judgment: unknown, base: Tunables = TREE): Tunables {
  return { ...base, pocket: { ...base.pocket, judgment } } as unknown as Tunables;
}

const qbWith = (values: Record<string, number>): PlayerState => makePlayer("qb", "QB", "QB", values);
const rusher = makePlayer("de", "Edge", "DE", { tackling: 70, speed: 70, agility: 60 });
const rolls: ContestRolls = { rusher: 50, quarterback: 50, rngLabel: "r", quarterbackRngLabel: "q" };
const TILTS: readonly ContactTilt[] = [
  NO_TILT,
  { kind: "PUSH_BLOCKED", quarterbackBonus: 10 },
  { kind: "FREE_RUN", rusherBonus: 10 },
  { kind: "BEHIND_NEVER", rusherBonus: 10 },
];

describe("M.17 the block's gate", () => {
  it("is carried on the rules of the full tree, and no key is written without it", () => {
    const with_ = pocketRulesUnder(judged(FULL), GRANTED_S7_L);
    expect(with_.kind === "L" && with_.judgment).toEqual(FULL);
    expect("judgment" in pocketRulesUnder(TREE, GRANTED_S7_L)).toBe(false);
  });

  it.each([
    ["the block clock", (t: Tunables) => ({ ...t, passRush: { ...t.passRush, repClock: undefined } }), "passRush.repClock"],
    ["the places", (t: Tunables) => ({ ...t, pocket: { ...t.pocket, places: undefined } }), "pocket.places"],
    ["the contact block", (t: Tunables) => ({ ...t, pocket: { ...t.pocket, contact: undefined } }), "pocket.contact"],
    ["the outs", (t: Tunables) => ({ ...t, pocket: { ...t.pocket, outs: undefined } }), "pocket.outs"],
    ["the dodge", (t: Tunables) => ({ ...t, pocket: { ...t.pocket, sight: { ...t.pocket.sight, sidestep: undefined } } }), "pocket.sight.sidestep"],
  ])("refuses a tree without %s, in words", (_name, strip, named) => {
    const tree = strip(judged(FULL)) as unknown as Tunables;
    expect(() => pocketRulesUnder(tree, GRANTED_S7_L)).toThrow(PocketRulesError);
    expect(() => pocketRulesUnder(tree, GRANTED_S7_L)).toThrow(/the judgment block \(pocket\.judgment\) without/);
    expect(() => pocketRulesUnder(tree, GRANTED_S7_L)).toThrow(named);
  });

  it("refuses it on the default tree (legacy), and a game refuses it before anything plays", () => {
    const tree = judged(FULL, DEFAULT_TUNABLES);
    expect(() => pocketRulesOf(tree)).toThrow(/pocket\.judgment\) without/);
    const f = buildGameFixture({ seed: "judgment-refusal" });
    expect(() => simulateGame(f.state, f.inputs, f.seed, tree)).toThrow(/pocket\.judgment\) without/);
  });

  it.each([
    [{ feel: { center: 60, divisor: 0 } }, "divisor"],
    [{ feel: { center: 60, divisor: 2.5, extra: 1 } }, "extra"],
    [{ throwaway: { base: Number.NaN, terms: "JUDGMENT" } }, "base"],
    [{ throwaway: { base: 1, terms: "OTHER" } }, "terms"],
    [{ holdAtClockEnd: "yes" }, "holdAtClockEnd"],
    [{ clockEnd: true }, "clockEnd"],
  ])("refuses a malformed block %o", (block, named) => {
    expect(() => pocketRulesUnder(judged(block), GRANTED_S7_L)).toThrow(named);
  });

  it("takes any finite base the fit tries, and each piece alone", () => {
    for (const base of [-40, -7.5, 25]) {
      expect(() => pocketRulesUnder(judged({ throwaway: { base, terms: "TODAYS" } }), GRANTED_S7_L)).not.toThrow();
    }
    for (const block of [{ feel: FEEL }, { holdAtClockEnd: true }, {}]) {
      expect(() => pocketRulesUnder(judged(block), GRANTED_S7_L)).not.toThrow();
    }
  });
});

describe("M.17 feel (P31)", () => {
  it("is round((pocketFeel - 60) / 2.5): the record's hand counts", () => {
    expect([99, 90, 85, 60, 50, 35, 23].map((v) => feelTermOf(qbWith({ pocketFeel: v }), FEEL))).toEqual([16, 12, 10, 0, -4, -10, -15]);
  });

  it.each(TILTS)("adds it to the quarterback's contest roll under tilt $kind", (tilt) => {
    const hi = arrivalContest(rusher, qbWith({ pocketFeel: 90, strength: 60, agility: 60 }), tilt, rolls, 5, FEEL);
    const lo = arrivalContest(rusher, qbWith({ pocketFeel: 50, strength: 60, agility: 60 }), tilt, rolls, 5, FEEL);
    expect(hi.quarterbackRoll.total - lo.quarterbackRoll.total).toBe(16);
    expect(lo.margin - hi.margin).toBe(16);
    expect(hi.quarterbackRoll.modifiers.find((m) => m.attr === ATTR.pocketFeel)?.value).toBe(12);
    expect(hi.testsAttrs.at(-1)).toBe(ATTR.pocketFeel);
    const without = arrivalContest(rusher, qbWith({ pocketFeel: 90, strength: 60, agility: 60 }), tilt, rolls, 5);
    expect(hi.testsAttrs).toEqual([...without.testsAttrs, ATTR.pocketFeel]);
    expect(hi.quarterbackRoll.total - without.quarterbackRoll.total).toBe(12);
    expect(hi.rusherRoll).toEqual(without.rusherRoll);
  });

  it("moves the second arrival's target, with no clamp, no modifier and no opposed roll", () => {
    const at = (v: number, face: number) => secondArrival(face, 15, "x", { quarterback: qbWith({ pocketFeel: v }), feel: FEEL });
    expect([99, 85, 35, 23].map((v) => at(v, 50).target)).toEqual([31, 25, 5, 0]);
    expect(at(85, 25).band).toBe("QB_SHEDS");
    expect(at(85, 26).band).toBe("RUSHER_SACKS");
    expect(at(23, 1).band).toBe("RUSHER_SACKS");
    expect(at(85, 50).testsAttrs).toEqual([ATTR.pocketFeel]);
    expect(at(85, 50).roll.modifiers).toEqual([]);
    expect(secondArrival(50, 15, "x").testsAttrs).toEqual([]);
  });

  it("the caught escape's contest and second arrival read it too", () => {
    const rules = pocketRulesUnder(TREE, GRANTED_S7_L);
    if (rules.kind !== "L" || rules.contact === undefined) throw new Error("no contact block");
    const facts = { approach: "ARC", from: "SIDE", seen: true, onFreeRunClock: false } as const;
    const base = { tunables: TREE, contact: rules.contact, rusher, qb: qbWith({ pocketFeel: 85 }), facts };
    const rated = caughtEscapeContest({ ...base, faces: { form: "RATED", ...rolls }, feel: FEEL });
    expect(rated.testsAttrs.at(-1)).toBe(ATTR.pocketFeel);
    const second = caughtEscapeContest({ ...base, faces: { form: "SECOND", rusher: 25, rngLabel: "x" }, feel: FEEL });
    expect(second.target).toBe(25);
    expect(second.testsAttrs).toEqual([ATTR.pocketFeel]);
  });

  it("the dodge reads pocketFeel over five in place of awareness", () => {
    const dodge = (values: Record<string, number>, reads: boolean) => dodgeContest(rusher, qbWith({ agility: 60, ...values }), rolls, 5, reads);
    const a = dodge({ pocketFeel: 90, awareness: 20 }, true);
    expect(a).toEqual(dodge({ pocketFeel: 90, awareness: 99 }, true));
    expect(a.quarterbackRoll.total - dodge({ pocketFeel: 50, awareness: 20 }, true).quarterbackRoll.total).toBe(8);
    expect(a.testsAttrs).toEqual([ATTR.agility, ATTR.pocketFeel]);
    const old = dodge({ pocketFeel: 90, awareness: 70 }, false);
    expect(old).toEqual(dodge({ pocketFeel: 20, awareness: 70 }, false));
    expect(old.testsAttrs).toEqual([ATTR.agility, ATTR.awareness]);
  });
});

describe("M.17 the throwaway (R45, R46)", () => {
  const qb = qbWith({ decisionMaking: 90, awareness: 98, mobility: 70, improvisation: 70, poise: 70, pocketPatience: 70 });
  const own = judgmentThrowawayAppeal(TREE, { base: 3, terms: "JUDGMENT" });
  const todays = judgmentThrowawayAppeal(TREE, { base: 3, terms: "TODAYS" });
  // decisionMaking 90: round(20/2) = 10 against round(20/3) = 7 and awareness 98's round(28/4) = 7.
  const EXPECTED = [
    ["the judgment's terms", own, 3 + 10] as const,
    ["today's terms", todays, 3 + 7 + 7] as const,
    ["no block", undefined, 25 + 7 + 7] as const,
  ];
  const throwawayOf = (ranked: readonly { readonly response: string; readonly appeal: number }[]): number | undefined =>
    ranked.find((r) => r.response === "THROWAWAY")?.appeal;

  it.each(EXPECTED)("must act's own list, the tables, the contact choice and the deadline, %s", (_n, spec, atZero) => {
    const arg = spec === undefined ? {} : { throwaway: spec };
    for (const urgency of [0, 2]) {
      const must = rankResponses({ tunables: TREE, qb, tick: 2, threats: [], climbLane: "FRONT", stepUpsUsed: 0, throwawayAvailable: true, urgency, ...arg });
      const table = rankApproachTable({ tunables: TREE, qb, table: ALARM_TABLES_FILED.PUSH, urgency, threats: [], climbLane: "FRONT", stepUpsUsed: 0, throwawayAvailable: true, ...arg });
      const contact = rankContactChoice({ tunables: TREE, qb, choice: CONTACT_CHOICE_FILED, approach: "ARC", urgency, throwawayOffered: true, ...arg });
      for (const ranked of [must.ranked, table, contact]) expect(throwawayOf(ranked)).toBe(atZero + 8 * urgency);
    }
    const rules = pocketRulesUnder(TREE, GRANTED_S7_L);
    if (rules.kind !== "L" || rules.outs?.deadlinePick === undefined) throw new Error("no deadline pick");
    const deadline = deadlineRanking(TREE, rules.outs.deadlinePick, qb, spec);
    expect(throwawayOf(deadline)).toBe(atZero);
  });

  it("the deadline's RUN stays 26 plus the legs while THROWAWAY moves with the base", () => {
    const rules = pocketRulesUnder(TREE, GRANTED_S7_L);
    if (rules.kind !== "L" || rules.outs?.deadlinePick === undefined) throw new Error("no deadline pick");
    const legs = qbWith({ decisionMaking: 70, awareness: 70, mobility: 85, improvisation: 70 });
    const run = (q: PlayerState, base?: number) =>
      deadlineRanking(TREE, rules.outs!.deadlinePick!, q, base === undefined ? undefined : judgmentThrowawayAppeal(TREE, { base, terms: "JUDGMENT" }));
    for (const base of [undefined, -40, 0, 25]) {
      const ranked = run(legs, base);
      expect(ranked.find((r) => r.response === "RUN")?.appeal).toBe(26 + 10);
      expect(ranked.find((r) => r.response === "THROWAWAY")?.appeal).toBe(base ?? 25);
    }
    const still = qbWith({ decisionMaking: 70, awareness: 70, mobility: 70, improvisation: 70 });
    expect(run(still, 25)[0]?.response).toBe("RUN");
    expect(run(still, 27)[0]?.response).toBe("THROWAWAY");
    expect(run(still, 26)[0]?.response).toBe("THROWAWAY");
  });
});

// ---- on the stream -------------------------------------------------------------------------------

const SEEDS = 60;

interface Played {
  readonly name: string;
  readonly seed: string;
  readonly events: readonly MatchEventEnvelope[];
}

function playAll(tunables: Tunables, ratings: Parameters<typeof withQbRatings>[1] = {}, seeds = SEEDS): Played[] {
  return PASS_FIXTURES.flatMap(([name, build]) =>
    Array.from({ length: seeds }, (_, i) => {
      const seed = `judgment-${name}-${String(i)}`;
      const events = runPlay(
        tunables,
        () => {
          const s = build();
          return { ...s, state: withQbRatings(s.state, ratings) };
        },
        seed,
      );
      return { name, seed, events };
    }),
  );
}

type Payload = Record<string, unknown>;
const payloads = (plays: readonly Played[], type: string): Payload[] =>
  plays.flatMap((p) => p.events.filter((e) => e.event.type === type).map((e) => (e.event as unknown as { payload: Payload }).payload));
const contests = (plays: readonly Played[]) => payloads(plays, "CHECK").filter((c) => c["checkKind"] === "arrival_contest");
const labelOf = (c: Payload): string => (c["roll"] as { rngLabel: string }).rngLabel;
/** THROWAWAY events by the pick they name. */
function throwawaysBy(plays: readonly Played[]): Record<"alarm" | "movement" | "contact" | "deadline" | "clock", number> {
  const out = { alarm: 0, movement: 0, contact: 0, deadline: 0, clock: 0 };
  for (const p of payloads(plays, "THROWAWAY")) {
    const ref = p["rollRef"] as string | undefined;
    if (p["cause"] === "CLOCK_EXPIRED") out.clock += 1;
    else if (ref?.endsWith(":alarm")) out.alarm += 1;
    else if (ref?.endsWith(":movement")) out.movement += 1;
    else if (ref?.endsWith(":contact")) out.contact += 1;
    else if (ref?.endsWith(":deadline")) out.deadline += 1;
  }
  return out;
}

describe("M.17 on the stream", () => {
  const unjudged = playAll(TREE);
  const full = playAll(judged(FULL));

  it("a block with no piece plays the tree as it was, byte for byte", () => {
    expect(JSON.stringify(playAll(judged({})))).toBe(JSON.stringify(unjudged));
  });

  it("the same seed gives the same stream with the block on", () => {
    expect(JSON.stringify(playAll(judged(FULL)))).toBe(JSON.stringify(full));
  });

  it("every contest, second arrival and dodge states pocketFeel as P31 says", () => {
    const plays = playAll(judged(FULL), { pocketFeel: 85 });
    const seen = { contest: 0, contest2: 0, dodge: 0 };
    for (const c of contests(plays)) {
      const label = labelOf(c);
      const tests = c["testsAttrs"] as readonly string[];
      const opposed = c["opposedRoll"] as { modifiers: { attr?: string; value: number }[] } | undefined;
      const feel = opposed?.modifiers.find((m) => m.attr === ATTR.pocketFeel)?.value;
      if (label.endsWith(":contest2")) {
        seen.contest2 += 1;
        expect(c["target"]).toBe(15 + 10);
        expect(tests).toEqual([ATTR.pocketFeel]);
        expect(opposed).toBeUndefined();
      } else if (label.endsWith(":contest")) {
        seen.contest += 1;
        expect(feel).toBe(10);
        expect(tests.at(-1)).toBe(ATTR.pocketFeel);
      } else {
        expect(label.endsWith(":dodge")).toBe(true);
        seen.dodge += 1;
        expect(feel).toBe(17);
        expect(tests).toEqual([ATTR.agility, ATTR.pocketFeel]);
        expect(opposed?.modifiers.some((m) => m.attr === ATTR.awareness)).toBe(false);
      }
    }
    expect(seen.contest).toBeGreaterThan(0);
    expect(seen.contest2).toBeGreaterThan(0);
    expect(seen.dodge).toBeGreaterThan(0);
  });

  it("without the feel piece no contest reads pocketFeel", () => {
    for (const c of contests(unjudged)) expect(c["testsAttrs"]).not.toContain(ATTR.pocketFeel);
  });

  it("the base reaches the throwaway at the alarm, must act, the contact choice and the deadline", () => {
    // The alarm's throwaway is the rare one, so this reads more seeds than the rest.
    const at = (base: number) => throwawaysBy(playAll(judged({ throwaway: { base, terms: "JUDGMENT" } }), {}, 300));
    const high = at(1000);
    const low = at(-1000);
    for (const site of ["alarm", "movement", "contact", "deadline"] as const) {
      expect(high[site], site).toBeGreaterThan(low[site]);
    }
  });

  it("at the clock's end he holds: a HOLD with no tier and no CHECK, then he reads again", () => {
    const held = playAll(judged({ holdAtClockEnd: true }));
    expect(throwawaysBy(unjudged).clock).toBeGreaterThan(0);
    expect(throwawaysBy(held).clock).toBe(0);
    let seen = 0;
    unjudged.forEach((before, i) => {
      const at = before.events.findIndex((e) => (e.event as { type: string; payload?: Payload }).type === "THROWAWAY" && (e.event as unknown as { payload: Payload }).payload["cause"] === "CLOCK_EXPIRED");
      if (at < 0) return;
      seen += 1;
      const after = held[i]!.events;
      // The stream is the same up to the decision: the THROWAWAY decision becomes a HOLD.
      const decision = at - 1;
      expect(JSON.stringify(after.slice(0, decision))).toBe(JSON.stringify(before.events.slice(0, decision)));
      const hold = (after[decision]!.event as unknown as { type: string; tick: number; payload: Payload });
      expect(hold.type).toBe("QB_DECISION");
      expect(hold.payload["choice"]).toBe("HOLD");
      expect(hold.payload["tier"]).toBeUndefined();
      // Nothing stands between the HOLD and what follows it: the next tick, or at the last tick the play's end.
      const next = after[decision + 1]!.event as unknown as { type: string; tick?: number };
      expect(next.type).not.toBe("CHECK");
      if (hold.tick < TREE.clock.maxTick) expect(next.tick).toBe(hold.tick + TREE.clock.tickStepSeconds);
      else expect(next.tick ?? hold.tick).toBe(hold.tick);
    });
    expect(seen).toBeGreaterThan(0);
  });

  it("no dropback can hold for ever: every play ends once, at or before the horizon", () => {
    for (const plays of [playAll(judged({ holdAtClockEnd: true })), full]) {
      for (const p of plays) {
        expect(p.events.filter((e) => e.event.type === "PLAY_RESULT"), p.seed).toHaveLength(1);
        const ticks = p.events.map((e) => (e.event as { tick?: number }).tick ?? 0);
        // `clock.maxTick`, plus the one tick a live scramble may run past it (step 6).
        expect(Math.max(...ticks), p.seed).toBeLessThanOrEqual(TREE.clock.maxTick + TREE.clock.tickStepSeconds);
      }
    }
  });
});

/** The engine's own caller with a line-up: the test pictures draw each scrimmage snap (the tree needs one). */
function lining(caller: PlayCaller): PlayCaller {
  return {
    ...caller,
    lineUp(request) {
      if (!("protection" in request.offenseCall)) return undefined;
      const state = { players: { ...request.offense.players, ...request.defense.players }, quarterback: request.offense.offense.quarterback };
      return pictureWithBlockersFor(state, { offense: request.offenseCall, defense: request.defenseCall } as PlayCalls);
    },
  };
}

describe("M.17 a whole game with the block on", () => {
  it("plays the same game twice", () => {
    const once = () => {
      const f = buildGameFixture({ seed: "judgment-game" });
      const callers = { home: lining(f.inputs.callers.home), away: lining(f.inputs.callers.away) };
      return JSON.stringify(simulateGame(f.state, { ...f.inputs, callers }, f.seed, judged(FULL)).events);
    };
    const a = once();
    expect(a.length).toBeGreaterThan(1000);
    expect(once()).toBe(a);
    expect(a).toContain('"pocketFeel"');
  });
});
