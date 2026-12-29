/**
 * ADR-089 M.34, the passer's timing step (`pocket.timing`): the block's refusals, the pure functions of
 * `sim/timing.ts`, routes and reads at real times with the release inside a tick (`pace`), the hurried throw
 * (`hurry`), and what the block must not move: nothing when absent or with both parts off.
 */
import { describe, expect, it } from "vitest";
import { getAttr } from "@ff/contracts";
import type { MatchEvent, MatchEventEnvelope, PlayerState } from "@ff/contracts";
import { ATTR } from "../src/attrs.js";
import { rho } from "../src/resolve/motion.js";
import { throwThresholdFor, timeBudgetSeconds } from "../src/resolve/qbRead.js";
import { opennessAt, routePhaseAt } from "../src/resolve/route.js";
import { settledOpennessAt } from "../src/resolve/zoneCoverage.js";
import { PocketRulesError, playsLegacyRules, playsTodaysLine, pocketRulesUnder } from "../src/sim/pocketRules.js";
import { advanceLook, countShift, feltClosing, freshLook, leadHalfTicks, lookSecondsFor, readyShift } from "../src/sim/timing.js";
import { DEFAULT_TUNABLES } from "../src/tunables.js";
import type { TimingTunables, Tunables } from "../src/tunables.js";
import type { ReadSystem, RouteDepthClass } from "../src/types.js";
import type { Scenario } from "./fixtures.js";
import { buildScenario } from "./fixtures.js";
import { CONED_TREE, placesTree, runPlay } from "./placesFixtures.js";
import { PASS_FIXTURES } from "./pocketTunables.js";
import { GRANTED_S7_L, withQbRatings } from "./step7Fixtures.js";

const BASE: Tunables = placesTree(["pressure", "push", "giveGround"]);

const READY = Object.freeze({ QUICK: 1.7, SHORT: 1.9, INTERMEDIATE: 2.2, DEEP: 2.65 });
const PACE = Object.freeze({ on: true, readySeconds: READY, lookSeconds: 0.6, spreadSeconds: 0.1, ratingSd: 10.9 });
const PACE_OFF = Object.freeze({ ...PACE, on: false });
const BOTH: TimingTunables = Object.freeze({ pace: PACE, hurry: { on: true } });
const PART1: TimingTunables = Object.freeze({ pace: PACE, hurry: { on: false } });
const PART2: TimingTunables = Object.freeze({ pace: PACE_OFF, hurry: { on: true } });
const FREE_ONLY: TimingTunables = Object.freeze({ pace: PACE_OFF, hurry: { on: true, closing: "FREE" as const } });
const BOTH_FREE: TimingTunables = Object.freeze({ pace: PACE, hurry: { on: true, closing: "FREE" as const } });
const NONE: TimingTunables = Object.freeze({ pace: PACE_OFF, hurry: { on: false } });

const withBlock = (block: unknown, base: Tunables = BASE): Tunables => ({ ...base, pocket: { ...base.pocket, timing: block } }) as unknown as Tunables;

const SYSTEMS: readonly ReadSystem[] = ["HALF_FIELD", "FULL_FIELD", "CONCEPT"];

const scenario = (build: () => Scenario, system: ReadSystem) => (): Scenario => {
  const s = build();
  return { ...s, calls: { ...s.calls, offense: { ...s.calls.offense, readSystem: system } } };
};

interface Played {
  readonly events: readonly MatchEventEnvelope[];
  readonly system: ReadSystem;
  readonly name: string;
}

function plays(tunables: Tunables, seeds = 40): readonly Played[] {
  return PASS_FIXTURES.flatMap(([name, build]) =>
    SYSTEMS.flatMap((system) =>
      Array.from({ length: seeds }, (_, i) => ({ name: `${name}/${system}/${String(i)}`, system, events: runPlay(tunables, scenario(build, system), `t-${name}-${String(i)}`) })),
    ),
  );
}

type Start = {
  offense: {
    quarterback: string;
    readOrder: readonly string[];
    routes: readonly { receiver: string; depthClass: RouteDepthClass; airYards: number }[];
    timing?: { pace: boolean; hurry: boolean; hurryClosing?: "FREE"; countEndSeconds?: number; lookSeconds?: number; readySeconds?: Record<RouteDepthClass, number> };
  };
};
const startOf = (p: Played): Start => p.events.find((e) => e.event.type === "PLAY_START")!.event.payload as Start;
type Of<T extends MatchEvent["type"]> = Extract<MatchEvent, { type: T }>;
const all = <T extends MatchEvent["type"]>(p: Played, type: T): (Of<T> & { tick: number })[] =>
  p.events.flatMap((e) => (e.event.type === type ? [e.event as unknown as Of<T> & { tick: number }] : []));
const labels = (p: Played): string[] => [
  ...all(p, "CHECK").flatMap((c) => (c.payload.roll === undefined ? [] : [c.payload.roll.rngLabel])),
  ...all(p, "QB_READ").map((r) => r.payload.varianceRoll.rngLabel),
];
const motion = BASE.throwExec.motion!;
const releaseRating = (p: Played): number => {
  const [name, system] = p.name.split("/") as [string, ReadSystem];
  const build = PASS_FIXTURES.find(([n]) => n === name)![1];
  const s = scenario(build, system)();
  return getAttr(s.state.players[startOf(p).offense.quarterback]!.attributes.values, ATTR.release);
};
/** The decision's time on an aimed throw from the pocket: the published release less the motion. */
const decisionSecondsOf = (p: Played): { d: number; tick: number; release: number } | undefined => {
  const thrown = all(p, "THROW")[0];
  const release = (thrown?.payload as { releaseSeconds?: number } | undefined)?.releaseSeconds;
  if (thrown === undefined || release === undefined) return undefined;
  return { d: release - rho(releaseRating(p), motion), tick: thrown.tick, release };
};
const json = (events: readonly MatchEventEnvelope[]): string => JSON.stringify(events);

// ---- the gate ------------------------------------------------------------------------------------

describe("timing: the block's gate", () => {
  const refused = (tree: Tunables, named: string | RegExp): void => {
    expect(() => pocketRulesUnder(tree, GRANTED_S7_L)).toThrow(PocketRulesError);
    expect(() => pocketRulesUnder(tree, GRANTED_S7_L)).toThrow(named);
  };

  it("is on no default tree, and is read into the rules only when a part is on", () => {
    expect("timing" in DEFAULT_TUNABLES.pocket).toBe(false);
    expect("timing" in BASE.pocket).toBe(false);
    for (const block of [PART1, PART2, BOTH, FREE_ONLY, BOTH_FREE]) {
      const rules = pocketRulesUnder(withBlock(block), GRANTED_S7_L);
      expect(rules.kind === "L" && rules.timing).toBeTruthy();
    }
    expect("timing" in pocketRulesUnder(withBlock(NONE), GRANTED_S7_L)).toBe(false);
  });

  it("is refused without the block clock, the stamp, the clean-pocket block or, for pace, the motion", () => {
    const legacy = withBlock(BOTH, DEFAULT_TUNABLES);
    expect(playsLegacyRules(legacy)).toBe(false);
    expect(playsTodaysLine(legacy)).toBe(false);
    refused(legacy, /pocket\.timing\) without a block clock/);
    refused(withBlock(BOTH, { ...BASE, engineRules: undefined } as unknown as Tunables), /stamp|engineRules/);
    refused(withBlock(BOTH, { ...BASE, pocket: { ...BASE.pocket, cleanPocket: undefined } } as unknown as Tunables), /clean/);
    const noMotion = { ...BASE, throwExec: { ...BASE.throwExec, motion: undefined } } as unknown as Tunables;
    refused(withBlock(PART1, noMotion), /motion/);
  });

  const without = (block: object, key: string): object => Object.fromEntries(Object.entries(block).filter(([k]) => k !== key));
  const malformed: (readonly [string, unknown, string])[] = [
    ["not an object", 1, "must be an object"],
    ["an unknown key", { ...BOTH, extra: 1 }, "extra"],
    ["no pace", without(BOTH, "pace"), "pace"],
    ["no hurry", without(BOTH, "hurry"), "hurry"],
    ...Object.keys(PACE).map((k) => [`no pace.${k}`, { ...BOTH, pace: without(PACE, k) }, k] as const),
    ...Object.keys(READY).map((k) => [`no readySeconds.${k}`, { ...BOTH, pace: { ...PACE, readySeconds: without(READY, k) } }, k] as const),
    ["no hurry.on", { ...BOTH, hurry: {} }, "hurry.on"],
    ["an unknown leaf of pace", { ...BOTH, pace: { ...PACE, extra: 0 } }, "extra"],
    ["an unknown leaf of hurry", { ...BOTH, hurry: { on: true, extra: 0 } }, "extra"],
    ["an unknown closing test", { ...BOTH, hurry: { on: true, closing: "ALL" } }, "hurry.closing"],
    ["a closing test that is not a string", { ...BOTH, hurry: { on: true, closing: true } }, "hurry.closing"],
    ["a closing test with the hurry off", { ...BOTH, hurry: { on: false, closing: "FREE" } }, "there is no hurry"],
    ["a switch that is not a boolean", { ...BOTH, pace: { ...PACE, on: 1 } }, "pace.on"],
    ["a look of 0", { ...BOTH, pace: { ...PACE, lookSeconds: 0 } }, "lookSeconds"],
    ["a rating sd of 0", { ...BOTH, pace: { ...PACE, ratingSd: 0 } }, "ratingSd"],
    ["a spread under 0", { ...BOTH, pace: { ...PACE, spreadSeconds: -0.1 } }, "spreadSeconds"],
    ["a ready time of 0", { ...BOTH, pace: { ...PACE, readySeconds: { ...READY, DEEP: 0 } } }, "readySeconds.DEEP"],
  ];
  it.each(malformed)("refuses %s", (_name, block, named) => {
    refused(withBlock(block), named);
  });
});

// ---- the functions -------------------------------------------------------------------------------

describe("timing: the pure functions", () => {
  const qbAt = (decisionMaking: number): PlayerState =>
    withQbRatings(buildScenario().state, { [ATTR.decisionMaking]: decisionMaking } as never).players["qb1"] as PlayerState;
  const look = (system: ReadSystem, delta: number, dm = 70): number => lookSecondsFor(BASE, PACE, qbAt(dm), system, delta);

  it("keeps the systems' 1:2:4 reads a tick and today's pressure floor", () => {
    expect(look("CONCEPT", 0)).toBeCloseTo(0.3);
    expect(look("HALF_FIELD", 0)).toBeCloseTo(0.6);
    expect(look("FULL_FIELD", 0)).toBeCloseTo(1.2);
    expect(look("CONCEPT", -1)).toBeCloseTo(0.6);
    expect(look("HALF_FIELD", -1)).toBeCloseTo(0.6);
    expect(look("FULL_FIELD", -2)).toBeCloseTo(1.2);
  });

  it("takes the real spread off a point of decisionMaking, the same in every system, with no extra reads and a floor of 0", () => {
    const beta = 0.1 / 10.9;
    for (const system of SYSTEMS) expect(look(system, 0, 70) - look(system, 0, 92)).toBeCloseTo(Math.min(look(system, 0), 22 * beta));
    expect(look("HALF_FIELD", 0, 54)).toBeCloseTo(0.6 + 16 * beta);
    expect(lookSecondsFor(BASE, { ...PACE, spreadSeconds: 1 }, qbAt(99), "CONCEPT", 0)).toBe(0);
  });

  it("carries a fraction of a look across a change of length", () => {
    const first = advanceLook(freshLook(1.7), 2, 0.6);
    expect(first).toEqual({ from: 2, done: expect.closeTo(0.5) as number });
    const done = advanceLook(first, 2.5, 1.2);
    expect(done.workDoneAt).toBeUndefined();
    expect(done.done).toBeCloseTo(0.5 + 0.5 / 1.2);
    expect(advanceLook(done, 3, 0.6)).toEqual({ from: 2.55, done: 1, workDoneAt: 2.55 });
    expect(advanceLook(freshLook(1.7), 2, 0.3).workDoneAt).toBe(2);
    expect(advanceLook(freshLook(2), 2, 0).workDoneAt).toBe(2);
  });

  it("grows the count by the first route's move and the progression's longer looks", () => {
    expect(countShift(BASE, PACE, "HALF_FIELD", 0.7)).toBeCloseTo(0.9);
    expect(countShift(BASE, PACE, "FULL_FIELD", 0)).toBeCloseTo(0.6);
    expect(countShift(BASE, PACE, "CONCEPT", 0)).toBeCloseTo(0.05);
    expect(readyShift(BASE, PACE, "QUICK", false)).toBeCloseTo(0.7);
    expect(readyShift(BASE, PACE, "DEEP", false)).toBeCloseTo(0.15);
    expect(readyShift(BASE, PACE, "QUICK", true)).toBe(0);
  });

  it("moves a route's openness curve whole when its decay moves with it", () => {
    const s = 0.7;
    const decay = BASE.route.decayStartsAtSeconds;
    for (const contest of ["TRAILING", "EVEN", "IN_FRONT"] as const) {
      for (let tick = 1; tick <= 5; tick += 0.5) {
        expect(opennessAt(BASE, 50, 1 + s, tick + s, contest, decay + s)).toBe(opennessAt(BASE, 50, 1, tick, contest));
        expect(settledOpennessAt(BASE, 50, 1 + s, tick + s, contest, decay + s)).toBe(settledOpennessAt(BASE, 50, 1, tick, contest));
      }
    }
    expect(routePhaseAt(BASE, 3.5, 1, 0, false, decay + s)).toBe("OPEN");
    expect(routePhaseAt(BASE, 3.5, 1, 0)).toBe("DECAYING");
  });

  it("counts a lead off the grid as the half-tick it starts", () => {
    expect([0.2, 0.5, 0.51].map((lead) => leadHalfTicks(BASE, lead))).toEqual([1, 1, 2]);
    expect(leadHalfTicks(BASE, 2 - 1.5)).toBe(1);
  });

  it("feels the nearest man inside the warning, and none past it", () => {
    const man = (rusher: string, etaTick: number) => ({ rusher: rusher as never, alignment: "EDGE" as const, wonAtTick: 0, etaTick, rollRef: "" });
    const within = BASE.arrival.pressureWithinSeconds;
    expect(feltClosing(BASE, [man("a", 2 + within + 0.1)], 2)).toBeUndefined();
    expect(feltClosing(BASE, [man("a", 2 + within), man("b", 2.5)], 2)?.rusher).toBe("b");
  });
});

// ---- the plays -----------------------------------------------------------------------------------

describe("timing: off identity and determinism", () => {
  const off = plays(BASE, 20);

  it("with both parts off moves nothing: the stream byte for byte", () => {
    plays(withBlock(NONE), 20).forEach((p, i) => expect(json(p.events)).toBe(json(off[i]!.events)));
  });

  it.each([
    ["pace", PART1],
    ["hurry", PART2],
    ["both", BOTH],
  ] as const)("same seed, same stream under %s, and the block states itself last", (_name, block) => {
    const first = plays(withBlock(block), 10);
    plays(withBlock(block), 10).forEach((p, i) => expect(json(p.events)).toBe(json(first[i]!.events)));
    for (const p of first) {
      const offense = startOf(p).offense;
      expect(Object.keys(offense).at(-1)).toBe("timing");
      expect(offense.timing).toMatchObject({ pace: block.pace.on, hurry: block.hurry.on });
      expect("countEndSeconds" in offense.timing!).toBe(block.pace.on);
    }
  });

  it("draws every die on its own label, once", () => {
    for (const block of [PART1, PART2, BOTH]) {
      for (const p of plays(withBlock(block), 20)) {
        const seen = labels(p);
        expect(new Set(seen).size, p.name).toBe(seen.length);
        expect(all(p, "THROW").length, p.name).toBeLessThanOrEqual(1);
      }
    }
  });

  it("leaves hurry alone its releases on the tick", () => {
    let thrown = 0;
    for (const p of plays(withBlock(PART2))) {
      const t = decisionSecondsOf(p);
      if (t === undefined) continue;
      thrown += 1;
      expect(t.d).toBeCloseTo(t.tick, 6);
    }
    expect(thrown).toBeGreaterThan(0);
  });
});

describe("timing: pace in play", () => {
  const on = plays(withBlock(PART1));
  const floor = BASE.pocket.cleanPocket!.dropFloor!;
  const firstRoute = (p: Played) => startOf(p).offense.routes.find((r) => r.receiver === startOf(p).offense.readOrder[0])!;

  it("decides inside the half second before the throw's tick, never before the floor", () => {
    let inside = 0;
    for (const p of on) {
      const t = decisionSecondsOf(p);
      if (t === undefined) continue;
      expect(t.d, p.name).toBeGreaterThan(t.tick - 0.5 - 1e-6);
      expect(t.d, p.name).toBeLessThanOrEqual(t.tick + 1e-6);
      expect(t.d, p.name).toBeGreaterThanOrEqual(floor[firstRoute(p).depthClass] - 1e-6);
      if (t.d < t.tick - 1e-6) inside += 1;
    }
    expect(inside).toBeGreaterThan(0);
  });

  it("releases a first read at its ready time plus the motion", () => {
    let seen = 0;
    for (const p of on) {
      const t = decisionSecondsOf(p);
      const reads = all(p, "QB_READ");
      const thrown = all(p, "THROW")[0];
      if (t === undefined || reads.length !== 1 || thrown === undefined) continue;
      if (String(thrown.payload.target) !== startOf(p).offense.readOrder[0]) continue;
      // A jam moves his ready time, and an anticipation is decided on the tick.
      const first = String(thrown.payload.target);
      if (all(p, "ROUTE_STATUS").some((r) => r.payload.phase === "JAMMED" && String(r.payload.receiver) === first)) continue;
      if (all(p, "CHECK").some((c) => c.payload.checkKind === "anticipation" && ["ON_TIME", "ANTICIPATED"].includes(c.payload.band ?? "") && c.payload.roll!.rngLabel.includes(`:${first}:`))) continue;
      // Only a throw the look itself caused: one at the normal bar (else the count or the pocket decides it, on the tick).
      if (reads[0]!.payload.effectiveOpenness < throwThresholdFor(BASE, p.system)) continue;
      const ready = READY[firstRoute(p).depthClass];
      expect(t.d, p.name).toBeCloseTo(Math.max(ready, floor[firstRoute(p).depthClass]), 6);
      seen += 1;
    }
    expect(seen).toBeGreaterThan(0);
  });

  it("lets two looks end in one tick, and reads a full-field passer off the even ticks", () => {
    const twice = on.filter((p) => p.system === "CONCEPT").some((p) => {
      const ticks = all(p, "QB_READ").map((r) => r.tick);
      return new Set(ticks).size < ticks.length;
    });
    expect(twice).toBe(true);
    expect(on.filter((p) => p.system === "FULL_FIELD").some((p) => all(p, "QB_READ").some((r) => !Number.isInteger(r.tick)))).toBe(true);
  });

  it("adds to each count what the step made longer, and a quick first read is due inside it", () => {
    for (const p of on) {
      const first = firstRoute(p);
      const [name, system] = p.name.split("/") as [string, ReadSystem];
      const s = scenario(PASS_FIXTURES.find(([n]) => n === name)![1], system)();
      const qb = s.state.players[startOf(p).offense.quarterback]!;
      const moved = readyShift(BASE, PACE, first.depthClass, first.airYards < 0);
      const count = startOf(p).offense.timing!.countEndSeconds!;
      expect(count, p.name).toBeCloseTo(timeBudgetSeconds(BASE, qb, system, { traitTerm: false }) + countShift(BASE, PACE, system, moved), 6);
      if (first.depthClass === "QUICK" && first.airYards >= 0) expect(count, p.name).toBeGreaterThanOrEqual(READY.QUICK);
    }
  });

  it("comes ready at the block's time, a screen at the doc's", () => {
    let screens = 0;
    let routes = 0;
    for (const p of on) {
      const jammed = new Set(all(p, "ROUTE_STATUS").filter((r) => r.payload.phase === "JAMMED").map((r) => String(r.payload.receiver)));
      for (const r of startOf(p).offense.routes) {
        const open = all(p, "ROUTE_STATUS").find((s) => String(s.payload.receiver) === r.receiver && s.payload.phase !== "DEVELOPING" && s.payload.phase !== "JAMMED");
        if (open === undefined || jammed.has(r.receiver) || open.payload.phase === "SCRAMBLE_DRILL") continue;
        const ready = r.airYards < 0 ? BASE.route.readySeconds[r.depthClass] : READY[r.depthClass];
        expect(open.tick, `${p.name} ${r.receiver}`).toBe(Math.ceil(ready * 2) / 2);
        if (r.airYards < 0) screens += 1;
        else routes += 1;
      }
    }
    expect(routes).toBeGreaterThan(0);
    expect(screens).toBeGreaterThanOrEqual(0);
  });

  it("leaves a screen's route and count where the doc has them", () => {
    const screened = (): Scenario => {
      const s = buildScenario();
      const first = s.calls.offense.readOrder![0];
      const routes = s.calls.offense.routes.map((r) => (r.receiver === first ? { ...r, depthClass: "QUICK" as const, airYards: -3 } : r));
      return { ...s, calls: { ...s.calls, offense: { ...s.calls.offense, routes } } };
    };
    const p: Played = { name: "screen", system: "HALF_FIELD", events: runPlay(withBlock(PART1), screened, "screen") };
    const s = screened();
    const qb = s.state.players[startOf(p).offense.quarterback]!;
    const system = s.calls.offense.readSystem;
    expect(startOf(p).offense.timing!.countEndSeconds).toBeCloseTo(
      timeBudgetSeconds(BASE, qb, system, { traitTerm: false }) + countShift(BASE, PACE, system, 0),
      6,
    );
    const first = startOf(p).offense.readOrder[0];
    const open = all(p, "ROUTE_STATUS").find((r) => String(r.payload.receiver) === first && r.payload.phase === "OPEN");
    expect(open?.tick).toBe(BASE.route.readySeconds.QUICK);
  });

  it("takes a look's time for the first read restarted by a clean move", () => {
    let restarted = 0;
    // On the tree without the places, whose clean pockets reach a move; a look made long so it cannot end in a tick.
    const long = withBlock({ pace: { ...PACE, lookSeconds: 1.5 }, hurry: { on: false } }, CONED_TREE);
    for (const p of plays(long, 100)) {
      if (p.system !== "HALF_FIELD") continue;
      const move = all(p, "CHECK").find((c) => c.payload.roll?.rngLabel.endsWith(":clean"));
      if (move === undefined || !all(p, "QB_DECISION").some((d) => d.tick === move.tick && d.payload.choice === "STEP_UP")) continue;
      const next = all(p, "QB_READ").find((r) => r.tick > move.tick && r.payload.varianceRoll.rngLabel.includes(":r"));
      if (next === undefined) continue;
      // Restarted, the look is about 1.5 s: it cannot end on the tick after the move.
      expect(next.tick, p.name).toBeGreaterThan(move.tick + 0.5);
      restarted += 1;
    }
    expect(restarted).toBeGreaterThan(0);
  });

  it("goes to the outlet when the count runs short, and throws it at the checkdown's bar and no lower", () => {
    let thrown = 0;
    let passed = 0;
    for (const p of on) {
      const short = all(p, "QB_READ").filter((r) => r.payload.varianceRoll.rngLabel.includes("checkdown-short"));
      expect(short.length).toBeLessThanOrEqual(1);
      const look = short[0];
      if (look === undefined) continue;
      const decision = all(p, "QB_DECISION").find((d) => d.tick === look.tick && d.payload.choice === "CHECKDOWN" && d.payload.target === look.payload.target);
      if (look.payload.effectiveOpenness >= BASE.qb.checkdown.threshold) {
        expect(decision, p.name).toBeDefined();
        thrown += 1;
      } else {
        expect(decision, p.name).toBeUndefined();
        passed += 1;
      }
    }
    expect(thrown).toBeGreaterThan(0);
    expect(passed).toBeGreaterThan(0);
  });

  it("reads the race against the decision: ARRIVAL at or before it, THROWING after it and by the release", () => {
    let throwing = 0;
    let early = 0;
    for (const p of [...on, ...plays(withBlock(BOTH))]) {
      const t = decisionSecondsOf(p);
      if (t === undefined) continue;
      for (const hit of all(p, "QB_HIT")) {
        if (hit.tick !== t.tick) continue;
        if (hit.payload.phase === "THROWING") {
          expect(hit.payload.contactSeconds, p.name).toBeGreaterThan(t.d - 1e-3);
          expect(Math.round(hit.payload.contactSeconds * 1000), p.name).toBeLessThanOrEqual(Math.round(t.release * 1000));
          throwing += 1;
          if (t.d < t.tick - 1e-6) early += 1;
        }
        if (hit.payload.phase === "ARRIVAL" && t.d < t.tick - 1e-6 && hit.payload.rollRef === undefined) {
          expect(hit.payload.contactSeconds, p.name).toBeLessThanOrEqual(t.d + 1e-3);
        }
      }
    }
    expect(throwing).toBeGreaterThan(0);
    // THROWING hits on a release decided inside the tick.
    expect(early).toBeGreaterThan(0);
  });
});

describe("timing: the hurried throw", () => {
  const on = plays(withBlock(PART2), 120);
  const floor = BASE.pocket.cleanPocket!.dropFloor!;
  const hurried = on.flatMap((p) => {
    const die = all(p, "CHECK").find((c) => c.payload.roll?.rngLabel.includes("hurry:decision"));
    return die === undefined ? [] : [{ p, tick: die.tick, die }];
  });

  it("is thrown, on the same tick, with a man at the bar", () => {
    expect(hurried.length).toBeGreaterThan(0);
    for (const { p, tick } of hurried) {
      const decision = all(p, "QB_DECISION").find((d) => d.tick === tick && (d.payload.choice === "THROW" || d.payload.choice === "CHECKDOWN"));
      expect(decision, p.name).toBeDefined();
      const read = all(p, "QB_READ").filter((r) => r.payload.target === decision!.payload.target).at(-1)!;
      expect(read.payload.effectiveOpenness, p.name).toBeGreaterThanOrEqual(BASE.pocket.cleanPocket!.expiryBar);
    }
  });

  it("never comes before the floor nor with a man already on him", () => {
    for (const { p, tick } of hurried) {
      const first = startOf(p).offense.routes.find((r) => r.receiver === startOf(p).offense.readOrder[0])!;
      if (first.airYards >= 0) expect(tick, p.name).toBeGreaterThanOrEqual(floor[first.depthClass]);
      const arrived = all(p, "RUSH_THREAT").filter((t) => t.payload.state === "ARRIVED" && t.tick <= tick);
      const contests = all(p, "CHECK").filter((c) => c.payload.checkKind === "arrival_contest" && c.tick === tick);
      expect(contests, p.name).toHaveLength(0);
      // A man who arrived earlier was shed (DELAYED since), never still on him.
      for (const a of arrived) expect(a.tick, p.name).toBeLessThan(tick);
    }
  });

  it("folds the alarms of its tick: no alarm is picked on it", () => {
    for (const { p, tick } of hurried) {
      expect(all(p, "CHECK").filter((c) => c.tick === tick && c.payload.roll?.rngLabel.endsWith(":alarm")), p.name).toHaveLength(0);
    }
  });

  it("charges a hurried throw on a CLEAN tick the PRESSURE row", () => {
    // A man felt inside the warning publishes PRESSURE, so CLEAN takes an alarm for one farther out: the tree
    // without the places, every won rep's travel 1.5 s longer.
    const travel = CONED_TREE.arrival.travelSecondsByAlignmentAndMove;
    const slow = {
      ...CONED_TREE,
      arrival: {
        ...CONED_TREE.arrival,
        travelSecondsByAlignmentAndMove: Object.fromEntries(
          Object.entries(travel).map(([a, moves]) => [a, Object.fromEntries(Object.entries(moves).map(([m, v]) => [m, (v as number) + 1.5]))]),
        ),
      },
    } as unknown as Tunables;
    let clean = 0;
    for (const p of plays(withBlock(PART2, slow), 120)) {
      const die = all(p, "CHECK").find((c) => c.payload.roll?.rngLabel.includes("hurry:decision"));
      if (die === undefined) continue;
      const tick = die.tick;
      const status = all(p, "POCKET_STATUS").filter((s) => s.tick === tick).at(-1);
      if (status?.payload.status !== "CLEAN") continue;
      if (all(p, "QB_HIT").some((h) => h.tick === tick)) continue;
      const accuracy = all(p, "CHECK").find((c) => c.payload.checkKind === "accuracy")!;
      expect(accuracy.payload.roll!.modifiers.some((m) => m.value === BASE.pocket.accuracyModifier.PRESSURE), p.name).toBe(true);
      clean += 1;
    }
    expect(clean).toBeGreaterThan(0);
  });

  it("picks among today's responses on a felt tick that neither forced nor alarmed him, HOLD among them", () => {
    const off = plays(BASE, 120);
    let extra = 0;
    let held = 0;
    on.forEach((p, i) => {
      const moved = (q: Played) => all(q, "CHECK").filter((c) => c.payload.checkKind === "pocket_movement" && c.payload.roll?.rngLabel.endsWith(":movement"));
      const before = new Set(moved(off[i]!).map((c) => c.payload.roll!.rngLabel));
      for (const c of moved(p)) {
        if (before.has(c.payload.roll!.rngLabel)) continue;
        extra += 1;
        if (all(p, "QB_DECISION").some((d) => d.tick === c.tick && d.payload.choice === "HOLD")) held += 1;
      }
    });
    expect(extra).toBeGreaterThan(0);
    expect(held).toBeGreaterThan(0);
  });
});

describe("timing: the narrowed hurry (closing FREE)", () => {
  const today = plays(withBlock(PART2), 120);
  const narrowed = plays(withBlock(FREE_ONLY), 120);
  const off = plays(BASE, 120);
  const hurryDie = (p: Played) => all(p, "CHECK").find((c) => c.payload.roll?.rngLabel.includes("hurry:decision"));
  /** A registered threat is published: none by `tick` means only a man in his block can have been close. */
  const freeManBy = (p: Played, tick: number): boolean => all(p, "RUSH_THREAT").some((t) => t.tick <= tick);
  const movements = (p: Played) =>
    all(p, "CHECK").filter((c) => c.payload.checkKind === "pocket_movement" && c.payload.roll?.rngLabel.endsWith(":movement"));
  const extraPicks = (p: Played, i: number) => {
    const before = new Set(movements(off[i]!).map((c) => c.payload.roll!.rngLabel));
    return movements(p).filter((c) => !before.has(c.payload.roll!.rngLabel));
  };

  it("states itself only with the leaf, after `hurry`", () => {
    expect(Object.keys(startOf(today[0]!).offense.timing!)).toEqual(["pace", "hurry"]);
    expect(Object.keys(startOf(narrowed[0]!).offense.timing!)).toEqual(["pace", "hurry", "hurryClosing"]);
    const both = plays(withBlock(BOTH_FREE), 1)[0]!;
    expect(Object.keys(startOf(both).offense).at(-1)).toBe("timing");
    expect(Object.keys(startOf(both).offense.timing!)).toEqual(["pace", "hurry", "hurryClosing", "countEndSeconds", "lookSeconds", "readySeconds"]);
    expect(startOf(both).offense.timing).toMatchObject({ hurryClosing: "FREE" });
    expect(Object.keys(startOf(plays(withBlock(BOTH), 1)[0]!).offense.timing!)).not.toContain("hurryClosing");
  });

  it("is not set off by a man still in his block: no hurry fork and no hurried pick", () => {
    let thrown = 0;
    let picked = 0;
    today.forEach((p, i) => {
      const die = hurryDie(p);
      if (die !== undefined && !freeManBy(p, die.tick)) {
        expect(labels(narrowed[i]!).filter((l) => l.includes(`t${die.tick.toFixed(1)}:hurry:`)), p.name).toHaveLength(0);
        thrown += 1;
      }
      for (const c of extraPicks(p, i)) {
        if (freeManBy(p, c.tick)) continue;
        expect(extraPicks(narrowed[i]!, i).some((n) => n.tick === c.tick), p.name).toBe(false);
        picked += 1;
      }
    });
    expect(thrown).toBeGreaterThan(0);
    expect(picked).toBeGreaterThan(0);
    for (const p of narrowed) {
      const die = hurryDie(p);
      if (die !== undefined) expect(freeManBy(p, die.tick), p.name).toBe(true);
    }
    narrowed.forEach((p, i) => {
      for (const c of extraPicks(p, i)) expect(freeManBy(p, c.tick), p.name).toBe(true);
    });
  });

  it("is still set off by a free man: the hurried throw and the hurried pick", () => {
    expect(narrowed.filter((p) => hurryDie(p) !== undefined).length).toBeGreaterThan(0);
    expect(narrowed.flatMap((p, i) => extraPicks(p, i)).length).toBeGreaterThan(0);
  });

  it("is today's hurry where nobody is felt in his block, alarms due included: only the payload key differs", () => {
    const unfelt = plays(withBlock(PART2, CONED_TREE), 60);
    let hurriedPlays = 0;
    plays(withBlock(FREE_ONLY, CONED_TREE), 60).forEach((p, i) => {
      expect(json(p.events).replace(',"hurryClosing":"FREE"', ""), p.name).toBe(json(unfelt[i]!.events));
      if (hurryDie(p) !== undefined) hurriedPlays += 1;
    });
    expect(hurriedPlays).toBeGreaterThan(0);
  });

  it("keeps the alarm-due path: an alarm due still hurries him on a CLEAN tick, and is folded into the throw", () => {
    const travel = CONED_TREE.arrival.travelSecondsByAlignmentAndMove;
    const slow = {
      ...CONED_TREE,
      arrival: {
        ...CONED_TREE.arrival,
        travelSecondsByAlignmentAndMove: Object.fromEntries(
          Object.entries(travel).map(([a, moves]) => [a, Object.fromEntries(Object.entries(moves).map(([m, v]) => [m, (v as number) + 1.5]))]),
        ),
      },
    } as unknown as Tunables;
    let clean = 0;
    for (const p of plays(withBlock(FREE_ONLY, slow), 120)) {
      const die = hurryDie(p);
      if (die === undefined) continue;
      expect(all(p, "CHECK").filter((c) => c.tick === die.tick && c.payload.roll?.rngLabel.endsWith(":alarm")), p.name).toHaveLength(0);
      const status = all(p, "POCKET_STATUS").filter((s) => s.tick === die.tick).at(-1);
      if (status?.payload.status === "CLEAN") clean += 1;
    }
    expect(clean).toBeGreaterThan(0);
  });

  it("is deterministic and draws every die on its own label", () => {
    const again = plays(withBlock(FREE_ONLY), 120);
    narrowed.forEach((p, i) => {
      expect(json(again[i]!.events)).toBe(json(p.events));
      const seen = labels(p);
      expect(new Set(seen).size, p.name).toBe(seen.length);
    });
  });
});
