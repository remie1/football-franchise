/**
 * ADR-089 M.41, the sack fix (`pocket.chase`): the block's refusals, the pure functions of `sim/chase.ts`, the
 * meeting fields of `advanceCarrier`, the plays with each part on, and what the block must not move: nothing when
 * absent or with every part off.
 */
import { describe, expect, it } from "vitest";
import { createRng } from "@ff/contracts";
import type { MatchEvent, MatchEventEnvelope, PlayerState } from "@ff/contracts";
import { advanceCarrier, depthOfVerticalZone } from "../src/resolve/ballCarrier.js";
import type { AdvanceArgs, Pursuer } from "../src/resolve/ballCarrier.js";
import { distanceAfter, freeRunRatingsOf } from "../src/resolve/freeRun.js";
import { chaseMeetings, chaseMen, chaseZoneOf, manPlace, meetSeconds, passerPlace, roomTerm, zoneLandmark } from "../src/sim/chase.js";
import type { ChaseMan, ChasePasser } from "../src/sim/chase.js";
import { deadlineRanking } from "../src/sim/outs.js";
import { PocketRulesError, playsLegacyRules, playsTodaysLine, pocketRulesUnder } from "../src/sim/pocketRules.js";
import { CHASE_START, DEFAULT_TUNABLES } from "../src/tunables.js";
import type { ChaseRunTunables, ChaseTunables, FreeRunTunables, Tunables } from "../src/tunables.js";
import { makePlayer } from "./fixtures.js";
import type { Scenario } from "./fixtures.js";
import { placesTree, runPlay } from "./placesFixtures.js";
import { PASS_FIXTURES } from "./pocketTunables.js";
import { GRANTED_S7_L, withQbRatings } from "./step7Fixtures.js";

const BASE: Tunables = placesTree(["pressure", "push", "giveGround"]);
const FREE_RUN = BASE.blitzPickup.freeRun as FreeRunTunables;
const RUN: ChaseRunTunables = CHASE_START.run;

const withBlock = (block: unknown, base: Tunables = BASE): Tunables => ({ ...base, pocket: { ...base.pocket, chase: block } }) as unknown as Tunables;
const OFF: ChaseTunables = { run: { ...RUN, on: false }, room: { ...CHASE_START.room, on: false }, takeoff: { on: false } };
const only = (parts: { run?: boolean; room?: boolean; takeoff?: boolean }, run: Partial<ChaseRunTunables> = {}): ChaseTunables => ({
  run: { ...RUN, ...run, on: parts.run === true },
  room: { ...CHASE_START.room, on: parts.room === true },
  takeoff: { on: parts.takeoff === true },
});

const man = (id: string, speed = 75, acceleration = 75): PlayerState =>
  makePlayer(id, id, "MLB", { speed, acceleration, tackling: 75, strength: 70, pursuit: 75, instincts: 70, blockShed: 60 });
const ratings = (speed: number): { speed: number; acceleration: number } => ({ speed, acceleration: speed });

const passer = (side: "LEFT" | "RIGHT", x = 3, y = -5): ChasePasser => ({
  start: { x: side === "LEFT" ? -x : x, y },
  side,
  ratings: ratings(65),
  ballX: 0,
});

// ---- the gate ------------------------------------------------------------------------------------

describe("chase: the block's gate", () => {
  const refused = (tree: Tunables, named: string | RegExp): void => {
    expect(() => pocketRulesUnder(tree, GRANTED_S7_L)).toThrow(PocketRulesError);
    expect(() => pocketRulesUnder(tree, GRANTED_S7_L)).toThrow(named);
  };

  it("is on no default tree, and is read into the rules only when a part is on", () => {
    expect("chase" in DEFAULT_TUNABLES.pocket).toBe(false);
    expect("chase" in BASE.pocket).toBe(false);
    for (const block of [CHASE_START, only({ run: true }), only({ run: true, room: true }), only({ takeoff: true })]) {
      const rules = pocketRulesUnder(withBlock(block), GRANTED_S7_L);
      expect(rules.kind === "L" && rules.chase).toBeTruthy();
    }
    expect("chase" in pocketRulesUnder(withBlock(OFF), GRANTED_S7_L)).toBe(false);
  });

  it("is refused without the block clock and the stamp, and is not today's line", () => {
    const bare = withBlock(CHASE_START, DEFAULT_TUNABLES);
    expect(playsLegacyRules(bare)).toBe(false);
    expect(playsTodaysLine(bare)).toBe(false);
    refused(bare, /chase block/);
    refused(withBlock(CHASE_START, { ...BASE, engineRules: undefined } as unknown as Tunables), /stamp|engineRules/);
    refused(withBlock(only({ takeoff: true }), { ...BASE, pocket: { ...BASE.pocket, cleanPocket: undefined } } as unknown as Tunables), /./);
  });

  it("is refused with a part whose footing is missing", () => {
    refused(withBlock(only({ room: true })), /room without pocket\.chase\.run/);
    const noFloor = { ...BASE, pocket: { ...BASE.pocket, cleanPocket: { ...BASE.pocket.cleanPocket, dropFloor: undefined } } } as unknown as Tunables;
    refused(withBlock(only({ takeoff: true }), noFloor), /dropFloor/);
    const outs = (patch: object): Tunables => ({ ...BASE, pocket: { ...BASE.pocket, outs: { ...BASE.pocket.outs, ...patch } } }) as unknown as Tunables;
    refused(withBlock(CHASE_START, outs({ deadlinePick: undefined })), /./);
    refused(withBlock(CHASE_START, outs({ scrambleStart: "EVERY_RUN" })), /ZERO_GAIN_ONLY/);
  });

  it("is refused with a leaf missing, unknown or of the wrong value", () => {
    const run = (patch: object): unknown => ({ ...CHASE_START, run: { ...RUN, ...patch } });
    for (const key of Object.keys(RUN)) refused(withBlock(run({ [key]: undefined })), new RegExp(key));
    for (const key of Object.keys(CHASE_START.room)) refused(withBlock({ ...CHASE_START, room: { ...CHASE_START.room, [key]: undefined } }), new RegExp(key));
    refused(withBlock({ run: RUN, room: CHASE_START.room }), /takeoff/);
    refused(withBlock({ ...CHASE_START, extra: 1 }), /extra/);
    refused(withBlock(run({ chaserTrailYards: 2 })), /chaserTrailYards/);
    refused(withBlock(run({ angleDegrees: 90 })), /angleDegrees/);
    refused(withBlock(run({ zoneStartSeconds: -0.1 })), /zoneStartSeconds/);
    refused(withBlock(run({ maxSeconds: 0 })), /maxSeconds/);
    refused(withBlock(run({ lossSpot: "LINE" })), /lossSpot/);
    refused(withBlock(run({ laneXYards: { LW: -18 } })), /laneXYards/);
    refused(withBlock(run({ zoneDepthYards: { ...RUN.zoneDepthYards, DEEP: -1 } })), /zoneDepthYards/);
  });
});

// ---- the arithmetic -------------------------------------------------------------------------------

describe("chase: the passer's path", () => {
  it("runs at the angle off straight upfield toward his side, already moving", () => {
    for (const s of [0.5, 1, 2]) {
      const along = distanceAfter(FREE_RUN, s, ratings(65), RUN.tuckSpeedYardsPerSecond);
      const at = passerPlace(FREE_RUN, RUN, passer("RIGHT"), s);
      expect(at.x).toBeCloseTo(3 + along * Math.sin(Math.PI / 6), 9);
      expect(at.y).toBeCloseTo(-5 + along * Math.cos(Math.PI / 6), 9);
      expect(along).toBeGreaterThan(distanceAfter(FREE_RUN, s, ratings(65)));
    }
  });

  it("mirrors left and right", () => {
    for (const s of [0.3, 1.7, 6]) {
      const left = passerPlace(FREE_RUN, RUN, passer("LEFT"), s);
      const right = passerPlace(FREE_RUN, RUN, passer("RIGHT"), s);
      expect(left.x).toBeCloseTo(-right.x, 9);
      expect(left.y).toBeCloseTo(right.y, 9);
    }
  });

  it("turns straight upfield a yard inside the sideline", () => {
    const edge = 53.3 / 2 - 1;
    for (const side of ["LEFT", "RIGHT"] as const) {
      const p = passer(side, 24);
      const along = distanceAfter(FREE_RUN, 3, p.ratings, RUN.tuckSpeedYardsPerSecond);
      const at = passerPlace(FREE_RUN, RUN, p, 3);
      const turn = (edge - 24) / Math.sin(Math.PI / 6);
      expect(Math.abs(at.x)).toBeCloseTo(edge, 9);
      expect(at.y).toBeCloseTo(-5 + turn * Math.cos(Math.PI / 6) + (along - turn), 9);
    }
  });
});

describe("chase: the meeting", () => {
  const meet = (spot: { x: number; y: number }, waitSeconds = 0.3, speed = 80, reachRun = FREE_RUN, run = RUN): number | undefined =>
    meetSeconds({ freeRun: reachRun, run, passer: passer("RIGHT"), man: { spot, waitSeconds, ratings: ratings(speed) }, scanSeconds: 0.1 });
  const yardAt = (s: number): number => passerPlace(FREE_RUN, RUN, passer("RIGHT"), s).y;

  it("is the first moment the yards run and the reach cover the distance", () => {
    const s = meet({ x: 6, y: 8 })!;
    const at = passerPlace(FREE_RUN, RUN, passer("RIGHT"), s);
    const covered = distanceAfter(FREE_RUN, s - 0.3, ratings(80));
    expect(FREE_RUN.pathShortenYards + covered).toBeCloseTo(Math.hypot(at.x - 6, at.y - 8), 6);
  });

  it("is farther downfield for a longer wait, a slower man, a shorter reach and a man farther off", () => {
    const head = meet({ x: 6, y: 8 })!;
    expect(meet({ x: 6, y: 8 }, 1.0)!).toBeGreaterThan(head);
    expect(meet({ x: 6, y: 8 }, 0.3, 60)!).toBeGreaterThan(head);
    expect(meet({ x: 6, y: 8 }, 0.3, 80, { ...FREE_RUN, pathShortenYards: 0 })!).toBeGreaterThan(head);
    expect(meet({ x: 6, y: 15 })!).toBeGreaterThan(head);
  });

  it("can be behind the line, is at once for a man on him, and never for a slower man behind", () => {
    expect(yardAt(meet({ x: 4, y: -2 }, 0)!)).toBeLessThan(0);
    expect(meet({ x: 3.5, y: -5 }, 5)).toBe(0);
    expect(meet({ x: 0, y: -12 }, 0, 40)).toBeUndefined();
    expect(meet({ x: 0, y: -8 }, 0, 99)).toBeDefined();
    expect(meet({ x: 0, y: 30 }, 0.3, 80, FREE_RUN, { ...RUN, maxSeconds: 0.5 })).toBeUndefined();
  });

  it("orders everyone who reaches him, with a mirrored card giving the same yards", () => {
    const chasers = (flip: number): ChaseMan[] =>
      [[12, 9], [2, 8], [-9, 20], [-1, -2]].map(([x, y], i) => ({ player: man(`t-c${String(i)}`), spot: { x: flip * x!, y: y! }, waitSeconds: 0.3, ratings: ratings(75) }));
    const of = (side: "LEFT" | "RIGHT") => chaseMeetings({ freeRun: FREE_RUN, run: RUN, passer: passer(side), chasers: chasers(side === "LEFT" ? -1 : 1), scanSeconds: 0.1 });
    const right = of("RIGHT");
    expect(right.map((m) => m.seconds)).toEqual([...right.map((m) => m.seconds)].sort((a, b) => a - b));
    expect(of("LEFT").map((m) => [String(m.player.bio.id), m.yard])).toEqual(right.map((m) => [String(m.player.bio.id), m.yard]));
    for (const m of right) expect(Number.isInteger(m.yard)).toBe(true);
  });

  it("zones a meeting behind the line first, and by the yard otherwise", () => {
    expect([-9, -3, 0, 5, 6, 15, 16, 31].map((y) => chaseZoneOf(DEFAULT_TUNABLES, y))).toEqual([1, 1, 1, 1, 2, 2, 3, 4]);
  });
});

describe("chase: who starts where", () => {
  it("reads a zone man's depth from the chase's table, not the carrier's", () => {
    for (const vertical of ["BACKFIELD", "SHORT", "INTERMEDIATE", "DEEP", "VERY_DEEP"] as const) {
      expect(zoneLandmark(RUN, { horizontal: "LH", vertical })).toEqual({ x: -9, y: RUN.zoneDepthYards[vertical] });
      expect(RUN.zoneDepthYards[vertical]).not.toBe(depthOfVerticalZone(DEFAULT_TUNABLES, vertical));
    }
  });

  it("puts a man defender where the route has taken his receiver", () => {
    expect(manPlace(RUN, "RW", 20, 1.0, 2.0)).toEqual({ x: 18, y: 10 });
    expect(manPlace(RUN, "C", 20, 4.0, 2.0)).toEqual({ x: 0, y: 20 });
  });

  it("takes every rusher from his escape place after his wait, then the coverage", () => {
    const roster = new Map(["t-r1", "t-r2", "t-z", "t-m", "t-k"].map((id) => [id, man(id)] as const));
    const of = (id: unknown): PlayerState => roster.get(String(id))!;
    const men = chaseMen({
      run: RUN,
      rushers: [{ player: of("t-r1"), place: { x: -3, y: -2 } }, { player: of("t-r2"), place: { x: 1, y: -4 } }],
      assignments: [
        { kind: "ZONE", defender: of("t-z").bio.id, zone: { horizontal: "C", vertical: "SHORT" } },
        { kind: "MAN", defender: of("t-m").bio.id, covers: of("t-r1").bio.id, technique: "OFF" },
        { kind: "MAN", defender: of("t-k").bio.id, covers: of("t-r2").bio.id, technique: "OFF" },
      ],
      routes: [{ receiver: of("t-r1").bio.id, lane: "LW", airYards: 12, readySeconds: 2 }],
      tick: 4,
      playerOf: of,
      snapSpotOf: () => ({ x: 7, y: 3 }),
    });
    expect(men.map((m) => [String(m.player.bio.id), m.spot, m.waitSeconds])).toEqual([
      ["t-r1", { x: -3, y: -2 }, 0.6],
      ["t-r2", { x: 1, y: -4 }, 0.6],
      ["t-z", { x: 0, y: 8 }, 0.3],
      ["t-m", { x: -18, y: 12 }, 0.3],
      ["t-k", { x: 7, y: 3 }, 0.3],
    ]);
    expect(men[0]!.ratings).toEqual(freeRunRatingsOf(of("t-r1")));
  });
});

describe("chase: the room term", () => {
  it("is points a yard from the pivot, clamped", () => {
    expect([-20, -1, 2, 5, 40].map((y) => roomTerm(CHASE_START.room, y))).toEqual([-30, -12, 0, 12, 30]);
  });

  it("moves RUN's appeal alone", () => {
    const qb = makePlayer("t-qb", "t-qb", "QB", { decisionMaking: 70, awareness: 70, mobility: 70, improvisation: 70 });
    const of = (bonus?: number) => Object.fromEntries(deadlineRanking(DEFAULT_TUNABLES, { runMargin: 1 }, qb, undefined, bonus).map((r) => [r.response, r.appeal]));
    expect(of(12)).toEqual({ THROWAWAY: of().THROWAWAY, RUN: of().RUN! + 12 });
    expect(deadlineRanking(DEFAULT_TUNABLES, { runMargin: 1 }, qb, undefined, -30)[0]!.response).toBe("THROWAWAY");
  });
});

// ---- the carry -------------------------------------------------------------------------------------

describe("chase: advanceCarrier with meetings", () => {
  const carrier = makePlayer("t-qb", "t-qb", "QB", { elusiveness: 50, power: 30, speed: 70 });
  const carry = (pursuers: readonly Pursuer[], seed: string, startYards: number) => {
    const checks: { kind: string; tackler: string }[] = [];
    const zones: number[] = [];
    const args: AdvanceArgs = {
      tunables: DEFAULT_TUNABLES,
      carrier,
      mode: "RUSH",
      startYards,
      pursuers,
      yardsToGoalLine: 80,
      carrierRng: createRng("chase-carry", seed),
      emitCheck: (c) => checks.push({ kind: c.checkKind, tackler: String(c.actors[c.checkKind === "pursuit_angle" ? 0 : 1]) }),
      emitZone: (_z, y) => zones.push(y),
    };
    return { ...advanceCarrier(args), checks, zones };
  };
  const meeting = (id: string, zone: number, meetYards: number, arrived = false): Pursuer => ({ defender: man(id), zone, meetYards, ...(arrived ? { arrived } : {}) });

  it("takes them in meeting order, runs to each, and sums its zones from the start", () => {
    let behind = 0;
    for (let i = 0; i < 60; i++) {
      const got = carry([meeting("t-b", 1, 4), meeting("t-a", 1, -3, true)], `o${String(i)}`, -3);
      expect(got.checks[0]!.tackler).toBe("t-a");
      // A breakaway that runs free jumps to the goal line after its zone is written, as on every carry.
      if (!got.checks.some((c) => c.kind === "breakaway")) expect(got.zones.reduce((a, b) => a + b, 0)).toBe(got.yards - -3);
      if (got.checks.length === 1) {
        behind += 1;
        expect(got.yards).toBeLessThanOrEqual(1);
      } else {
        expect(got.checks[1]!.tackler).toBe("t-b");
        expect(got.yards).toBeGreaterThanOrEqual(4);
      }
    }
    expect(behind).toBeGreaterThan(0);
  });

  it("does not gate the first man on a pursuit angle, and gates the others as before", () => {
    for (let i = 0; i < 30; i++) {
      const got = carry([meeting("t-a", 2, 9, true), meeting("t-b", 2, 12)], `g${String(i)}`, 9);
      expect(got.checks[0]).toEqual({ kind: "break_tackle", tackler: "t-a" });
      if (got.checks.length > 1) expect(got.checks[1]).toEqual({ kind: "pursuit_angle", tackler: "t-b" });
      expect(got.yards).toBeGreaterThanOrEqual(9);
    }
  });
});

// ---- the plays -------------------------------------------------------------------------------------

type Of<T extends MatchEvent["type"]> = Extract<MatchEvent, { type: T }>;
const all = <T extends MatchEvent["type"]>(events: readonly MatchEventEnvelope[], type: T): Of<T>[] =>
  events.flatMap((e) => (e.event.type === type ? [e.event as unknown as Of<T>] : []));

interface Played {
  readonly name: string;
  readonly events: readonly MatchEventEnvelope[];
  readonly rushers: ReadonlySet<string>;
}
const mobile = (s: Scenario): Scenario => ({ ...s, state: withQbRatings(s.state, { mobility: 95, improvisation: 95, decisionMaking: 20 }) });
const cache = new Map<string, readonly Played[]>();
function plays(block: ChaseTunables | undefined, seeds = 120): readonly Played[] {
  const key = JSON.stringify([block ?? null, seeds]);
  let got = cache.get(key);
  if (got === undefined) {
    const tunables = block === undefined ? BASE : withBlock(block);
    got = PASS_FIXTURES.flatMap(([name, build]) =>
      Array.from({ length: seeds }, (_, i) => ({
        name: `${name}/${String(i)}`,
        // A quarterback who gets out and tucks it, so there are runs to read.
        events: runPlay(tunables, () => mobile(build()), `chase-${name}-${String(i)}`),
        rushers: new Set(build().calls.defense.rush.map((r) => String(r.rusher))),
      })),
    );
    cache.set(key, got);
  }
  return got;
}
const runs = (list: readonly Played[]) =>
  list.flatMap((p) => all(p.events, "RUN_RESOLUTION").filter((r) => r.payload.carryType === "SCRAMBLE").map((r) => ({ play: p, run: r.payload })));
const startOf = (p: Played): { offense: Record<string, unknown> & { readOrder: string[]; routes: { receiver: string; depthClass: "QUICK" | "SHORT" | "INTERMEDIATE" | "DEEP"; airYards: number }[] } } =>
  all(p.events, "PLAY_START")[0]!.payload as never;
const json = (list: readonly Played[]): string => JSON.stringify(list.map((p) => p.events));
/** Scramble CHECKs rolled in the pocket before the drop floor of the play's first read. */
const earlyEscapes = (list: readonly Played[]): number => {
  const floors = BASE.pocket.cleanPocket!.dropFloor!;
  return list.reduce((n, p) => {
    const start = startOf(p).offense;
    const first = start.routes.find((r) => r.receiver === start.readOrder[0]);
    const floor = first === undefined || first.airYards < 0 ? 0 : floors[first.depthClass];
    return n + all(p.events, "CHECK").filter((c) => c.payload.checkKind === "scramble" && (c as unknown as { tick: number }).tick < floor).length;
  }, 0);
};

describe("chase: in play", () => {
  it("absent and with every part off are the same stream", () => {
    expect(json(plays(OFF, 30))).toBe(json(plays(undefined, 30)));
  });

  it("is deterministic, with each part and all three", () => {
    for (const block of [only({ run: true }), only({ takeoff: true }), CHASE_START]) {
      const first = json(plays(block, 10));
      cache.clear();
      expect(json(plays(block, 10))).toBe(first);
    }
  });

  it("states its parts as PLAY_START's last offense key", () => {
    const offense = startOf(plays(only({ run: true, takeoff: true }), 1)[0]!).offense;
    expect(Object.keys(offense).at(-1)).toBe("chase");
    expect(offense["chase"]).toEqual({ run: true, room: false, takeoff: true });
    expect("chase" in startOf(plays(undefined, 1)[0]!).offense).toBe(false);
  });

  it("starts the run where the first man reaches him, his tackle among its checks", () => {
    const off = runs(plays(undefined));
    expect(off.every((r) => r.run.yardsBeforeContact === 0)).toBe(true);
    const on = runs(plays(only({ run: true })));
    expect(on.length).toBeGreaterThan(15);
    expect(on.some((r) => r.run.yardsBeforeContact < 0)).toBe(true);
    expect(on.some((r) => r.run.yardsBeforeContact > 0)).toBe(true);
    for (const { play, run } of on) {
      const contests = all(play.events, "CHECK").filter((c) => c.payload.checkKind === "break_tackle");
      if (contests.length > 0) expect(run.yards).toBeGreaterThanOrEqual(run.yardsBeforeContact);
    }
  });

  it("has rushers in the chase, blocked men included", () => {
    let rusherFirst = 0;
    for (const { play } of runs(plays(only({ run: true }, { rusherStartSeconds: 0 })))) {
      const first = all(play.events, "CHECK").find((c) => c.payload.checkKind === "break_tackle");
      if (first !== undefined && play.rushers.has(String(first.payload.actors[1]))) rusherFirst += 1;
    }
    expect(rusherFirst).toBeGreaterThan(0);
  });

  it("ends a run met behind the line at the tackle under MET and at his depth under DEPTH", () => {
    // Rushers off at once and a passer from a standstill running straight up: some are met behind the line.
    const slow = { rusherStartSeconds: 0, angleDegrees: 0, tuckSpeedYardsPerSecond: 0 };
    const met = runs(plays(only({ run: true }, slow)));
    const depth = runs(plays(only({ run: true }, { ...slow, lossSpot: "DEPTH" })));
    expect(met.map((r) => r.play.name)).toEqual(depth.map((r) => r.play.name));
    let differ = 0;
    met.forEach((m, i) => {
      const d = depth[i]!;
      expect(m.run.yardsBeforeContact).toBe(d.run.yardsBeforeContact);
      if (m.run.yards > 0) expect(d.run.yards).toBe(m.run.yards);
      else {
        expect(m.run.yards).toBeGreaterThanOrEqual(m.run.yardsBeforeContact);
        expect(d.run.yards).toBeLessThanOrEqual(0);
        if (d.run.yards !== m.run.yards) differ += 1;
      }
    });
    expect(differ).toBeGreaterThan(0);
  });

  it("ranks the deadline's run by the room", () => {
    const at = (pivotYards: number): ChaseTunables => ({ ...only({ run: true, room: true }), room: { on: true, pointsPerYard: 100, pivotYards, maxPoints: 200 } });
    const close = runs(plays(at(100))).length;
    const open = runs(plays(at(-100))).length;
    expect(open).toBeGreaterThan(close);
    // The die still picks: with the run ranked last he tucks it all the same now and then.
    expect(close).toBeGreaterThan(0);
  });

  it("plays today's run when nobody reaches him", () => {
    // A passer placed far outside with no time to run: nobody is within reach at once, and nobody gets there.
    const never = { maxSeconds: 0.001, runLaneOutYards: 22 };
    const off = runs(plays(undefined));
    const on = runs(plays(only({ run: true }, never)));
    expect(on.map((r) => [r.play.name, r.run.yardsBeforeContact, r.run.yards])).toEqual(off.map((r) => [r.play.name, 0, r.run.yards]));
  });

  it("lets no escape out before the drop floor under takeoff", () => {
    expect(earlyEscapes(plays(undefined))).toBeGreaterThan(0);
    expect(earlyEscapes(plays(only({ takeoff: true })))).toBe(0);
    const later = plays(only({ takeoff: true })).flatMap((p) => all(p.events, "CHECK").filter((c) => c.payload.checkKind === "scramble"));
    expect(later.length).toBeGreaterThan(0);
  });

});
