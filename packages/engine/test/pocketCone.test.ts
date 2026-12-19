/**
 * ADR-089 distance build, piece C: the vision cone (`pocket.sight.cone`; `sim/cone.ts`). Pure rules
 * (the read's side, who is outside, the two penalty lines), the refusals before the first die, the look's
 * modifier and testsAttrs, and a few games on shape L under JF's tree with the cone: deterministic, the cone's
 * modifier on some looks, and with the leaf left off today's stream byte for byte.
 */
import { describe, expect, it, vi } from "vitest";
import { createRng, playerId } from "@ff/contracts";
import type { MatchEventEnvelope, SnapPicture } from "@ff/contracts";
import { ATTR } from "../src/attrs.js";
import { coneOutcome, conePenalty, coneShare, readOfReceiver, readSideOf, sideOfSpot } from "../src/sim/cone.js";
import type { ConeFacts, ConeRead } from "../src/sim/cone.js";
import { simulatePassPlay } from "../src/sim/passPlay.js";
import { P28A_IN_CONTRACTS, PocketRulesError, pocketRulesUnder } from "../src/sim/pocketRules.js";
import type { ContractPetitions } from "../src/sim/pocketRules.js";
import { SightBook, drawLook, closenessTerm } from "../src/sim/sight.js";
import { CONE_START, DEFAULT_TUNABLES } from "../src/tunables.js";
import type { ConeTunables, SightTunables, Tunables } from "../src/tunables.js";
import { PASS_FIXTURES } from "./pocketTunables.js";
import { pictureFor } from "./snapFixtures.js";
import { buildScenario } from "./fixtures.js";
import { T_TUNABLES } from "./step4Fixtures.js";
import {
  FIRST_LOOK,
  GRANTED_S7_L,
  J0L_TUNABLES,
  J0LH_TUNABLES,
  J10L_TUNABLES,
  JFLH_TUNABLES,
  J0_TUNABLES,
  LOOKS_FILED,
  ONE_ROLL_FILED,
  SIGHT_FILED,
  playS7L,
  withDeclaredAlignments,
  withQbRatings,
  withStep7,
} from "./step7Fixtures.js";
import type { MatchGameState, PlayCalls } from "../src/types.js";

const CONE: ConeTunables = CONE_START;
const withCone = (base: Tunables, cone: ConeTunables = CONE): Tunables => {
  const sight = base.pocket.sight as SightTunables;
  return withStep7(base, { sight: { ...sight, cone } });
};
/** The same tree with the leaf's key absent (the sight block as the tree carried it). */
const withoutCone = (base: Tunables): Tunables => {
  const { cone: _cone, ...sight } = base.pocket.sight as SightTunables;
  return { ...base, pocket: { ...base.pocket, sight } };
};

/** No distance-build petition passed: P26 to P28c read their constants (true). */
const BUILD_DEFAULTS = { P5: true, P17: true } as ContractPetitions;

describe("the read's side", () => {
  it("x exactly 5.0 from the ball is MIDDLE, 6.0 is a side, 4.5 (an inline end) and 0 and 1.5 (backs) are MIDDLE", () => {
    expect(readSideOf(CONE, 5.0, 0)).toBe("MIDDLE");
    expect(readSideOf(CONE, -5.0, 0)).toBe("MIDDLE");
    expect(readSideOf(CONE, 6.0, 0)).toBe("RIGHT");
    expect(readSideOf(CONE, -6.0, 0)).toBe("LEFT");
    for (const x of [4.5, 0, 1.5, -1.5]) expect(readSideOf(CONE, x, 0)).toBe("MIDDLE");
    expect(readSideOf(CONE, 18, 0)).toBe("RIGHT");
    expect(readSideOf(CONE, -18, 0)).toBe("LEFT");
  });

  it("is measured from the ball's x, not from 0; negative is the offense's left", () => {
    expect(readSideOf(CONE, 8, 3)).toBe("MIDDLE"); // 5.0 across
    expect(readSideOf(CONE, 8.5, 3)).toBe("RIGHT");
    expect(readSideOf(CONE, -2.1, 3)).toBe("LEFT"); // -5.1 across
    expect(readSideOf(CONE, -2, 3)).toBe("MIDDLE"); // -5.0 across
    expect(readSideOf(CONE, 0, -10)).toBe("RIGHT");
  });

  it("the width is the leaf's", () => {
    expect(readSideOf({ ...CONE, middleHalfWidthYards: 7 }, 6, 0)).toBe("MIDDLE");
    expect(readSideOf({ ...CONE, middleHalfWidthYards: 3 }, 4, 0)).toBe("RIGHT");
  });

  it("readOfReceiver reads the receiver's own spot; no receiver or no spot is no read", () => {
    const a = playerId("rx-a");
    const b = playerId("rx-b");
    const snap: SnapPicture = {
      ballX: 1,
      offense: [
        { player: a, x: -18, y: 0, stance: "UP" },
        { player: b, x: 4, y: 0, stance: "UP" },
      ],
      defense: [],
    };
    expect(readOfReceiver(CONE, snap, a)).toBe("LEFT");
    expect(readOfReceiver(CONE, snap, b)).toBe("MIDDLE");
    expect(readOfReceiver(CONE, snap, playerId("nobody"))).toBeUndefined();
    expect(readOfReceiver(CONE, snap, undefined)).toBeUndefined();
  });
});

describe("a rusher's side from where he lined up", () => {
  it("negative of the ball is LEFT, positive RIGHT, on the ball no side", () => {
    expect(sideOfSpot(-4, 0)).toBe("LEFT");
    expect(sideOfSpot(4, 0)).toBe("RIGHT");
    expect(sideOfSpot(0, 0)).toBeUndefined();
    expect(sideOfSpot(3, 3)).toBeUndefined();
    expect(sideOfSpot(2.5, 3)).toBe("LEFT");
    expect(sideOfSpot(3.5, 3)).toBe("RIGHT");
  });
});

describe("the penalty lines", () => {
  const free = CONE.free;
  const blocked = CONE.blocked;
  const feels = [0, 30, 50, 70, 90, 99];

  it("free: round(28 - 0.25 x pocketFeel), floored at 0, half away from zero", () => {
    expect(feels.map((f) => conePenalty(free, f))).toEqual([28, 21, 16, 11, 6, 3]);
  });

  it("blocked: round(65 - 0.5 x pocketFeel), floored at 0", () => {
    expect(feels.map((f) => conePenalty(blocked, f))).toEqual([65, 50, 40, 30, 20, 16]);
  });

  it("rounds half away from zero, in both directions, and floors at 0", () => {
    expect(conePenalty({ base: 10, perPoint: 0.5 }, 1)).toBe(10); // 9.5 -> 10
    expect(conePenalty({ base: 1, perPoint: 1 }, 1.5)).toBe(0); // -0.5 -> floors at 0
    expect(conePenalty({ base: 0.5, perPoint: 0 }, 0)).toBe(1);
    expect(conePenalty({ base: 20, perPoint: 1 }, 99)).toBe(0);
    expect(conePenalty({ base: 28, perPoint: 0.25 }, 0)).toBe(28);
  });

  it("the half share on a MIDDLE read is Math.round(p / 2); a side read's is the whole penalty", () => {
    expect([28, 21, 16, 10, 6, 3, 1, 0].map((p) => coneShare("MIDDLE", p))).toEqual([14, 11, 8, 5, 3, 2, 1, 0]);
    expect(coneShare("LEFT", 21)).toBe(21);
    expect(coneShare("RIGHT", 21)).toBe(21);
  });
});

describe("who is outside the cone", () => {
  const edge = (side: "LEFT" | "RIGHT" | undefined, from: ConeFacts["from"] = "SIDE"): ConeFacts => ({ from, alignment: "EDGE", side });
  const p = 16;

  it("a side read: the full penalty on an EDGE SIDE man on the other side, none on his own side", () => {
    expect(coneOutcome("LEFT", edge("RIGHT"), p)).toEqual({ penalty: 16, sideless: false });
    expect(coneOutcome("RIGHT", edge("LEFT"), p)).toEqual({ penalty: 16, sideless: false });
    expect(coneOutcome("LEFT", edge("LEFT"), p)).toEqual({ penalty: 0, sideless: false });
    expect(coneOutcome("RIGHT", edge("RIGHT"), p)).toEqual({ penalty: 0, sideless: false });
  });

  it("a MIDDLE read: half on each edge, whichever side", () => {
    expect(coneOutcome("MIDDLE", edge("LEFT"), p).penalty).toBe(8);
    expect(coneOutcome("MIDDLE", edge("RIGHT"), p).penalty).toBe(8);
    expect(coneOutcome("MIDDLE", edge("RIGHT"), 5).penalty).toBe(3);
  });

  it("an INTERIOR man is never outside", () => {
    for (const read of ["LEFT", "RIGHT", "MIDDLE"] as ConeRead[]) {
      expect(coneOutcome(read, { from: "SIDE", alignment: "INTERIOR", side: "LEFT" }, p).penalty).toBe(0);
      expect(coneOutcome(read, { from: "SIDE", alignment: "INTERIOR", side: "RIGHT" }, p).penalty).toBe(0);
    }
  });

  it("a FRONT look and a BEHIND look (the :return) are never penalized", () => {
    for (const read of ["LEFT", "RIGHT", "MIDDLE"] as ConeRead[]) {
      expect(coneOutcome(read, edge("RIGHT", "FRONT"), p).penalty).toBe(0);
      expect(coneOutcome(read, edge("LEFT", "FRONT"), p).penalty).toBe(0);
      expect(coneOutcome(read, edge("RIGHT", "BEHIND"), p).penalty).toBe(0);
      expect(coneOutcome(read, edge("LEFT", "BEHIND"), p).penalty).toBe(0);
    }
  });

  it("an EDGE SIDE man whose threat carries no side is inside, and is counted", () => {
    for (const read of ["LEFT", "RIGHT", "MIDDLE"] as ConeRead[]) {
      expect(coneOutcome(read, edge(undefined), p)).toEqual({ penalty: 0, sideless: true });
    }
    // Only an edge SIDE look is counted sideless: the others never needed a side.
    expect(coneOutcome("LEFT", edge(undefined, "FRONT"), p).sideless).toBe(false);
    expect(coneOutcome("LEFT", { from: "SIDE", alignment: "INTERIOR", side: undefined }, p).sideless).toBe(false);
  });

  it("no read (no read order, or no spot) is no penalty", () => {
    expect(coneOutcome(undefined, edge("LEFT"), p)).toEqual({ penalty: 0, sideless: false });
  });
});

describe("the book's cone seam: the man's line and his side", () => {
  const { state, calls } = buildScenario();
  const qb = withQbRatings(state, { pocketFeel: 50 }).players[String(state.quarterback)]!;
  const rusher = calls.defense.rush[0]!.rusher;
  const mk = (read: ConeRead | undefined, defenseSpots: { x: number }[], ballX = 0): SightBook => {
    const snap: SnapPicture = { ballX, offense: [], defense: defenseSpots.map((d) => ({ player: rusher, x: d.x, y: 1, stance: "DOWN" as const })) };
    const rush = calls.defense.rush.map((r) => ({ ...r, alignment: "EDGE" as const }));
    const withAlignments = { ...calls.defense, rush, shownRush: rush };
    return new SightBook({
      tunables: DEFAULT_TUNABLES,
      registration: LOOKS_FILED,
      shape: "L",
      cone: { tunables: CONE, readNow: () => read, snap },
      qb,
      sightRng: createRng("cone-seam", "sight"),
      defense: withAlignments,
      log: { pocketSense: () => undefined } as never,
    });
  };
  type Seam = { conePenaltyOf(m: { alignment: "EDGE" | "INTERIOR"; side: "LEFT" | "RIGHT" | undefined; blocked: boolean }, from: "FRONT" | "SIDE" | "BEHIND"): number; coneSideOf(r: unknown, s: "LEFT" | "RIGHT" | undefined): "LEFT" | "RIGHT" | undefined };
  const seam = (b: SightBook): Seam => b as unknown as Seam;

  it("the blocked line applies to a blocked man, the free line to a free one (pocketFeel 50: 40 against 16)", () => {
    const b = seam(mk("LEFT", [{ x: 4 }]));
    expect(b.conePenaltyOf({ alignment: "EDGE", side: "RIGHT", blocked: true }, "SIDE")).toBe(40);
    expect(b.conePenaltyOf({ alignment: "EDGE", side: "RIGHT", blocked: false }, "SIDE")).toBe(16);
    expect(b.conePenaltyOf({ alignment: "EDGE", side: "LEFT", blocked: true }, "SIDE")).toBe(0);
    expect(b.conePenaltyOf({ alignment: "INTERIOR", side: "RIGHT", blocked: true }, "SIDE")).toBe(0);
    expect(b.conePenaltyOf({ alignment: "EDGE", side: "RIGHT", blocked: true }, "FRONT")).toBe(0);
  });

  it("a MIDDLE read halves the blocked line too", () => {
    expect(seam(mk("MIDDLE", [{ x: 4 }])).conePenaltyOf({ alignment: "EDGE", side: "LEFT", blocked: true }, "SIDE")).toBe(20);
  });

  it("the threat's side wins; without one the snap spot's sign against the ball gives it; on the ball's x none", () => {
    const right = seam(mk("LEFT", [{ x: 5 }]));
    expect(right.coneSideOf(rusher, "LEFT")).toBe("LEFT");
    expect(right.coneSideOf(rusher, undefined)).toBe("RIGHT");
    expect(seam(mk("LEFT", [{ x: -5 }])).coneSideOf(rusher, undefined)).toBe("LEFT");
    expect(seam(mk("LEFT", [{ x: 0 }])).coneSideOf(rusher, undefined)).toBeUndefined();
    expect(seam(mk("LEFT", [{ x: 7 }], 7)).coneSideOf(rusher, undefined)).toBeUndefined();
    expect(seam(mk("LEFT", [{ x: 9 }], 7)).coneSideOf(rusher, undefined)).toBe("RIGHT");
    expect(seam(mk("LEFT", [])).coneSideOf(rusher, undefined)).toBeUndefined();
  });
});

describe("the look's modifier", () => {
  const { state } = buildScenario();
  const qb = state.players[String(state.quarterback)]!;
  const base = {
    tunables: DEFAULT_TUNABLES,
    registration: LOOKS_FILED,
    qb,
    rusher: playerId("rush-1"),
    from: "SIDE" as const,
    tick: 1.0,
    etaTick: 1.3,
    label: "sense" as const,
    sightRng: createRng("cone-unit", "sight"),
    defense: buildScenario().calls.defense,
  };

  it("with a penalty: a named flat modifier cone (look) of -p after the closeness term, and testsAttrs [awareness, pocketFeel]", () => {
    const off = drawLook(base);
    const on = drawLook({ ...base, conePenalty: 12 });
    const names = on.check.roll.modifiers.map((m) => m.source);
    expect(names[names.length - 1]).toBe("cone (look)");
    expect(names[names.length - 2]).toBe("closeness (look)");
    expect(on.check.roll.modifiers[names.length - 1]!.value).toBe(-12);
    expect(on.check.testsAttrs).toEqual([ATTR.awareness, ATTR.pocketFeel]);
    expect(on.check.roll.total).toBe(off.check.roll.total - 12);
    expect(on.check.roll.raw).toBe(off.check.roll.raw);
    expect(on.check.roll.rngLabel).toBe(off.check.roll.rngLabel);
    expect(on.check.margin).toBe(off.check.margin - 12);
    expect(closenessTerm(LOOKS_FILED.closeness, off.r10)).toBe(on.check.roll.modifiers.find((m) => m.source === "closeness (look)")?.value);
  });

  it("with no penalty (absent or 0): no cone modifier and testsAttrs [awareness], today's look exactly", () => {
    const off = drawLook(base);
    for (const c of [undefined, 0]) {
      const look = drawLook(c === undefined ? base : { ...base, conePenalty: c });
      expect(JSON.stringify(look)).toBe(JSON.stringify(off));
      expect(look.check.roll.modifiers.some((m) => m.source === "cone (look)")).toBe(false);
      expect(look.check.testsAttrs).toEqual([ATTR.awareness]);
    }
  });
});

describe("refused before the first die", () => {
  const refusal = (tunables: Tunables): string => {
    try {
      pocketRulesUnder(tunables, GRANTED_S7_L);
    } catch (e) {
      expect(e).toBeInstanceOf(PocketRulesError);
      return (e as Error).message;
    }
    throw new Error("expected a PocketRulesError");
  };

  it("P28a is in contracts; passed false the leaf is refused by name, and the default accepts it", () => {
    expect(P28A_IN_CONTRACTS).toBe(true);
    expect(() => pocketRulesUnder(withCone(J0L_TUNABLES), BUILD_DEFAULTS)).not.toThrow(/petition P28a/);
    expect(() => pocketRulesUnder(withCone(J0L_TUNABLES), { ...GRANTED_S7_L, P28A: false })).toThrow(/pocket\.sight\.cone\) is refused until petition P28a/);
    const t = withCone(J0L_TUNABLES);
    // The same tree without the leaf is not refused.
    expect(() => pocketRulesUnder(withoutCone(t), { ...GRANTED_S7_L, P28A: false })).not.toThrow();
  });

  it("the leaf plays under LOOKS on shape L and on shape S", () => {
    expect(pocketRulesUnder(withCone(J0L_TUNABLES), GRANTED_S7_L).kind).toBe("L");
    const s = pocketRulesUnder(withCone(J0_TUNABLES), GRANTED_S7_L);
    expect(s.kind).toBe("S");
    if (s.kind === "S") expect(s.sight?.cone).toEqual(CONE);
  });

  it("under ONE_ROLL, FIRST_LOOK and no registration, on both shapes", () => {
    const oneRoll = withStep7(J10L_TUNABLES, { sight: { registration: ONE_ROLL_FILED, cone: CONE } });
    expect(refusal(oneRoll)).toContain("pocket.sight.cone under pocket.sight.registration ONE_ROLL");
    const first = withStep7(J0L_TUNABLES, { sight: { registration: FIRST_LOOK, cone: CONE } });
    expect(refusal(first)).toContain("pocket.sight.registration FIRST_LOOK");
    const none = withStep7(J0L_TUNABLES, { sight: { cone: CONE } });
    expect(refusal(none)).toContain("no pocket.sight.registration");
    const sNone = withStep7(J0_TUNABLES, { sight: { cone: CONE } });
    expect(refusal(sNone)).toContain("no pocket.sight.registration");
  });

  it("a play refuses it before any event: the one-roll tree throws from simulatePassPlay's start", () => {
    const oneRoll = withStep7(J10L_TUNABLES, { sight: { registration: ONE_ROLL_FILED, cone: CONE } });
    const { state, calls } = buildScenario();
    expect(() => playS7L(state, withDeclaredAlignments(state, calls, oneRoll), "cone-refuse", oneRoll)).toThrow(PocketRulesError);
  });

  it("under kind T and under legacy (a sight block is refused there whatever it holds)", () => {
    expect(refusal(withStep7(T_TUNABLES, { sight: { registration: LOOKS_FILED, cone: CONE } }))).toContain("pocket.sight");
    expect(refusal(withStep7(DEFAULT_TUNABLES, { sight: { registration: LOOKS_FILED, cone: CONE } }))).toContain("pocket.sight");
  });

  it("a malformed leaf is refused by name", () => {
    expect(refusal(withCone(J0L_TUNABLES, { ...CONE, middleHalfWidthYards: 0 }))).toContain("middleHalfWidthYards");
    expect(refusal(withCone(J0L_TUNABLES, { ...CONE, free: { base: -1, perPoint: 0.25 } }))).toContain("pocket.sight.cone.free.base");
    expect(refusal(withCone(J0L_TUNABLES, { ...CONE, blocked: { base: 65, perPoint: Number.NaN } }))).toContain("pocket.sight.cone.blocked.perPoint");
    expect(refusal(withCone(J0L_TUNABLES, { ...CONE, extra: 1 } as unknown as ConeTunables))).toContain("pocket.sight.cone.extra");
  });

  it("the leaf is in no default tree and no digest: DEFAULT_TUNABLES carries no sight block", () => {
    expect("sight" in DEFAULT_TUNABLES.pocket).toBe(false);
    expect(JSON.stringify(DEFAULT_TUNABLES)).not.toContain("middleHalfWidthYards");
    for (const t of [J0L_TUNABLES, J0LH_TUNABLES, JFLH_TUNABLES, J0_TUNABLES]) {
      expect(JSON.stringify(t)).not.toContain("middleHalfWidthYards");
    }
  });

  it("a play whose calls carry no snap picture is refused with the cone on", () => {
    const tunables = withCone(J0L_TUNABLES);
    const { state, calls } = buildScenario();
    expect(() => playS7L(state, withDeclaredAlignments(state, calls, tunables), "cone-nosnap", tunables)).toThrow(/no snap picture/);
  });
});

// --- the games ------------------------------------------------------------------------------------------

/** The picture with the receivers spread across the field (W lanes 18 in, H lanes 6), so the reads are LEFT, RIGHT and MIDDLE by turns. */
function spreadPicture(state: MatchGameState, calls: PlayCalls, ballX = 0): PlayCalls {
  const picture = pictureFor(state, calls, { ballX });
  const xs = [-18, 18, -11, 11, -6, 6, 0, 4.5];
  const receivers = new Set(calls.offense.routes.map((r) => String(r.receiver)));
  let i = 0;
  const offense = picture.offense.map((o) => (receivers.has(String(o.player)) ? { ...o, x: ballX + xs[i++ % xs.length]! } : o));
  return { ...calls, snap: { ...picture, offense } };
}

/** The card with every rusher on the edge and on a stated side, LEFT and RIGHT by turns (the stock cards state few sides). */
function sided(calls: PlayCalls): PlayCalls {
  const stamp = <R extends { readonly alignment?: unknown; readonly side?: unknown }>(r: R, i: number): R => ({ ...r, alignment: "EDGE" as const, side: (i % 2 === 0 ? "LEFT" : "RIGHT") as "LEFT" | "RIGHT" });
  const rush = calls.defense.rush.map(stamp);
  const shownRush = calls.defense.shownRush === calls.defense.rush ? rush : calls.defense.shownRush.map(stamp);
  return { ...calls, defense: { ...calls.defense, rush, shownRush } };
}

interface Run {
  readonly stream: readonly MatchEventEnvelope[];
  readonly looks: number;
  readonly coneLooks: number;
  readonly penalized: number;
  readonly sideless: number;
}

/** One play on shape L under `tunables`, with the books' tallies read after it. */
function run(tunables: Tunables, fixture: () => ReturnType<typeof buildScenario>, seed: string, pocketFeel?: number, stamped = false): Run {
  const books = new Set<SightBook>();
  const wrap = (name: "snapLooks" | "topOfTickLooks" | "beatLooks" | "cameRoundBehind"): (() => void) => {
    const original = SightBook.prototype[name] as (...a: unknown[]) => void;
    const spy = vi.spyOn(SightBook.prototype, name as never).mockImplementation(function (this: SightBook, ...a: unknown[]) {
      books.add(this);
      original.apply(this, a);
    } as never);
    return () => spy.mockRestore();
  };
  const restores = (["snapLooks", "topOfTickLooks", "beatLooks", "cameRoundBehind"] as const).map(wrap);
  try {
    const { state: s0, calls: c0 } = fixture();
    const state = pocketFeel === undefined ? s0 : withQbRatings(s0, { pocketFeel });
    const calls = withDeclaredAlignments(state, spreadPicture(state, stamped ? sided(c0) : c0), tunables);
    const play = playS7L(state, calls, seed, tunables);
    let coneLooks = 0;
    let penalized = 0;
    let sideless = 0;
    for (const b of books) {
      coneLooks += b.coneTally.looks;
      penalized += b.coneTally.penalized;
      sideless += b.coneTally.sideless;
    }
    const looks = play.records.filter((r) => r.kind === "pocketSense").length;
    return { stream: play.stream, looks, coneLooks, penalized, sideless };
  } finally {
    for (const r of restores) r();
  }
}

const modifierSources = (stream: readonly MatchEventEnvelope[]): string[][] =>
  stream.flatMap((e) =>
    e.event.type === "CHECK" && e.event.payload.checkKind === "pocket_sense"
      ? [(e.event.payload.roll as { modifiers: { source: string }[] }).modifiers.map((m) => m.source)]
      : [],
  );

describe("games on shape L under JF's tree with the cone", () => {
  const SEEDS = 24;
  const tree = JFLH_TUNABLES;
  const coned = withCone(tree);

  it("the same seed twice is the same stream; the cone's modifier is on some looks, last but for nothing, and testsAttrs follow it", () => {
    let withModifier = 0;
    let looks = 0;
    let sideless = 0;
    let edgeSide = 0;
    for (const [name, build] of PASS_FIXTURES) {
      for (let i = 0; i < SEEDS; i++) {
        const seed = `cone-${name}-${i}`;
        const a = run(coned, build, seed, 20, i % 2 === 0);
        const b = run(coned, build, seed, 20, i % 2 === 0);
        expect(JSON.stringify(b.stream), seed).toBe(JSON.stringify(a.stream));
        for (const e of a.stream) {
          if (e.event.type !== "CHECK" || e.event.payload.checkKind !== "pocket_sense") continue;
          const mods = (e.event.payload.roll as { modifiers: { source: string }[] }).modifiers.map((m) => m.source);
          const at = mods.indexOf("cone (look)");
          const tests = e.event.payload.testsAttrs as string[];
          if (at >= 0) {
            expect(at, seed).toBe(mods.length - 1);
            // Last: the look's own terms come first (the closeness term is left off a whole second or more out).
            expect(at, seed).toBeGreaterThan(0);
            expect(tests, seed).toEqual([ATTR.awareness, ATTR.pocketFeel]);
          } else {
            expect(tests, seed).toEqual([ATTR.awareness]);
          }
        }
        const sources = modifierSources(a.stream);
        looks += sources.length;
        withModifier += sources.filter((m) => m.includes("cone (look)")).length;
        sideless += a.sideless;
        edgeSide += a.penalized + a.sideless;
        expect(a.penalized, seed).toBe(sources.filter((m) => m.includes("cone (look)")).length);
      }
    }
    expect(looks).toBeGreaterThan(100);
    expect(withModifier).toBeGreaterThan(0);
    // Reported, not asserted to a number: how often an edge look had no side on a card.
    console.info(`cone integration: ${String(looks)} looks, ${String(withModifier)} with the cone's modifier, ${String(sideless)} edge SIDE looks at a man with no side (of ${String(edgeSide)} edge SIDE looks counted)`);
  });

  it("with the leaf left off the stream is today's, byte for byte, and no look carries the modifier", () => {
    let compared = 0;
    for (const [name, build] of PASS_FIXTURES) {
      for (let i = 0; i < 6; i++) {
        const seed = `cone-off-${name}-${i}`;
        const plain = run(tree, build, seed, 20, i % 2 === 0);
        const stripped = run(withoutCone(coned), build, seed, 20, i % 2 === 0);
        expect(JSON.stringify(stripped.stream), seed).toBe(JSON.stringify(plain.stream));
        expect(plain.coneLooks).toBe(0);
        expect(modifierSources(plain.stream).flat()).not.toContain("cone (look)");
        compared += 1;
      }
    }
    expect(compared).toBeGreaterThan(50);
  });

  it("a passer with a high pocketFeel gets a smaller penalty than one with a low one (the modifier's value is the line)", () => {
    const seen = new Map<number, Set<number>>();
    for (const feel of [0, 50, 99]) {
      for (const [name, build] of PASS_FIXTURES) {
        for (let i = 0; i < 6; i++) {
          const { stream } = run(coned, build, `cone-feel-${name}-${i}`, feel, true);
          for (const e of stream) {
            if (e.event.type !== "CHECK" || e.event.payload.checkKind !== "pocket_sense") continue;
            for (const m of (e.event.payload.roll as { modifiers: { source: string; value: number }[] }).modifiers) {
              if (m.source === "cone (look)") (seen.get(feel) ?? seen.set(feel, new Set()).get(feel)!).add(m.value);
            }
          }
        }
      }
    }
    for (const [feel, values] of seen) {
      for (const v of values) {
        // Full penalty, or the half on a MIDDLE read.
        const full = conePenalty(CONE.free, feel);
        expect([-full, -coneShare("MIDDLE", full)], `pocketFeel ${String(feel)}`).toContain(v);
      }
    }
    expect(seen.size).toBeGreaterThan(0);
  });
});
