/**
 * ADR-089 M.25 R74, the throwing-window step (`pocket.window`): the block's refusals, its three parts each
 * alone (the read without §8.4's term; the term in the passing lane and the contested catch; the sticks'
 * discount on third and fourth down), and what it must not move: the dice, and every stream without it.
 */
import { describe, expect, it } from "vitest";
import { createRng } from "@ff/contracts";
import type { MatchEvent, MatchEventEnvelope, PlayerState } from "@ff/contracts";
import { ATTR } from "../src/attrs.js";
import { renderPlay } from "../src/debug/renderPlay.js";
import { simulateGame } from "../src/game/simulateGame.js";
import { resolveCatch } from "../src/resolve/catchResolution.js";
import { TIGHT_WINDOW_ATTRS, resolveQbRead, sticksDiscountFor, windowContestModifiers, windowModifierFor } from "../src/resolve/qbRead.js";
import { resolvePassingLane, resolveAccuracy } from "../src/resolve/throwExecution.js";
import { PocketRulesError, playsLegacyRules, playsTodaysLine, pocketRulesUnder } from "../src/sim/pocketRules.js";
import { simulateRunPlay } from "../src/sim/runPlay.js";
import { DEFAULT_TUNABLES } from "../src/tunables.js";
import type { Tunables, WindowTunables } from "../src/tunables.js";
import { buildRunScenario, buildScenario } from "./fixtures.js";
import type { Scenario } from "./fixtures.js";
import { buildGameFixture } from "./gameFixtures.js";
import { placesTree, runPlay } from "./placesFixtures.js";
import { PASS_FIXTURES } from "./pocketTunables.js";
import { GRANTED_S7_L, withQbRatings } from "./step7Fixtures.js";

const BASE: Tunables = placesTree(["pressure", "push", "giveGround"]);

const ALL: WindowTunables = Object.freeze({
  read: Object.freeze({ windowTerm: false }),
  contest: Object.freeze({ windowTerm: true, tightLine: 50 }),
  sticks: Object.freeze({ on: true, perYard: 2, cap: 20 }),
});
/** Every part off: today's read, today's contests. */
const NONE: WindowTunables = Object.freeze({
  read: Object.freeze({ windowTerm: true }),
  contest: Object.freeze({ windowTerm: false, tightLine: 50 }),
  sticks: Object.freeze({ on: false, perYard: 2, cap: 20 }),
});
const PART1: WindowTunables = { ...NONE, read: ALL.read };
const PART2: WindowTunables = { ...NONE, contest: ALL.contest };
const PART3: WindowTunables = { ...NONE, sticks: ALL.sticks };
const PARTS12: WindowTunables = { ...NONE, read: ALL.read, contest: ALL.contest };

const withBlock = (block: unknown, base: Tunables = BASE): Tunables => ({ ...base, pocket: { ...base.pocket, window: block } }) as unknown as Tunables;

/** A strong arm, so every part of the term is worth something. */
const RATINGS = { [ATTR.accuracy]: 96, [ATTR.armStrength]: 94, [ATTR.touch]: 92 };

interface Situation {
  readonly down: number;
  readonly distance: number;
  readonly ballOn?: number;
}
const THIRD_LONG: Situation = { down: 3, distance: 15 };

const situated = (build: () => Scenario, situation: Situation) => (): Scenario => {
  const s = build();
  return { ...s, state: { ...withQbRatings(s.state, RATINGS), ...situation } };
};

function plays(tunables: Tunables, situation: Situation = THIRD_LONG, seeds = 60): (readonly MatchEventEnvelope[])[] {
  return PASS_FIXTURES.flatMap(([name, build]) =>
    Array.from({ length: seeds }, (_, i) => runPlay(tunables, situated(build, situation), `w-${name}-${String(i)}`)),
  );
}

type Check = Extract<MatchEvent, { type: "CHECK" }>["payload"];
type Read = Extract<MatchEvent, { type: "QB_READ" }>["payload"];
const checks = (events: readonly MatchEventEnvelope[]): Check[] => events.flatMap((e) => (e.event.type === "CHECK" ? [e.event.payload] : []));
const reads = (events: readonly MatchEventEnvelope[]): Read[] => events.flatMap((e) => (e.event.type === "QB_READ" ? [e.event.payload] : []));
const bare = (events: readonly MatchEventEnvelope[]): string => JSON.stringify(events, (key, value: unknown) => (key === "window" ? undefined : value));

interface StartOffense {
  readonly routes: readonly { readonly receiver: string; readonly airYards: number }[];
  readonly quarterback: string;
  readonly window?: unknown;
}
const offenseOf = (events: readonly MatchEventEnvelope[]): StartOffense =>
  (events.find((e) => e.event.type === "PLAY_START")!.event.payload as { offense: StartOffense }).offense;

// ---- the gate ------------------------------------------------------------------------------------

describe("window: the block's gate", () => {
  const refused = (tree: Tunables, named: string | RegExp): void => {
    expect(() => pocketRulesUnder(tree, GRANTED_S7_L)).toThrow(PocketRulesError);
    expect(() => pocketRulesUnder(tree, GRANTED_S7_L)).toThrow(named);
  };

  it("is taken on the pocket tree, each part alone, and carried by no default tree", () => {
    for (const block of [NONE, PART1, PART2, PARTS12, ALL]) expect(() => pocketRulesUnder(withBlock(block), GRANTED_S7_L)).not.toThrow();
    expect("window" in DEFAULT_TUNABLES.pocket).toBe(false);
    expect("window" in BASE.pocket).toBe(false);
  });

  it("is refused under legacy, without the block clock or without the rules stamp", () => {
    const legacy = withBlock(ALL, DEFAULT_TUNABLES);
    expect(playsLegacyRules(legacy)).toBe(false);
    expect(playsTodaysLine(legacy)).toBe(false);
    refused(legacy, /pocket\.window\) without a block clock/);
    refused(withBlock(ALL, { ...BASE, passRush: { ...BASE.passRush, repClock: undefined } } as unknown as Tunables), /block clock|passRush\.repClock/);
    refused(withBlock(ALL, { ...BASE, engineRules: undefined } as unknown as Tunables), /stamp|engineRules/);
    const f = buildGameFixture({ seed: "w-refusal" });
    expect(() => simulateGame(f.state, f.inputs, f.seed, legacy)).toThrow(/pocket\.window/);
    const run = buildRunScenario();
    expect(() => simulateRunPlay(run.state, run.calls, "w-refusal", legacy)).toThrow(/pocket\.window/);
  });

  const without = (block: object, key: string): object => Object.fromEntries(Object.entries(block).filter(([k]) => k !== key));
  const malformed: (readonly [string, unknown, string])[] = [
    ["not an object", 1, "must be an object"],
    ["an unknown key", { ...ALL, clock: {} }, "clock"],
    ...(["read", "contest", "sticks"] as const).map((k) => [`no ${k}`, without(ALL, k), k] as const),
    ...(["read", "contest", "sticks"] as const).flatMap((part) =>
      Object.keys(ALL[part]).map((leaf) => [`no ${part}.${leaf}`, { ...ALL, [part]: without(ALL[part], leaf) }, `${part}.${leaf}`] as const),
    ),
    ...(["read", "contest", "sticks"] as const).map((part) => [`an unknown leaf of ${part}`, { ...ALL, [part]: { ...ALL[part], extra: 0 } }, "extra"] as const),
    ["a read switch that is not a boolean", { ...ALL, read: { windowTerm: 0 } }, "read.windowTerm"],
    ["a line that is not finite", { ...ALL, contest: { windowTerm: true, tightLine: Number.NaN } }, "contest.tightLine"],
    ["a penalty under 0", { ...ALL, sticks: { on: true, perYard: -1, cap: 20 } }, "sticks.perYard"],
    ["a cap under 0", { ...ALL, sticks: { on: true, perYard: 2, cap: -1 } }, "sticks.cap"],
    ["a cap that is not whole", { ...ALL, sticks: { on: true, perYard: 2, cap: 2.5 } }, "sticks.cap"],
  ];
  it.each(malformed)("refuses %s", (_name, block, named) => {
    refused(withBlock(block), named);
  });
});

// ---- the functions -------------------------------------------------------------------------------

describe("window: part 1, the read", () => {
  const qb = withQbRatings(buildScenario().state, RATINGS).players["qb1"] as PlayerState;

  it("adds no term below the tight line, on the same die, and tests only what it reads", () => {
    let tight = 0;
    for (let i = 0; i < 200; i += 1) {
      const actual = i % 101;
      const before = resolveQbRead(BASE, qb, actual, createRng(`r${String(i)}`));
      const after = resolveQbRead(withBlock(PART1), qb, actual, createRng(`r${String(i)}`));
      expect(after.varianceRoll).toEqual(before.varianceRoll);
      expect(after.perceivedOpenness).toBe(before.perceivedOpenness);
      expect(after.windowModifier).toBe(0);
      expect(after.effectiveOpenness).toBe(after.perceivedOpenness);
      expect(after.testsAttrs).toEqual([ATTR.awareness]);
      if (before.windowModifier !== 0) tight += 1;
    }
    expect(tight).toBeGreaterThan(0);
  });

  it("takes the sticks' discount off the effective openness only", () => {
    const plain = resolveQbRead(BASE, qb, 45, createRng("s"));
    const short = resolveQbRead(BASE, qb, 45, createRng("s"), [], 14);
    expect(short.openBeforeSticks).toBe(plain.effectiveOpenness);
    expect(short.effectiveOpenness).toBe(plain.effectiveOpenness - 14);
    expect(short.testsAttrs).toEqual(plain.testsAttrs);
    expect(resolveQbRead(BASE, qb, 0, createRng("s"), [], 20).effectiveOpenness).toBeGreaterThanOrEqual(0);
  });
});

describe("window: part 3, the discount", () => {
  it.each([
    ["first down", 1, 15, 2, 0],
    ["second down", 2, 15, 2, 0],
    ["third down, five short", 3, 10, 5, 10],
    ["fourth down, one short", 4, 3, 2, 2],
    ["at the sticks", 3, 10, 10, 0],
    ["past them", 3, 10, 14, 0],
    ["the cap", 3, 25, 2, 20],
    ["behind the line", 3, 4, -3, 14],
  ] as const)("%s", (_name, down, line, airYards, discount) => {
    expect(sticksDiscountFor(ALL.sticks, down, line, airYards)).toBe(discount);
    expect(sticksDiscountFor(NONE.sticks, down, line, airYards)).toBe(0);
    expect(sticksDiscountFor(undefined, down, line, airYards)).toBe(0);
  });
});

describe("window: part 2, the two contests", () => {
  const s = buildScenario();
  const state = withQbRatings(s.state, RATINGS);
  const player = (id: string): PlayerState => state.players[id]!;
  const qb = player("qb1");
  const term = windowContestModifiers(BASE, qb);

  it("is the read's term, one modifier a rating, against the defender", () => {
    expect(term.map((m) => m.attr)).toEqual(TIGHT_WINDOW_ATTRS);
    expect(term.reduce((sum, m) => sum + m.value, 0)).toBe(-windowModifierFor(BASE, qb));
    expect(term.every((m) => m.source.startsWith("QB "))).toBe(true);
  });

  it("takes it off the lane defender's roll and names the three ratings", () => {
    for (let i = 0; i < 40; i += 1) {
      const args = { tunables: BASE, defender: player("cb1"), quarterback: qb, throwType: "BULLET" as const, contestPosition: "EVEN" as const };
      const plain = resolvePassingLane({ ...args, throwRng: createRng(`l${String(i)}`) });
      const tight = resolvePassingLane({ ...args, throwRng: createRng(`l${String(i)}`), throwerWindow: term });
      expect(tight.roll.raw).toBe(plain.roll.raw);
      expect(tight.margin).toBe(plain.margin - windowModifierFor(BASE, qb));
      expect(tight.check.actors).toEqual(plain.check.actors);
      expect(plain.check.testsAttrs).toEqual([ATTR.reaction, ATTR.ballSkills]);
      expect(tight.check.testsAttrs).toEqual([ATTR.reaction, ATTR.ballSkills, ...TIGHT_WINDOW_ATTRS]);
    }
  });

  it("appends the passer to a contested catch and leaves a routine one alone", () => {
    const accuracy = resolveAccuracy({
      tunables: BASE, qb, airYards: 10, throwType: "BULLET", accuracyPenalty: { label: "clean", value: 0 },
      armShortfall: false, chemistryLevel: 50, throwRng: createRng("acc"),
    }).bandEffects;
    const args = { tunables: BASE, receiver: player("wr1"), defender: player("cb1"), accuracy, contestPosition: "EVEN" as const };
    const throwerWindow = { thrower: qb.bio.id, modifiers: term };
    const plain = resolveCatch({ ...args, catchType: "CONTESTED", catchRng: createRng("c") });
    const tight = resolveCatch({ ...args, catchType: "CONTESTED", catchRng: createRng("c"), throwerWindow });
    expect(tight.check.actors).toEqual([...plain.check.actors, qb.bio.id]);
    expect(tight.check.actors.slice(0, 2)).toEqual([args.receiver.bio.id, args.defender.bio.id]);
    expect(tight.roll).toEqual(plain.roll);
    expect(tight.margin).toBe(plain.margin + windowModifierFor(BASE, qb));
    expect(tight.check.testsAttrs).toEqual([...plain.check.testsAttrs, ...TIGHT_WINDOW_ATTRS]);
    const routine = resolveCatch({ ...args, catchType: "ROUTINE", catchRng: createRng("c") });
    expect(resolveCatch({ ...args, catchType: "ROUTINE", catchRng: createRng("c"), throwerWindow })).toEqual(routine);
  });
});

// ---- the plays -----------------------------------------------------------------------------------

describe("window: on plays", () => {
  const off = plays(BASE);
  const part1 = plays(withBlock(PART1));
  const part2 = plays(withBlock(PART2));
  const part3 = plays(withBlock(PART3));
  const all = plays(withBlock(ALL));

  it("with every part off moves nothing but the stated block", () => {
    const none = plays(withBlock(NONE));
    none.forEach((p, i) => {
      expect(bare(p)).toBe(bare(off[i]!));
      expect(offenseOf(p).window).toEqual({ readTerm: true });
      expect("window" in offenseOf(off[i]!)).toBe(false);
    });
    expect(offenseOf(all[0]!).window).toEqual({ readTerm: false, contestTightLine: 50, sticks: { lineToGain: 15, perYard: 2, cap: 20 } });
  });

  it("draws no new die and rolls none differently", () => {
    for (const on of [part1, part2, part3, all]) {
      on.forEach((p, i) => {
        const before = new Map(checks(off[i]!).map((c) => [c.roll!.rngLabel, c.roll!.raw]));
        for (const c of checks(p)) {
          const raw = before.get(c.roll!.rngLabel);
          if (raw !== undefined) expect(c.roll!.raw).toBe(raw);
        }
        const readsBefore = new Map(reads(off[i]!).map((r) => [r.varianceRoll.rngLabel, r.varianceRoll.raw]));
        for (const r of reads(p)) {
          const raw = readsBefore.get(r.varianceRoll.rngLabel);
          if (raw !== undefined) expect(r.varianceRoll.raw).toBe(raw);
        }
      });
    }
  });

  it("part 1 alone: no read has a term, and no contest changes its ratings", () => {
    for (const p of part1) {
      for (const r of reads(p)) {
        expect(r.effectiveOpenness).toBe(r.perceivedOpenness);
        expect(r.testsAttrs).toEqual([ATTR.awareness]);
      }
      for (const c of checks(p)) {
        if (c.checkKind === "passing_lane" || c.checkKind === "contested_catch") expect(c.testsAttrs).not.toContain(ATTR.touch);
        if (c.checkKind === "contested_catch") expect(c.actors).toHaveLength(2);
      }
    }
  });

  it("part 2 alone: the term is in a contest exactly when the ball arrives below the line", () => {
    let tight = 0;
    let wide = 0;
    let lanes = 0;
    for (const p of part2) {
      const arrived = p.flatMap((e) => (e.event.type === "CATCH_RESOLUTION" ? [e.event.payload] : []))[0];
      for (const c of checks(p)) {
        if (c.checkKind !== "passing_lane" && c.checkKind !== "contested_catch") continue;
        const applied = c.testsAttrs.includes(ATTR.touch);
        if (c.checkKind === "contested_catch") {
          expect(c.actors.length).toBe(applied ? 3 : 2);
          if (applied) expect(String(c.actors[2])).toBe(String(offenseOf(p).quarterback));
        } else if (applied) lanes += 1;
        if (arrived === undefined) continue;
        expect(applied).toBe(arrived.openness < 50);
        if (applied) tight += 1;
        else wide += 1;
      }
    }
    expect(tight).toBeGreaterThan(0);
    expect(wide).toBeGreaterThan(0);
    expect(lanes).toBeGreaterThan(0);
  });

  it("part 2 alone leaves every read as it was up to the throw", () => {
    part2.forEach((p, i) => expect(reads(p)).toEqual(reads(off[i]!)));
  });

  it("part 3 alone: the read publishes the discounted value on third down", () => {
    let discounted = 0;
    part3.forEach((p, i) => {
      // The first read comes before anything it could change.
      const before = reads(off[i]!)[0];
      const after = reads(p)[0];
      if (before === undefined || after === undefined) return;
      const route = offenseOf(p).routes.find((r) => r.receiver === String(after.target))!;
      const discount = sticksDiscountFor(ALL.sticks, 3, 15, route.airYards);
      expect(after.perceivedOpenness).toBe(before.perceivedOpenness);
      expect(after.effectiveOpenness).toBe(Math.max(0, before.effectiveOpenness - discount));
      if (discount > 0) discounted += 1;
    });
    expect(discounted).toBeGreaterThan(0);
  });

  it("part 3 does nothing on first and second down", () => {
    for (const down of [1, 2]) {
      const before = plays(BASE, { down, distance: 15 }, 15);
      plays(withBlock(PART3), { down, distance: 15 }, 15).forEach((p, i) => expect(bare(p)).toBe(bare(before[i]!)));
    }
  });

  it("measures from the goal line on goal-to-go", () => {
    const goal = plays(withBlock(PART3), { down: 3, distance: 15, ballOn: 96 }, 5);
    for (const p of goal) expect(offenseOf(p).window).toMatchObject({ sticks: { lineToGain: 4 } });
  });

  it("names the sticks apart from the window term, and speaks of no window under part 1", () => {
    const text = (streams: (readonly MatchEventEnvelope[])[]): string =>
      streams.slice(0, 120).map((p) => renderPlay(p, (id) => String(id))).join("\n");
    expect(text(off)).toContain("(window modifier +");
    expect(text(part3)).toContain("short of the sticks -");
    expect(text(part1)).not.toContain("tight-window adjustment");
    expect(text(part1)).not.toContain("window modifier");
    expect(text(all)).not.toContain("window modifier");
  });

  it("is deterministic", () => {
    const again = plays(withBlock(ALL), THIRD_LONG, 10);
    plays(withBlock(ALL), THIRD_LONG, 10).forEach((p, i) => expect(JSON.stringify(p)).toBe(JSON.stringify(again[i]!)));
  });
});
