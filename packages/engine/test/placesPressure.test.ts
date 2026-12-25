/**
 * ADR-089 distance build, D3b (`pocket.places.pressure`; engine-design.md 3.1 items 1 to 12, 3.3 and 3.5): the status
 * under pressure by distance (counter off, the band floor cut to the time-retired carve-out, the arrival floor by the
 * felt horizon), must act from a felt man, the readers that take the felt clocks (the setter, the urgency, the lane,
 * the side he breaks to, his guess), and the refusal of a forcing rule that is not per rusher.
 */
import { describe, expect, it } from "vitest";
import { playerId } from "@ff/contracts";
import type { MatchEventEnvelope } from "@ff/contracts";
import { mustActByGuess, guessesWithin } from "../src/sim/feel.js";
import type { GuessRule } from "../src/sim/feel.js";
import { pocketStatusFor } from "../src/resolve/pocket.js";
import { climbLaneOpen, rankResponses } from "../src/resolve/pocketMovement.js";
import type { ClimbLaneThreat } from "../src/resolve/pocketMovement.js";
import type { FeltClock } from "../src/resolve/rushThreat.js";
import { rebuiltTick } from "../src/sim/contactTick.js";
import { feltStatusTunables, pocketStatusWithFelt } from "../src/sim/feltStatus.js";
import { PocketRulesError, pocketRulesUnder } from "../src/sim/pocketRules.js";
import { mustActSetter, rankCleanSlide } from "../src/sim/sight.js";
import { resolveCleanPick } from "../src/sim/cleanPocket.js";
import { PLACES_PRESSURE_START } from "../src/tunables.js";
import type { Tunables } from "../src/tunables.js";
import { PASS_FIXTURES, withForcing } from "./pocketTunables.js";
import { placesTree, runPlay, CONED_TREE } from "./placesFixtures.js";
import { GRANTED_S7_L } from "./step7Fixtures.js";

const pressured = placesTree(["pressure"]);
/** The pocket-1 tree the leaf plays on: the half second is its `arrival.collapsingWithinSeconds`. */
const T: Tunables = CONED_TREE;
const HORIZON = 1;
/** The tunables the felt men's floor reads under the leaf (`passPlay.ts`'s `feltTunables`: the bundle's own with the felt PRESSURE horizon). */
const statusT = feltStatusTunables(T, HORIZON);

const felt = (id: string, seconds: number, alignment: "EDGE" | "INTERIOR" = "EDGE", tick = 1): FeltClock => ({
  rusher: playerId(id),
  alignment,
  wonAtTick: tick,
  etaTick: Number((tick + seconds).toFixed(1)),
  rollRef: "",
  engaged: true,
});
const threat = (id: string, seconds: number, alignment: "EDGE" | "INTERIOR" = "EDGE", tick = 1): ClimbLaneThreat => ({
  rusher: playerId(id),
  alignment,
  wonAtTick: tick,
  etaTick: Number((tick + seconds).toFixed(1)),
  rollRef: "r",
  approach: "ARC",
});

describe("D3b: the status by the felt horizon", () => {
  it("the tree reads the half second as the collapsing line", () => {
    expect(T.arrival.collapsingWithinSeconds).toBe(0.5);
  });

  it("a felt man's time reads IMMEDIATE only at 0, COLLAPSING by the half second, PRESSURE inside the horizon, else CLEAN", () => {
    expect(pocketStatusFor(statusT, 0, [], 0)).toBe("IMMEDIATE");
    expect(pocketStatusFor(statusT, 0, [], 0.3)).toBe("COLLAPSING");
    expect(pocketStatusFor(statusT, 0, [], 0.5)).toBe("COLLAPSING");
    expect(pocketStatusFor(statusT, 0, [], 0.6)).toBe("PRESSURE");
    expect(pocketStatusFor(statusT, 0, [], HORIZON)).toBe("PRESSURE");
    expect(pocketStatusFor(statusT, 0, [], 1.1)).toBe("CLEAN");
    expect(pocketStatusFor(statusT, 0, [], undefined)).toBe("CLEAN");
  });

  it("the horizon is the leaf's own dial: a threat past it is no longer PRESSURE (a wider horizon reads it)", () => {
    const wide = { ...T, arrival: { ...T.arrival, pressureWithinSeconds: 2 } } as unknown as Tunables;
    expect(pocketStatusFor(wide, 0, [], 1.4)).toBe("PRESSURE");
    expect(pocketStatusFor(statusT, 0, [], 1.4)).toBe("CLEAN");
  });

  it("the counter is off and a beaten block floors nothing: with no counter and no carved band the status is the arrival floor's alone", () => {
    expect(pocketStatusFor(statusT, 0, [], undefined)).toBe("CLEAN");
  });

  it("the time-retired carve-out (a won rep arrival cannot see) still floors COLLAPSING", () => {
    expect(pocketStatusFor(statusT, 0, ["RUSHER_WINS_REP"], undefined)).toBe("COLLAPSING");
  });

  it("a pile alone never reads IMMEDIATE: a felt time is at least a tenth from the extra yards", () => {
    expect(pocketStatusFor(statusT, 0, [], 0.1)).not.toBe("IMMEDIATE");
  });
});

describe("D3b: the two horizons of the status (Follows kept; the felt PRESSURE horizon is the felt men's alone)", () => {
  const status = (feltSeconds: number, minTta: number | undefined, minFelt: number | undefined): string =>
    pocketStatusWithFelt(T, feltStatusTunables(T, feltSeconds), 0, [], minTta, minFelt);

  it("the bundle's own pressure horizon is Follows' C + (C - I) = 1.0, and the felt dial does not touch it", () => {
    expect(T.arrival.pressureWithinSeconds).toBe(1.0);
    expect(feltStatusTunables(T, 0.7).arrival.pressureWithinSeconds).toBe(0.7);
    expect(T.arrival.pressureWithinSeconds).toBe(1.0);
  });

  it("a free threat at 0.9 s is PRESSURE under any pressureFeltSeconds (Follows kept); at 1.1 s it is CLEAN under any", () => {
    for (const felt of [0.5, 0.7, 1.0, 1.5, 3]) {
      expect(status(felt, 0.9, undefined), `felt ${String(felt)}`).toBe("PRESSURE");
      expect(status(felt, 1.1, undefined), `felt ${String(felt)}`).toBe("CLEAN");
    }
  });

  it("a felt man at 0.8 s is PRESSURE at pressureFeltSeconds 1.0 and CLEAN at 0.7", () => {
    expect(status(1.0, undefined, 0.8)).toBe("PRESSURE");
    expect(status(0.7, undefined, 0.8)).toBe("CLEAN");
    expect(status(0.8, undefined, 0.8)).toBe("PRESSURE");
  });

  it("IMMEDIATE and COLLAPSING read the bundle's own I and C for a felt man too, whatever the felt horizon", () => {
    for (const felt of [0.5, 0.7, 1.0, 2]) {
      expect(status(felt, undefined, 0.5)).toBe("COLLAPSING");
      expect(status(felt, undefined, 0.3)).toBe("COLLAPSING");
      expect(status(felt, undefined, 0)).toBe("IMMEDIATE");
    }
  });

  it("the status is the worst of the two floors: a farther felt man never softens a nearer threat, nor the reverse", () => {
    expect(status(1.0, 0.4, 0.9)).toBe("COLLAPSING");
    expect(status(1.0, 0.9, 0.4)).toBe("COLLAPSING");
    expect(status(0.7, 0.9, 0.8)).toBe("PRESSURE");
    expect(status(1.0, undefined, undefined)).toBe("CLEAN");
  });

  it("with no felt man it is exactly pocketStatusFor on the bundle's own tunables", () => {
    for (const tta of [undefined, 0, 0.4, 0.9, 1.4]) expect(status(0.5, tta, undefined)).toBe(pocketStatusFor(T, 0, [], tta));
  });

  it("the rebuild after a shed reads the same split: a threat by the bundle's horizon, a felt man by the felt horizon", () => {
    const inputs = { highest: 0, previousBands: [] };
    const base = { tunables: T, tick: 1, status: inputs, forcing: "PER_RUSHER" as const, sees: () => true };
    const narrow = feltStatusTunables(T, 0.7);
    expect(rebuiltTick({ ...base, live: [threat("t", 0.9)], feltTunables: narrow, felt: [felt("f", 3)] }).pocket).toBe("PRESSURE");
    expect(rebuiltTick({ ...base, live: [], feltTunables: narrow, felt: [felt("f", 0.8)] }).pocket).toBe("CLEAN");
    expect(rebuiltTick({ ...base, live: [], feltTunables: feltStatusTunables(T, 1.0), felt: [felt("f", 0.8)] }).pocket).toBe("PRESSURE");
  });

  it("a pressureFeltSeconds below arrival.collapsingWithinSeconds is refused by name: the felt PRESSURE band would be empty", () => {
    const refusal = (seconds: number): string => {
      try {
        pocketRulesUnder(placesTree(["pressure"], { pressure: { ...PLACES_PRESSURE_START, pressureFeltSeconds: seconds } }), GRANTED_S7_L);
      } catch (e) {
        return (e as Error).message;
      }
      return "";
    };
    expect(refusal(0.4)).toContain("pocket.places.pressure.pressureFeltSeconds");
    expect(refusal(0.4)).toContain("arrival.collapsingWithinSeconds");
    expect(refusal(0.49)).toContain("PRESSURE band would be empty");
    expect(refusal(0.5)).toBe("");
    expect(refusal(1.0)).toBe("");
  });
});

/** The nearest within the half second among threats and felt men, as `passPlay.ts` reads it (`mustActSetter` over both lists). */
const over = (
  tunables: Tunables,
  registered: readonly ClimbLaneThreat[],
  felts: readonly FeltClock[],
  tick: number,
  guess?: GuessRule,
): { nearest: ClimbLaneThreat | FeltClock | undefined; threat: ClimbLaneThreat | undefined } => {
  const nearest = mustActSetter<ClimbLaneThreat | FeltClock>(tunables, [...registered, ...felts], tick, guess);
  return { nearest, threat: nearest === undefined || "engaged" in nearest ? undefined : nearest };
};

describe("D3b: must act from a felt man", () => {
  it("the nearest of the registered threats and the felt men within the half second sets it; none outside", () => {
    const got = over(T, [threat("t1", 0.4)], [felt("f1", 0.3)], 1);
    expect(got.nearest?.rusher).toBe(playerId("f1"));
    expect(got.threat).toBeUndefined();
    const out = over(T, [threat("t1", 0.4)], [felt("f1", 0.7)], 1);
    expect(out.nearest?.rusher).toBe(playerId("t1"));
    expect(out.threat?.rusher).toBe(playerId("t1"));
    const none = over(T, [], [felt("f1", 0.8)], 1);
    expect(none.nearest).toBeUndefined();
    expect(none.threat).toBeUndefined();
  });

  it("a felt man at exactly the half second sets it; ties go to EDGE, then the rusher's id", () => {
    expect(over(T, [], [felt("a", 0.5, "INTERIOR"), felt("b", 0.5, "EDGE")], 1).nearest?.rusher).toBe(playerId("b"));
    expect(over(T, [threat("z", 0.5, "EDGE")], [felt("a", 0.5, "EDGE")], 1).nearest?.rusher).toBe(playerId("a"));
    expect(over(T, [threat("a", 0.5, "EDGE")], [felt("z", 0.5, "EDGE")], 1).nearest?.rusher).toBe(playerId("a"));
  });

  it("with no felt men it is today's setter, a threat", () => {
    const got = over(T, [threat("t1", 0.4), threat("t2", 0.2)], [], 1);
    expect(got.threat?.rusher).toBe(playerId("t2"));
    expect(got.nearest).toBe(got.threat);
  });

  const rule: GuessRule = {
    reading: "TO_THE_TENTH",
    halfTenths: 5,
    // A big miss on every man, so a guess read by his miss is far off the truth.
    missOf: () => 60,
  } as unknown as GuessRule;

  it("under his guess a felt man's time is read by the truth, never guessed: his miss is 0 for a man in his block", () => {
    const f = felt("f", 0.4);
    expect(guessesWithin(rule, f, 1, 5)).toBe(true);
    // The same clock as a threat, with a miss of 60 percent, is guessed at 0.6 and is not within the half second.
    expect(guessesWithin(rule, { rusher: f.rusher, etaTick: f.etaTick }, 1, 5)).toBe(false);
    expect(mustActByGuess(rule, [f], undefined, 1)).toBe(true);
    expect(over(T, [], [f], 1, rule).nearest?.rusher).toBe(f.rusher);
  });

  it("the rebuild after a shed reads the felt men too: the status over threats and felt men by the horizon, must act by the first minimum", () => {
    const inputs = { highest: 0, previousBands: [] };
    const base = { tunables: T, live: [threat("t", 2)], tick: 1, status: inputs, forcing: "PER_RUSHER" as const, sees: () => true };
    const without = rebuiltTick({ ...base, feltTunables: statusT, felt: [] });
    expect(without.pocket).toBe("CLEAN");
    expect(without.forced).toBe(false);
    const withFelt = rebuiltTick({ ...base, feltTunables: statusT, felt: [felt("f", 0.4)] });
    expect(withFelt.pocket).toBe("COLLAPSING");
    expect(withFelt.forced).toBe(true);
    // Never a threat: the list and its minimum are the threats'.
    expect(withFelt.threats).toHaveLength(1);
    expect(withFelt.minTta).toBe(2);
    const far = rebuiltTick({ ...base, feltTunables: statusT, felt: [felt("f", 0.8)] });
    expect(far.pocket).toBe("PRESSURE");
    expect(far.forced).toBe(false);
  });
});

describe("D3b: the urgency and the lane", () => {
  const { state } = PASS_FIXTURES[0]![1]();
  const qb = state.players[String(state.quarterback)]!;

  it("a felt man's clock joins the urgency", () => {
    const args = { tunables: T, qb, tick: 1, threats: [] as ClimbLaneThreat[], climbLane: "FRONT" as const, stepUpsUsed: 0, throwawayAvailable: false };
    const calm = rankResponses(args);
    const hurried = rankResponses({ ...args, felt: [felt("f", 0.3)] });
    expect(hurried.urgency).toBeGreaterThan(calm.urgency);
    expect(rankResponses({ ...args, felt: [] }).urgency).toBe(calm.urgency);
  });

  it("a felt man in front shuts the climb lane; with the flag false or absent it is as today", () => {
    expect(climbLaneOpen(T, [], 0, "FRONT")).toBe(true);
    expect(climbLaneOpen(T, [], 0, "FRONT", false)).toBe(true);
    expect(climbLaneOpen(T, [], 0, "FRONT", true)).toBe(false);
    expect(climbLaneOpen(T, [], 0, "INTERIOR", true)).toBe(false);
  });

  it("the ranked list loses STEP_UP when the lane is shut, and the clean pick's list and slide carry it", () => {
    const args = { tunables: T, qb, tick: 1, threats: [] as ClimbLaneThreat[], climbLane: "FRONT" as const, stepUpsUsed: 0, throwawayAvailable: false };
    expect(rankResponses(args).ranked.some((r) => r.response === "STEP_UP")).toBe(true);
    expect(rankResponses({ ...args, laneShut: true }).ranked.some((r) => r.response === "STEP_UP")).toBe(false);
    expect(rankCleanSlide({ tunables: T, qb, tick: 1, threats: [], climbLane: "FRONT", stepUpsUsed: 0, escapeOffered: true }).map((r) => r.response)).toContain("ESCAPE");
    const shut = rankCleanSlide({ tunables: T, qb, tick: 1, threats: [], climbLane: "FRONT", stepUpsUsed: 0, escapeOffered: true, laneShut: true });
    // ESCAPE then carries the no-climb-lane bonus: its appeal is higher with the lane shut.
    const open = rankCleanSlide({ tunables: T, qb, tick: 1, threats: [], climbLane: "FRONT", stepUpsUsed: 0, escapeOffered: true });
    expect(shut.find((r) => r.response === "ESCAPE")!.appeal).toBeGreaterThan(open.find((r) => r.response === "ESCAPE")!.appeal);
    expect(resolveCleanPick).toBeTypeOf("function");
  });
});

describe("D3b: the refusal", () => {
  it("pressure by distance is refused under a forcing rule that is not per rusher", () => {
    const bad = withForcing(pressured, { rule: "COUNTER_LESS_SEEN" } as never);
    let message = "";
    try {
      pocketRulesUnder(bad, GRANTED_S7_L);
    } catch (e) {
      expect(e).toBeInstanceOf(PocketRulesError);
      message = (e as Error).message;
    }
    expect(message).toContain("PER_RUSHER");
  });

  it("plays under PER_RUSHER", () => {
    expect(() => pocketRulesUnder(pressured, GRANTED_S7_L)).not.toThrow();
    expect(CONED_TREE.pocket.forcing?.rule).toBe("PER_RUSHER");
  });
});

type Env = MatchEventEnvelope;
const tickOfEvent = (e: Env): number | undefined => {
  const t = (e.event as { tick?: unknown }).tick;
  return typeof t === "number" ? t : undefined;
};

describe("D3b: games under pressure by distance", () => {
  const SEEDS = 6;

  it("the same seed twice is the same stream", () => {
    for (const [name, build] of PASS_FIXTURES) {
      const seed = `press-det-${name}`;
      expect(JSON.stringify(runPlay(pressured, build, seed))).toBe(JSON.stringify(runPlay(pressured, build, seed)));
    }
  });

  it("a status above CLEAN always has a reason in the stream: a threat published, a man felt (a felt look that registered), or a won rep arrival could not see; a felt man is never a RUSH_THREAT", () => {
    let statuses = 0;
    let nonClean = 0;
    for (const [name, build] of PASS_FIXTURES) {
      for (let i = 0; i < SEEDS; i++) {
        const stream = runPlay(pressured, build, `press-reason-${name}-${i}`, { pileInFront: i % 2 === 1 });
        let reasons = 0;
        for (const e of stream) {
          if (e.event.type === "RUSH_THREAT") {
            reasons += 1;
            expect((e.event.payload as { rollRef?: string }).rollRef ?? "").not.toMatch(/:felt$/);
          }
          if (e.event.type === "CHECK") {
            const c = e.event.payload as { checkKind: string; band: string; roll: { rngLabel: string } };
            if (c.checkKind === "pocket_sense" && c.roll.rngLabel.endsWith(":felt") && c.band !== "MISSED") reasons += 1;
            if (c.checkKind === "pass_rush_tick" && c.band === "RUSHER_WINS_REP") reasons += 1;
          }
          if (e.event.type === "POCKET_STATUS") {
            statuses += 1;
            const status = (e.event.payload as { status: string }).status;
            if (status !== "CLEAN") {
              nonClean += 1;
              expect(reasons, `${name} ${i} tick ${String(tickOfEvent(e))}`).toBeGreaterThan(0);
            }
          }
        }
      }
    }
    expect(statuses).toBeGreaterThan(0);
    expect(nonClean).toBeGreaterThan(0);
  });

  it("a sweep with the push on as well: nothing throws and each play replays byte for byte", () => {
    const tree = placesTree(["pressure", "push"]);
    for (const [name, build] of PASS_FIXTURES) {
      for (let i = 0; i < 4; i++) {
        const seed = `press-sweep-${name}-${i}`;
        const a = runPlay(tree, build, seed, { pileInFront: i % 2 === 0 });
        expect(JSON.stringify(a)).toBe(JSON.stringify(runPlay(tree, build, seed, { pileInFront: i % 2 === 0 })));
      }
    }
  });

  it("without the leaf the stream has no felt look and the counter is the line battle's own", () => {
    const plain = placesTree([]);
    for (const [name, build] of PASS_FIXTURES) {
      const stream = runPlay(plain, build, `press-off-${name}`);
      const feltLooks = stream.filter((e) => e.event.type === "CHECK" && (e.event.payload as { roll?: { rngLabel?: string } }).roll?.rngLabel?.endsWith(":felt"));
      expect(feltLooks).toHaveLength(0);
    }
  });
});
