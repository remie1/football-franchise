/**
 * ADR-089 §4.10, step 9: the spare blocker's help (`pocket.protection.help`; `sim/help.ts`): the rule, what a
 * helped rep's margin is, the block's refusals, and what the block must not move (the dice, the pickups, the
 * free men, and every stream without it).
 */
import { describe, expect, it, vi } from "vitest";
import { createRng, playerId } from "@ff/contracts";
import type { MatchEvent, MatchEventEnvelope, PlayerState } from "@ff/contracts";
import { ATTR } from "../src/attrs.js";
import { simulateGame } from "../src/game/simulateGame.js";
import { resolvePassRushTick } from "../src/resolve/passRush.js";
import { assignHelp, helpApplies, helpedRepMargin } from "../src/sim/help.js";
import type { HelpedCandidate, Spare } from "../src/sim/help.js";
import { PocketRulesError, playsLegacyRules, playsTodaysLine, pocketRulesUnder } from "../src/sim/pocketRules.js";
import { simulateRunPlay } from "../src/sim/runPlay.js";
import { DEFAULT_TUNABLES } from "../src/tunables.js";
import type { ProtectionHelpTunables, Tunables } from "../src/tunables.js";
import type { PlayCalls, RunSide } from "../src/types.js";
import { buildRunScenario, buildScenario, makePlayer } from "./fixtures.js";
import type { Scenario } from "./fixtures.js";
import { buildGameFixture } from "./gameFixtures.js";
import { placesTree } from "./placesFixtures.js";
import { pictureWithBlockersFor } from "./snapFixtures.js";
import { GRANTED_S7_L, playS7L, withDeclaredAlignments } from "./step7Fixtures.js";

/** What §4.0's card was handed for each won rep, read off a seam that passes everything through. */
const cardReads = vi.hoisted(() => [] as { move: string; repMargin: number | undefined }[]);
vi.mock("../src/resolve/approach.js", async (original) => {
  const actual = await original<typeof import("../src/resolve/approach.js")>();
  return {
    ...actual,
    threatApproachOf: (...args: Parameters<typeof actual.threatApproachOf>) => {
      if (args[0].origin === "WON_REP") cardReads.push({ move: args[0].move, repMargin: args[0].repMargin });
      return actual.threatApproachOf(...args);
    },
  };
});

const BASE: Tunables = placesTree(["pressure", "push", "giveGround"]);
const HELP: ProtectionHelpTunables = Object.freeze({ scope: "EVERY_SPARE", maxProtectMinBlockers: 7, divisor: 2 });
const withBlock = (block: unknown, base: Tunables = BASE): Tunables => ({ ...base, pocket: { ...base.pocket, protection: block } }) as unknown as Tunables;
const withHelp = (over: Partial<ProtectionHelpTunables> = {}): Tunables => withBlock({ help: { ...HELP, ...over } });

// ---- the rule ------------------------------------------------------------------------------------

const spare = (id: string, position: Spare["position"], x: number): Spare => ({ id: playerId(id), position, x });
const rusher = (id: string, alignment: HelpedCandidate["alignment"], x: number): HelpedCandidate => ({ id: playerId(id), alignment, x });
const pairs = (spares: readonly Spare[], rushers: readonly HelpedCandidate[]): string[] =>
  assignHelp(spares, rushers).map((h) => `${h.helper}>${h.rusher}`);

const FRONT = [rusher("le", "EDGE", -5), rusher("lt", "INTERIOR", -1), rusher("rt", "INTERIOR", 2), rusher("re", "EDGE", 5)];
const SPARES = [spare("c", "C", 0), spare("rb", "RB", -1), spare("fb", "FB", 1.5)];

describe("9 the helper rule", () => {
  it("gives a lineman the nearest interior man and a back the nearest edge man, in the rush's order", () => {
    expect(pairs(SPARES, FRONT)).toEqual(["rb>le", "c>lt", "fb>re"]);
  });

  it("gives one helper a rusher and one rusher a helper", () => {
    const out = assignHelp([...SPARES, spare("te", "TE", 6), spare("rg", "RG", 1)], FRONT);
    expect(new Set(out.map((h) => h.helper)).size).toBe(out.length);
    expect(new Set(out.map((h) => h.rusher)).size).toBe(out.length);
    expect(out).toHaveLength(4);
  });

  it("breaks a tie by the spare's place in the pool, then the rusher's in the rush", () => {
    const two = [rusher("a", "INTERIOR", -1), rusher("b", "INTERIOR", 1)];
    expect(pairs([spare("c", "C", 0)], two)).toEqual(["c>a"]);
    expect(pairs([spare("g1", "LG", 0), spare("g2", "RG", 0)], [two[0]!])).toEqual(["g1>a"]);
  });

  it("never sends a lineman to an edge man, and sends a back inside only when no edge man is left", () => {
    const edges = [FRONT[0]!, FRONT[3]!];
    expect(pairs([spare("c", "C", 0)], edges)).toEqual([]);
    expect(pairs([spare("rb", "RB", -1)], FRONT)).toEqual(["rb>le"]);
    expect(pairs([spare("rb", "RB", -1)], [FRONT[1]!, FRONT[2]!])).toEqual(["rb>lt"]);
  });

  it("gives a mirrored picture the same help", () => {
    const flip = <T extends { x: number }>(men: readonly T[]): T[] => men.map((m) => ({ ...m, x: -m.x }));
    expect(pairs(flip(SPARES), flip(FRONT))).toEqual(pairs(SPARES, FRONT));
  });

  it("reaches seven-man protections only under MAX_PROTECT", () => {
    const max = { ...HELP, scope: "MAX_PROTECT" as const };
    expect([5, 6, 7, 8].map((n) => helpApplies(max, n))).toEqual([false, false, true, true]);
    expect([5, 6, 7].map((n) => helpApplies(HELP, n))).toEqual([true, true, true]);
  });
});

// ---- the margin ----------------------------------------------------------------------------------

describe("9 a helped tick", () => {
  const men = buildScenario();
  const player = (id: string): PlayerState => men.state.players[id]!;

  it("divides only a gain, on the same two dice", () => {
    let gains = 0;
    let held = 0;
    for (let i = 0; i < 400; i += 1) {
      for (const tick of [0.5, 2.5, 6.0]) {
        const args = { tunables: BASE, rusher: player("de1"), blocker: player("lt1"), repMargin: (i % 81) - 40, rollRef: "r", tick };
        const alone = resolvePassRushTick({ ...args, tickRng: createRng(`t${String(i)}`) });
        const helped = resolvePassRushTick({ ...args, tickRng: createRng(`t${String(i)}`), helpDivisor: 2 });
        expect(helped.rusherRoll).toEqual(alone.rusherRoll);
        expect(helped.blockerRoll).toEqual(alone.blockerRoll);
        const x = args.repMargin + Math.round((alone.rusherRoll.total - alone.blockerRoll.total) / BASE.passRush.repJitter.divisor);
        const R = BASE.passRush.repClock!.fullExpressionSeconds;
        expect(helped.margin).toBe(Math.round((Math.min(tick, R) * x) / ((x > 0 ? 2 : 1) * R)) + 0);
        expect(helped.margin).toBeLessThanOrEqual(alone.margin);
        if (x <= 0) {
          expect(helped.margin).toBe(alone.margin);
          held += 1;
        } else if (helped.margin < alone.margin) gains += 1;
      }
    }
    expect(gains).toBeGreaterThan(0);
    expect(held).toBeGreaterThan(0);
  });
});

describe("9 a helped rusher's card", () => {
  it("divides a gain and leaves a hold", () => {
    expect([29, 28, 1, 0, -7].map((m) => helpedRepMargin(m, 2))).toEqual([15, 14, 1, 0, -7]);
  });
});

// ---- the gate ------------------------------------------------------------------------------------

describe("9 the block's gate", () => {
  const refused = (tree: Tunables, named: string | RegExp): void => {
    expect(() => pocketRulesUnder(tree, GRANTED_S7_L)).toThrow(PocketRulesError);
    expect(() => pocketRulesUnder(tree, GRANTED_S7_L)).toThrow(named);
  };

  it("is taken on the pocket tree and carried by no default tree", () => {
    for (const scope of ["MAX_PROTECT", "EVERY_SPARE"] as const) {
      expect(() => pocketRulesUnder(withHelp({ scope }), GRANTED_S7_L)).not.toThrow();
    }
    expect("protection" in DEFAULT_TUNABLES.pocket).toBe(false);
    expect("protection" in BASE.pocket).toBe(false);
  });

  it("is refused under legacy, without the block clock or without the rules stamp", () => {
    const legacy = withBlock({ help: HELP }, DEFAULT_TUNABLES);
    expect(playsLegacyRules(legacy)).toBe(false);
    expect(playsTodaysLine(legacy)).toBe(false);
    refused(legacy, /pocket\.protection\) without a block clock/);
    refused(withBlock({ help: HELP }, { ...BASE, passRush: { ...BASE.passRush, repClock: undefined } } as unknown as Tunables), /block clock|passRush\.repClock/);
    refused(withBlock({ help: HELP }, { ...BASE, engineRules: undefined } as unknown as Tunables), /stamp|engineRules/);
    const f = buildGameFixture({ seed: "s9-refusal" });
    expect(() => simulateGame(f.state, f.inputs, f.seed, legacy)).toThrow(/pocket\.protection/);
    const run = buildRunScenario();
    expect(() => simulateRunPlay(run.state, run.calls, "s9-refusal", legacy)).toThrow(/pocket\.protection/);
  });

  const without = (key: string): object => Object.fromEntries(Object.entries(HELP).filter(([k]) => k !== key));
  it.each([
    ["not an object", 1, "must be an object"],
    ["no help", {}, "protection.help"],
    ["an unknown key", { help: HELP, chip: {} }, "chip"],
    ["no scope", { help: without("scope") }, "help.scope"],
    ["no blocker count", { help: without("maxProtectMinBlockers") }, "maxProtectMinBlockers"],
    ["no divisor", { help: without("divisor") }, "divisor"],
    ["an unknown leaf", { help: { ...HELP, seconds: 1 } }, "seconds"],
    ["a scope of no name", { help: { ...HELP, scope: "ALL" } }, "help.scope"],
    ["a count of 0", { help: { ...HELP, maxProtectMinBlockers: 0 } }, "maxProtectMinBlockers"],
    ["a count that is not whole", { help: { ...HELP, maxProtectMinBlockers: 6.5 } }, "maxProtectMinBlockers"],
    ["a divisor under 1", { help: { ...HELP, divisor: 0.5 } }, "divisor"],
    ["a divisor that is not finite", { help: { ...HELP, divisor: Number.NaN } }, "divisor"],
  ] as const)("refuses %s", (_name, block, named) => {
    refused(withBlock(block), named);
  });
});

// ---- the plays -----------------------------------------------------------------------------------

const X: Readonly<Record<string, number>> = { lt1: -3, lg1: -1.5, c1: 0, rg1: 1.5, rt1: 3, rb1: -1, fb1: 1.5, de1: -5, dt1: -1, dt2: 2, de2: 5, mlb2: 0.5 };
const RATINGS = { [ATTR.strength]: 85, [ATTR.passRush]: 85, [ATTR.powerMove]: 85, [ATTR.firstStep]: 80, [ATTR.finesseMove]: 80 };
const BLOCK = { [ATTR.strength]: 75, [ATTR.passBlock]: 68, [ATTR.footwork]: 68, [ATTR.anchor]: 70, [ATTR.awareness]: 70 };

/** A four-man rush on the five up front, `men` in protection (5: the centre spare; 6 and 7 add backs). */
function protect(men: 5 | 6 | 7, options: { readonly blitz?: boolean; readonly mirrored?: boolean; readonly oneBull?: boolean; readonly noRightEnd?: boolean } = {}): () => { scenario: Scenario; calls: PlayCalls } {
  return () => {
    const base = buildScenario();
    const added = [
      makePlayer("c1", "C One", "C", BLOCK), makePlayer("rg1", "RG One", "RG", BLOCK), makePlayer("rt1", "RT One", "RT", BLOCK),
      makePlayer("rb1", "RB One", "RB", BLOCK), makePlayer("fb1", "FB One", "FB", BLOCK),
      makePlayer("dt2", "DT Two", "DT", RATINGS), makePlayer("de2", "DE Two", "DE", RATINGS), makePlayer("mlb2", "MLB Two", "MLB", RATINGS),
    ];
    const players = { ...base.state.players, ...Object.fromEntries(added.map((p) => [String(p.bio.id), p])) };
    const id = playerId;
    const side = (s: RunSide): RunSide => (options.mirrored !== true ? s : s === "LEFT" ? "RIGHT" : "LEFT");
    const front: PlayCalls["defense"]["rush"] = [
      { rusher: id("de1"), move: "SPEED", alignment: "EDGE", side: side("LEFT") },
      { rusher: id("dt1"), move: "POWER", alignment: "INTERIOR", side: side("LEFT") },
      { rusher: id("dt2"), move: options.oneBull === true ? "SPEED" : "POWER", alignment: "INTERIOR", side: side("RIGHT") },
      { rusher: id("de2"), move: "SPEED", alignment: "EDGE", side: side("RIGHT") },
      ...(options.blitz === true
        ? [
            { rusher: id("mlb2"), move: "SPEED", alignment: "INTERIOR", side: side("RIGHT") } as const,
          ]
        : []),
    ];
    // With no right end, the card pairs nobody to the right tackle: he is in neither the pairs nor the pool.
    const rush = options.noRightEnd === true ? front.filter((r) => String(r.rusher) !== "de2") : front;
    const available = ["c1", "rb1", "fb1"].slice(0, men - 4).map(id);
    const calls: PlayCalls = {
      offense: {
        ...base.calls.offense,
        protection: [["lt1", "de1"], ["lg1", "dt1"], ["rg1", "dt2"], ["rt1", "de2"]]
          .filter(([, r]) => rush.some((man) => String(man.rusher) === r))
          .map(([b, r]) => ({ blocker: id(b!), rusher: id(r!) })),
        protectionScheme: { kind: "MAN", center: id("c1"), available },
      },
      defense: { ...base.calls.defense, rush, shownRush: rush },
    };
    return { scenario: { ...base, state: { ...base.state, players } }, calls };
  };
}

function play(tunables: Tunables, build: ReturnType<typeof protect>, seed: string, mirrored = false): readonly MatchEventEnvelope[] {
  const { scenario, calls } = build();
  const basic = pictureWithBlockersFor(scenario.state, calls);
  // All five linemen are on the field, whatever the card's lists name.
  const listed = new Set(basic.offense.map((s) => String(s.player)));
  const drawn = {
    ...basic,
    offense: [
      ...basic.offense,
      ...["lt1", "lg1", "c1", "rg1", "rt1"]
        .filter((man) => !listed.has(man))
        .map((man) => ({ player: playerId(man), x: 0, y: -1, stance: "DOWN" as const })),
    ],
  };
  const place = <S extends { player: unknown; x: number }>(s: S): S => {
    const x = X[String(s.player)] ?? s.x;
    return { ...s, x: mirrored ? -x : x };
  };
  const picture: PlayCalls = { ...calls, snap: { ballX: 0, offense: drawn.offense.map(place), defense: drawn.defense.map(place) } };
  return playS7L(scenario.state, withDeclaredAlignments(scenario.state, picture, tunables), seed, tunables).stream;
}

interface Offense {
  readonly help?: readonly { readonly helper: string; readonly rusher: string }[];
}
const offenseOf = (events: readonly MatchEventEnvelope[]): Offense => {
  const start = events.find((e) => e.event.type === "PLAY_START")!.event.payload as { offense: Offense };
  return start.offense;
};
const helpList = (events: readonly MatchEventEnvelope[]): string[] => (offenseOf(events).help ?? []).map((h) => `${h.helper}>${h.rusher}`);
/** The stream with the help key taken off PLAY_START. */
const bare = (events: readonly MatchEventEnvelope[]): string =>
  JSON.stringify(events, (key, value: unknown) => (key === "help" ? undefined : value));

type Check = Extract<MatchEvent, { type: "CHECK" }>["payload"];
const checks = (events: readonly MatchEventEnvelope[]): Check[] => events.flatMap((e) => (e.event.type === "CHECK" ? [e.event.payload] : []));
const SEEDS = Array.from({ length: 60 }, (_, i) => `s9-${String(i)}`);

describe("9 the block on a play", () => {
  it("helps with the centre on a five-man line against four, and states it", () => {
    for (const seed of SEEDS.slice(0, 10)) {
      expect(helpList(play(withHelp(), protect(5), seed))).toEqual(["c1>dt1"]);
      expect(helpList(play(withHelp(), protect(6), seed))).toEqual(["rb1>de1", "c1>dt1"]);
      expect(helpList(play(withHelp({ scope: "MAX_PROTECT" }), protect(7), seed))).toEqual(["rb1>de1", "c1>dt1", "fb1>de2"]);
      expect("help" in offenseOf(play(BASE, protect(7), seed))).toBe(false);
    }
  });

  it("counts an unlisted tackle and has him help inside", () => {
    for (const seed of SEEDS.slice(0, 10)) {
      const on = play(withHelp(), protect(5, { noRightEnd: true }), seed);
      expect(helpList(on)).toEqual(["c1>dt1", "rt1>dt2"]);
      // He picks up nobody: the card's lists and the pickups are untouched.
      expect(bare(play(withHelp({ divisor: 1 }), protect(5, { noRightEnd: true }), seed))).toBe(bare(play(BASE, protect(5, { noRightEnd: true }), seed)));
    }
  });

  it("counts seven on a seven-man card whose tackle is unlisted, under MAX_PROTECT", () => {
    const max = withHelp({ scope: "MAX_PROTECT" });
    for (const seed of SEEDS.slice(0, 10)) {
      expect(helpList(play(max, protect(7, { noRightEnd: true }), seed))).toEqual(["rb1>de1", "c1>dt1", "rt1>dt2"]);
      for (const men of [5, 6] as const) expect(helpList(play(max, protect(men, { noRightEnd: true }), seed))).toEqual([]);
    }
  });

  it("does nothing under MAX_PROTECT on five and six men", () => {
    for (const men of [5, 6] as const) {
      for (const seed of SEEDS) {
        const on = play(withHelp({ scope: "MAX_PROTECT" }), protect(men), seed);
        expect(helpList(on)).toEqual([]);
        expect(bare(on)).toBe(bare(play(BASE, protect(men), seed)));
      }
    }
  });

  it("draws the same dice: at a divisor of 1 the stream is the block-off stream but for the list", () => {
    for (const build of [protect(7), protect(6, { blitz: true })]) {
      for (const seed of SEEDS) expect(bare(play(withHelp({ divisor: 1 }), build, seed))).toBe(bare(play(BASE, build, seed)));
    }
  });

  it("moves no die, pickup or free man", () => {
    for (const build of [protect(7, { blitz: true }), protect(5, { blitz: true })]) {
      for (const seed of SEEDS) {
        const off = play(BASE, build, seed);
        const on = play(withHelp(), build, seed);
        const atSnap = (s: readonly MatchEventEnvelope[]): string =>
          bare(s.slice(0, s.findIndex((e) => e.event.type === "TICK")));
        expect(atSnap(on)).toBe(atSnap(off));
        const rolls = new Map(checks(off).map((c) => [c.roll?.rngLabel, c.roll?.raw]));
        for (const c of checks(on)) {
          const before = rolls.get(c.roll?.rngLabel);
          if (before !== undefined) expect(c.roll?.raw).toBe(before);
        }
      }
    }
  });

  it("never gives a man who contested a pickup, nor a free man, a part in the help", () => {
    let lost = 0;
    for (const seed of SEEDS) {
      const on = play(withHelp(), protect(6, { blitz: true }), seed);
      const pickup = checks(on).find((c) => c.checkKind === "blitz_pickup")!;
      const out = offenseOf(on).help ?? [];
      expect(out.map((h) => h.helper)).not.toContain(String(pickup.actors[0]));
      if (pickup.margin < 0) {
        lost += 1;
        expect(out.map((h) => h.rusher)).not.toContain("mlb2");
      }
    }
    expect(lost).toBeGreaterThan(0);
  });

  it("reads every helped tick's margin from the list, and never above the unhelped one", () => {
    let divided = 0;
    for (const seed of SEEDS) {
      const on = play(withHelp(), protect(7), seed);
      const helped = new Set((offenseOf(on).help ?? []).map((h) => h.rusher));
      const reps = new Map(checks(on).filter((c) => c.checkKind === "pass_rush_rep").map((c) => [c.roll!.rngLabel, c.margin]));
      let tick = 0;
      for (const { event } of on) {
        if (event.type === "TICK") tick = event.payload.tick;
        if (event.type !== "CHECK" || event.payload.checkKind !== "pass_rush_tick") continue;
        const p = event.payload;
        const x = reps.get(p.rollRef!)! + Math.round((p.roll!.total - p.opposedRoll!.total) / BASE.passRush.repJitter.divisor);
        const R = BASE.passRush.repClock!.fullExpressionSeconds;
        const unhelped = Math.round((Math.min(tick, R) * x) / R) + 0;
        const isHelped = helped.has(String(p.actors[0]));
        expect(p.margin).toBe(isHelped && x > 0 ? Math.round((Math.min(tick, R) * x) / (2 * R)) + 0 : unhelped);
        expect(p.margin).toBeLessThanOrEqual(unhelped);
        if (p.margin < unhelped) divided += 1;
      }
    }
    expect(divided).toBeGreaterThan(0);
  });

  it("hands the approach card a helped rusher's rep gain divided, and everyone else's as it was", () => {
    let divided = 0;
    let whole = 0;
    for (let i = 0; i < 100; i += 1) {
      cardReads.length = 0;
      const on = play(withHelp(), protect(5, { oneBull: true }), `s9-card-${String(i)}`);
      const repOf = (id: string): number => checks(on).find((c) => c.checkKind === "pass_rush_rep" && String(c.actors[0]) === id)!.margin;
      for (const read of cardReads) {
        // dt1 is the one bull rusher, and the one the centre helps.
        if (read.move === "POWER") {
          const rep = repOf("dt1");
          expect(read.repMargin).toBe(rep > 0 ? Math.round(rep / 2) : rep);
          if (rep > 1) divided += 1;
        } else {
          expect(["de1", "dt2", "de2"].map(repOf)).toContain(read.repMargin);
          whole += 1;
        }
      }
    }
    expect(divided).toBeGreaterThan(0);
    expect(whole).toBeGreaterThan(0);
  });

  it("gives a mirrored card mirrored help", () => {
    for (const men of [5, 6, 7] as const) {
      expect(helpList(play(withHelp(), protect(men, { mirrored: true }), "s9-mirror", true))).toEqual(helpList(play(withHelp(), protect(men), "s9-mirror")));
    }
  });

  it("is deterministic", () => {
    for (const seed of SEEDS.slice(0, 20)) {
      expect(JSON.stringify(play(withHelp(), protect(7, { blitz: true }), seed))).toBe(JSON.stringify(play(withHelp(), protect(7, { blitz: true }), seed)));
    }
  });
});
