/**
 * ADR-089 §4.9, step 8b, the situation term (`pocket.situation`; R66, R67): one number `s`, in seconds,
 * set at the snap with no die, used at four places, each on its own leaf; the block's refusals; and the
 * streams it must not move.
 *
 * What a place was handed is read off two mocked seams that pass everything through: the ranked picks
 * (`resolve/pocketMovement.js`), told apart by their die's label, and the count's test
 * (`sim/cleanPocket.js`'s `mustDecideNow`).
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { MatchEventEnvelope } from "@ff/contracts";
import { simulateGame } from "../src/game/simulateGame.js";
import type { PlayCaller } from "../src/game/types.js";
import { judgmentThrowawayAppeal } from "../src/sim/judgment.js";
import { PocketRulesError, pocketRulesOf, pocketRulesUnder, playsLegacyRules, playsTodaysLine } from "../src/sim/pocketRules.js";
import { simulatePassPlay } from "../src/sim/passPlay.js";
import { simulateRunPlay } from "../src/sim/runPlay.js";
import { situationSeconds } from "../src/sim/situation.js";
import type { SituationFacts } from "../src/sim/situation.js";
import { ATTR } from "../src/attrs.js";
import { DEFAULT_TUNABLES } from "../src/tunables.js";
import type { SituationTunables, Tunables } from "../src/tunables.js";
import type { MatchGameState, PlayCalls } from "../src/types.js";
import { buildCleanPocketScenario, buildRunScenario } from "./fixtures.js";
import type { Scenario } from "./fixtures.js";
import { buildGameFixture } from "./gameFixtures.js";
import { placesTree, runPlay } from "./placesFixtures.js";
import { PASS_FIXTURES } from "./pocketTunables.js";
import { pictureWithBlockersFor } from "./snapFixtures.js";
import { S5L_TUNABLES, onCleanBench } from "./step5Fixtures.js";
import { GRANTED_S7_L, withQbRatings } from "./step7Fixtures.js";

interface SeenPick {
  readonly label: string;
  readonly urgency: number;
  /** THROWAWAY's appeal in the pick's list, when it is offered. */
  readonly throwaway: number;
  readonly qb: unknown;
}

const seen = vi.hoisted(() => ({ picks: [] as unknown[], budgets: [] as number[] }));

vi.mock("../src/resolve/pocketMovement.js", async (original) => {
  const actual = await original<typeof import("../src/resolve/pocketMovement.js")>();
  const record = <T extends { ranked: readonly { response: string; appeal: number }[]; urgency: number; check: { roll: { rngLabel: string } } }>(qb: unknown, out: T): T => {
    const row = out.ranked.find((r) => r.response === "THROWAWAY");
    if (row !== undefined) seen.picks.push({ label: out.check.roll.rngLabel, urgency: out.urgency, throwaway: row.appeal, qb });
    return out;
  };
  return {
    ...actual,
    resolvePocketMovement: (args: Parameters<typeof actual.resolvePocketMovement>[0]) => record(args.qb, actual.resolvePocketMovement(args)),
    rollRankedResponse: (args: Parameters<typeof actual.rollRankedResponse>[0]) => record(args.qb, actual.rollRankedResponse(args)),
  };
});

vi.mock("../src/sim/cleanPocket.js", async (original) => {
  const actual = await original<typeof import("../src/sim/cleanPocket.js")>();
  return {
    ...actual,
    mustDecideNow: (f: Parameters<typeof actual.mustDecideNow>[0]) => {
      seen.budgets.push(f.budgetSeconds);
      return actual.mustDecideNow(f);
    },
  };
});

beforeEach(() => {
  seen.picks.length = 0;
  seen.budgets.length = 0;
});

// ---- the trees -----------------------------------------------------------------------------------

/** `pocket-1.s8a`'s parts on the engine's own fixtures: the judgment at its fitted base and both situation fixes. */
const JUDGMENT = Object.freeze({
  feel: Object.freeze({ center: 60, divisor: 2.5 }),
  throwaway: Object.freeze({ base: -1.40625, terms: "JUDGMENT" as const }),
  holdAtClockEnd: true,
});
const S8A: Tunables = ((): Tunables => {
  const tree = placesTree(["pressure", "push", "giveGround"]);
  return {
    ...tree,
    pocket: { ...tree.pocket, judgment: JUDGMENT },
    game: { ...tree.game, situationFixes: { twoMinuteOnHalves: true, goalToGo: true } },
  } as unknown as Tunables;
})();

const PLACES = ["count", "mustAct", "contact", "deadline"] as const;
type Place = (typeof PLACES)[number];

const V5: SituationTunables = Object.freeze({
  weights: Object.freeze({ sticks: 0.6, halfEnd: -0.35, trailingLate: 0.1 }),
  distanceCap: 10,
  mix: Object.freeze({ sticksFactor: 0.218, halfEnd: 0.1445, trailingLate: 0.074 }),
  places: Object.freeze({ count: true, mustAct: true, contact: true, deadline: true }),
  pointsPerSecond: 16,
});
const C = 0.6 * 0.218 - 0.35 * 0.1445 + 0.1 * 0.074;

const only = (...on: readonly Place[]): SituationTunables => ({
  ...V5,
  places: { count: on.includes("count"), mustAct: on.includes("mustAct"), contact: on.includes("contact"), deadline: on.includes("deadline") },
});
const withTerm = (block: unknown, base: Tunables = S8A): Tunables => ({ ...base, pocket: { ...base.pocket, situation: block } }) as unknown as Tunables;

// ---- the plays -----------------------------------------------------------------------------------

/** Third and 10, behind with a minute left in the fourth: every piece is on. */
const LATE = Object.freeze({ down: 3, distance: 10, period: 4, clockSeconds: 60, offenseScore: 10, defenseScore: 17 });
/** First and 10 early: only the centering. */
const EARLY = Object.freeze({ down: 1, distance: 10, period: 1, clockSeconds: 600, offenseScore: 0, defenseScore: 0 });

interface Played {
  readonly events: readonly MatchEventEnvelope[];
  readonly picks: readonly SeenPick[];
  readonly budgets: readonly number[];
}

function playAll(tunables: Tunables, facts: SituationFacts = LATE, ratings: Parameters<typeof withQbRatings>[1] = {}, seeds = 120): Played[] {
  return PASS_FIXTURES.flatMap(([name, build]) =>
    Array.from({ length: seeds }, (_, i): Played => {
      seen.picks.length = 0;
      seen.budgets.length = 0;
      const situated = (): Scenario => {
        const s = build();
        return { ...s, state: { ...withQbRatings(s.state, ratings), ...facts } };
      };
      const events = runPlay(tunables, situated, `s8b-${name}-${String(i)}`);
      return { events, picks: [...seen.picks] as SeenPick[], budgets: [...seen.budgets] };
    }),
  );
}

const streams = (plays: readonly Played[]): string => JSON.stringify(plays.map((p) => p.events));

/** The place a pick's die names; the alarm and the hemmed-in pick are none of the four. */
function placeOf(label: string): Place | "alarm" | "hemmed" {
  if (label.endsWith(":movement")) return "mustAct";
  if (label.endsWith(":contact")) return "contact";
  if (label.endsWith(":deadline")) return "deadline";
  if (label.endsWith(":alarm")) return "alarm";
  if (label.endsWith(":hemmed")) return "hemmed";
  throw new Error(`a throwaway offered at a pick of no known kind: ${label}`);
}

/** Each pick's appeal less today's appeal at that pick (the judgment's, for this passer and urgency). */
function shiftsByPlace(plays: readonly Played[]): Map<string, number[]> {
  const spec = judgmentThrowawayAppeal(S8A, JUDGMENT.throwaway);
  const out = new Map<string, number[]>();
  for (const pick of plays.flatMap((p) => p.picks)) {
    const place = placeOf(pick.label);
    if (place === "hemmed") continue; // its own appeals (`pocket.feel.hemmed`), never the judgment's
    const unshifted = spec.base + Math.round((ratingOf(pick.qb, ATTR.decisionMaking) - 70) / 2) + spec.perUrgencyStep * pick.urgency;
    out.set(place, [...(out.get(place) ?? []), pick.throwaway - unshifted]);
  }
  return out;
}

function ratingOf(qb: unknown, id: string): number {
  return (qb as { attributes: { values: Record<string, number> } }).attributes.values[id] ?? 50;
}

// ---- the term ------------------------------------------------------------------------------------

describe("8b the term", () => {
  const s = (over: Partial<SituationFacts>, block: SituationTunables = V5): number => situationSeconds(S8A, block, { ...EARLY, ...over });

  it.each([
    ["first and 10 early", {}, 0],
    ["second and 10", { down: 2 }, 0],
    ["third and 10", { down: 3 }, 0.6],
    ["third and 15, at the cap", { down: 3, distance: 15 }, 0.6],
    ["third and 2", { down: 3, distance: 2 }, 0.12],
    ["fourth and 7", { down: 4, distance: 7 }, 0.42],
    ["third and goal from the 4", { down: 3, distance: 4 }, 0.24],
    ["the first period's last two minutes, behind", { period: 1, clockSeconds: 60, defenseScore: 7 }, 0],
    ["the third period's last two minutes, behind", { period: 3, clockSeconds: 60, defenseScore: 7 }, 0],
    ["the second period's, level", { period: 2, clockSeconds: 120 }, -0.35],
    ["the second period's, behind", { period: 2, clockSeconds: 60, defenseScore: 7 }, -0.25],
    ["the fourth period's, level", { period: 4, clockSeconds: 60 }, -0.35],
    ["the fourth period's, ahead", { period: 4, clockSeconds: 60, offenseScore: 7 }, -0.35],
    ["the fourth period's, behind", { period: 4, clockSeconds: 60, defenseScore: 7 }, -0.25],
    ["overtime's, level", { period: 5, clockSeconds: 60 }, -0.35],
    ["overtime's, behind", { period: 6, clockSeconds: 0, defenseScore: 3 }, -0.25],
    ["just before the last two minutes, behind", { period: 4, clockSeconds: 121, defenseScore: 7 }, 0],
    ["third and 10, behind late", { down: 3, period: 4, clockSeconds: 60, defenseScore: 7 }, 0.35],
  ] as const)("%s", (_name, over, pieces) => {
    expect(s(over)).toBeCloseTo(pieces - C, 12);
  });

  it("is centered at 0.087625 s for the whole rule", () => {
    expect(s({})).toBeCloseTo(-0.087625, 12);
  });

  it("uses the halves rule whatever the two-minute fix's leaf says", () => {
    const off = { ...S8A, game: { ...S8A.game, situationFixes: { twoMinuteOnHalves: false, goalToGo: false } } } as Tunables;
    for (const tunables of [off, DEFAULT_TUNABLES]) {
      expect(situationSeconds(tunables, V5, { ...EARLY, period: 1, clockSeconds: 60 })).toBeCloseTo(-C, 12);
      expect(situationSeconds(tunables, V5, { ...EARLY, period: 2, clockSeconds: 60 })).toBeCloseTo(-0.35 - C, 12);
    }
  });

  it("a zeroed weight takes its piece out, of the snap and of the centering", () => {
    const at = { down: 3, period: 4, clockSeconds: 60, defenseScore: 7 };
    const weighted = (weights: Partial<SituationTunables["weights"]>): number => s(at, { ...V5, weights: { ...V5.weights, ...weights } });
    expect(weighted({ sticks: 0 })).toBeCloseTo(-0.35 + 0.1 - (-0.35 * 0.1445 + 0.1 * 0.074), 12);
    expect(weighted({ halfEnd: 0 })).toBeCloseTo(0.6 + 0.1 - (0.6 * 0.218 + 0.1 * 0.074), 12);
    expect(weighted({ trailingLate: 0 })).toBeCloseTo(0.6 - 0.35 - (0.6 * 0.218 - 0.35 * 0.1445), 12);
    expect(weighted({ sticks: 0, halfEnd: 0, trailingLate: 0 })).toBe(0);
  });
});

// ---- the gate ------------------------------------------------------------------------------------

describe("8b the block's gate", () => {
  const refused = (tree: Tunables, named: string | RegExp): void => {
    expect(() => pocketRulesUnder(tree, GRANTED_S7_L)).toThrow(PocketRulesError);
    expect(() => pocketRulesUnder(tree, GRANTED_S7_L)).toThrow(named);
  };

  it("is taken on s8a's tree and carried by no default tree", () => {
    expect(() => pocketRulesUnder(withTerm(V5), GRANTED_S7_L)).not.toThrow();
    expect("situation" in DEFAULT_TUNABLES.pocket).toBe(false);
    expect("situation" in S8A.pocket).toBe(false);
  });

  it("is refused under legacy, which it does not play as", () => {
    const tree = withTerm(V5, DEFAULT_TUNABLES);
    expect(playsLegacyRules(tree)).toBe(false);
    expect(playsTodaysLine(tree)).toBe(false);
    expect(() => pocketRulesOf(tree)).toThrow(/pocket\.situation\) without a block clock/);
  });

  it("is refused without the block clock, the rules stamp or the situation fixes", () => {
    const fixed = { ...DEFAULT_TUNABLES, game: S8A.game } as Tunables;
    refused(withTerm(V5, fixed), /block clock/);
    // Every earlier check of the tree comes first, so these two read the refusal from the whole tree.
    refused(withTerm(V5, { ...S8A, passRush: { ...S8A.passRush, repClock: undefined } } as unknown as Tunables), /block clock|passRush\.repClock/);
    refused(withTerm(V5, { ...S8A, engineRules: undefined } as unknown as Tunables), /stamp|engineRules/);
    refused(withTerm(V5, { ...S8A, game: DEFAULT_TUNABLES.game } as Tunables), /pocket\.situation\) without the situation fixes' block/);
  });

  const without = (block: object, key: string): object => Object.fromEntries(Object.entries(block).filter(([k]) => k !== key));
  const malformed: (readonly [string, unknown, string])[] = [
    ["not an object", 1, "must be an object"],
    ["an unknown key", { ...V5, patience: 1 }, "patience"],
    ...(["weights", "distanceCap", "mix", "places", "pointsPerSecond"] as const).map((k) => [`no ${k}`, without(V5, k), k] as const),
    ...(["weights", "mix", "places"] as const).flatMap((part) =>
      Object.keys(V5[part]).map((leaf) => [`no ${part}.${leaf}`, { ...V5, [part]: without(V5[part], leaf) }, `${part}.${leaf}`] as const),
    ),
    ...(["weights", "mix", "places"] as const).map((part) => [`an unknown leaf of ${part}`, { ...V5, [part]: { ...V5[part], extra: 0 } }, "extra"] as const),
    ["a weight that is not a number", { ...V5, weights: { ...V5.weights, sticks: "0.6" } }, "weights.sticks"],
    ["a weight that is not finite", { ...V5, weights: { ...V5.weights, halfEnd: Number.NaN } }, "weights.halfEnd"],
    ["a share under 0", { ...V5, mix: { ...V5.mix, sticksFactor: -0.1 } }, "mix.sticksFactor"],
    ["a share over 1", { ...V5, mix: { ...V5.mix, halfEnd: 1.1 } }, "mix.halfEnd"],
    ["a share that is not finite", { ...V5, mix: { ...V5.mix, trailingLate: Number.POSITIVE_INFINITY } }, "mix.trailingLate"],
    ["a cap of 0", { ...V5, distanceCap: 0 }, "distanceCap"],
    ["a cap that is not whole", { ...V5, distanceCap: 9.5 }, "distanceCap"],
    ["a place that is not a boolean", { ...V5, places: { ...V5.places, contact: 1 } }, "places.contact"],
    ["points that are not finite", { ...V5, pointsPerSecond: Number.NaN }, "pointsPerSecond"],
  ];

  it.each(malformed)("refuses %s", (_name, block, named) => {
    refused(withTerm(block), named);
  });

  it("is refused before a game plays anything, and by a run play", () => {
    const tree = withTerm(V5, DEFAULT_TUNABLES);
    const f = buildGameFixture({ seed: "s8b-refusal" });
    expect(() => simulateGame(f.state, f.inputs, f.seed, tree)).toThrow(/pocket\.situation/);
    const run = buildRunScenario();
    expect(() => simulateRunPlay(run.state, run.calls, "s8b-refusal", tree)).toThrow(/pocket\.situation/);
  });

  it("refuses a pass play whose state carries no period and scores", () => {
    const [, build] = PASS_FIXTURES[0]!;
    expect(() => runPlay(withTerm(V5), build, "s8b-no-period")).toThrow(/no period and scores/);
  });
});

// ---- the places ----------------------------------------------------------------------------------

describe("8b the four places", () => {
  // The alarm's throwaway is the rare one, so the two tests that read it play more seeds than the rest.
  const ALARM_SEEDS = 600;
  const none = playAll(S8A);
  const s = 0.6 - 0.35 + 0.1 - C;

  it("without the block, every pick offers the judgment's appeal (but the hemmed-in pick's own)", () => {
    const shifts = shiftsByPlace(playAll(S8A, LATE, {}, ALARM_SEEDS));
    for (const place of ["mustAct", "contact", "deadline", "alarm"]) {
      expect(shifts.get(place)?.length ?? 0, place).toBeGreaterThan(0);
    }
    for (const [place, values] of shifts) for (const v of values) expect(v, place).toBeCloseTo(0, 9);
  });

  it.each(PLACES)("the %s leaf moves only its own place", (on) => {
    const plays = playAll(withTerm(only(on)));
    for (const [place, values] of shiftsByPlace(plays)) {
      for (const v of values) expect(v, place).toBeCloseTo(place === on ? -16 * s : 0, 9);
    }
    if (on !== "count") expect(shiftsByPlace(plays).get(on)?.length ?? 0).toBeGreaterThan(0);
    // The budget set at the snap: the first test of the count in each play.
    let compared = 0;
    plays.forEach((p, i) => {
      const before = none[i]!.budgets[0];
      const after = p.budgets[0];
      if (before === undefined || after === undefined) return;
      compared += 1;
      expect(after - before).toBeCloseTo(on === "count" ? s : 0, 9);
    });
    expect(compared).toBeGreaterThan(0);
  });

  it("with every place on, the alarm's pick still offers today's appeal", () => {
    const shifts = shiftsByPlace(playAll(withTerm(V5), LATE, {}, ALARM_SEEDS));
    expect(shifts.get("alarm")?.length ?? 0).toBeGreaterThan(0);
    for (const v of shifts.get("alarm") ?? []) expect(v).toBeCloseTo(0, 9);
  });

  it("the count's reset after a climb is not stretched", () => {
    // Step 5a's tree on its clean bench (no rusher reaches him), where clean moves happen.
    const tunables = onCleanBench(withTerm(only("count"), { ...S5L_TUNABLES, game: S8A.game } as Tunables));
    let restated = 0;
    for (let i = 0; i < 300; i += 1) {
      seen.budgets.length = 0;
      const { state, calls } = buildCleanPocketScenario();
      simulatePassPlay({ ...state, ...LATE }, calls, `s8b-clean-${String(i)}`, tunables);
      for (const budget of seen.budgets) {
        if (budget === seen.budgets[0]) continue;
        restated += 1;
        // `resetAfterMove` states it on the tenth; a stretched one would carry `s`'s fraction.
        expect(budget).toBe(Number(budget.toFixed(1)));
      }
    }
    expect(restated).toBeGreaterThan(0);
  });

  it("a negative term raises the appeal by the same rule", () => {
    for (const [place, values] of shiftsByPlace(playAll(withTerm(V5), EARLY))) {
      for (const v of values) expect(v, place).toBeCloseTo(place === "alarm" ? 0 : 16 * C, 9);
    }
  });

  it("no rating moves the term, patience among them", () => {
    const every = (value: number): Partial<Record<keyof typeof ATTR, number>> =>
      Object.fromEntries(Object.keys(ATTR).map((name) => [name, value]));
    for (const value of [30, 95]) {
      const base = playAll(S8A, LATE, every(value), 40);
      const plays = playAll(withTerm(V5), LATE, every(value), 40);
      for (const [place, values] of shiftsByPlace(plays)) {
        for (const v of values) expect(v, place).toBeCloseTo(place === "alarm" ? 0 : -16 * s, 9);
      }
      plays.forEach((p, i) => {
        if (p.budgets[0] !== undefined) expect(p.budgets[0] - base[i]!.budgets[0]!).toBeCloseTo(s, 9);
      });
    }
  });

  it("all weights 0, or every place off, plays s8a's stream byte for byte", () => {
    const flat = { ...V5, weights: { sticks: 0, halfEnd: 0, trailingLate: 0 } };
    for (const facts of [LATE, EARLY]) {
      const base = streams(playAll(S8A, facts));
      expect(streams(playAll(withTerm(flat), facts))).toBe(base);
      expect(streams(playAll(withTerm(only()), facts))).toBe(base);
    }
  });

  it("with the term on, the stream moves, and the same seeds give it again", () => {
    const once = streams(playAll(withTerm(V5)));
    expect(once).not.toBe(streams(none));
    expect(streams(playAll(withTerm(V5)))).toBe(once);
  });
});

// ---- a whole game --------------------------------------------------------------------------------

/** The engine's own caller with a line-up: the test pictures draw each scrimmage snap (the tree needs one). */
function lining(caller: PlayCaller): PlayCaller {
  return {
    ...caller,
    lineUp(request) {
      if (!("protection" in request.offenseCall)) return undefined;
      const state = { players: { ...request.offense.players, ...request.defense.players }, quarterback: request.offense.offense.quarterback };
      return pictureWithBlockersFor(state as Pick<MatchGameState, "players" | "quarterback"> as MatchGameState, {
        offense: request.offenseCall,
        defense: request.defenseCall,
      } as PlayCalls);
    },
  };
}

describe("8b a whole game", () => {
  const game = (tunables: Tunables): string => {
    const f = buildGameFixture({ seed: "s8b-game" });
    const callers = { home: lining(f.inputs.callers.home), away: lining(f.inputs.callers.away) };
    return JSON.stringify(simulateGame(f.state, { ...f.inputs, callers }, f.seed, tunables).events);
  };

  it("plays the same game twice, and s8a's game with the term zeroed", () => {
    const a = game(withTerm(V5));
    expect(a.length).toBeGreaterThan(1000);
    expect(game(withTerm(V5))).toBe(a);
    expect(game(withTerm(only()))).toBe(game(S8A));
  });
});
