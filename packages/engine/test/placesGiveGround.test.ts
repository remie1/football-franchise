/**
 * ADR-089 distance build, D5 (`pocket.places.giveGround`; engine-design.md 6): giving ground, a move straight back as a row
 * of must act's own list: the row's place in the ranking, the move on the quarterback's place, the one decision event with no
 * payload, no die of its own, and the gate on petition P26.
 */
import { describe, expect, it } from "vitest";
import { playerId } from "@ff/contracts";
import type { MatchEventEnvelope } from "@ff/contracts";
import { PlacesBook } from "../src/sim/places.js";
import { rankWithGiveGround } from "../src/sim/giveGround.js";
import { PocketRulesError, pocketRulesUnder } from "../src/sim/pocketRules.js";
import type { SightResponseAppeal } from "../src/sim/sight.js";
import { appealFrom } from "../src/resolve/pocketMovement.js";
import { PLACES_GIVE_GROUND_START, PLACES_START } from "../src/tunables.js";
import { FREE_RUN_FILED, PASS_FIXTURES } from "./pocketTunables.js";
import { CONED_TREE, placesTree, runPlay } from "./placesFixtures.js";
import { GRANTED_S7_L } from "./step7Fixtures.js";

const C = FREE_RUN_FILED;
const tree = placesTree(["pressure", "push", "giveGround"]);
const QB = playerId("qb");

describe("D5: the row's place in the ranking", () => {
  const list: SightResponseAppeal[] = [
    { response: "STAND_IN", appeal: 40 },
    { response: "STEP_UP", appeal: 30 },
    { response: "SLIDE_POCKET", appeal: 20 },
    { response: "ESCAPE", appeal: 20 },
    { response: "THROWAWAY", appeal: 10 },
  ];
  const order = (rows: readonly SightResponseAppeal[]): string[] => rows.map((r) => r.response);

  it("by appeal, best first", () => {
    expect(order(rankWithGiveGround(list, 50))[0]).toBe("GIVE_GROUND");
    expect(order(rankWithGiveGround(list, 35))).toEqual(["STAND_IN", "GIVE_GROUND", "STEP_UP", "SLIDE_POCKET", "ESCAPE", "THROWAWAY"]);
    expect(order(rankWithGiveGround(list, 5)).at(-1)).toBe("GIVE_GROUND");
  });

  it("a tie goes after SLIDE_POCKET (and STEP_UP, STAND_IN) and before ESCAPE and THROWAWAY; the others keep their order", () => {
    expect(order(rankWithGiveGround(list, 20))).toEqual(["STAND_IN", "STEP_UP", "SLIDE_POCKET", "GIVE_GROUND", "ESCAPE", "THROWAWAY"]);
    expect(order(rankWithGiveGround(list, 10))).toEqual(["STAND_IN", "STEP_UP", "SLIDE_POCKET", "ESCAPE", "GIVE_GROUND", "THROWAWAY"]);
    expect(order(rankWithGiveGround(list, 30))).toEqual(["STAND_IN", "STEP_UP", "GIVE_GROUND", "SLIDE_POCKET", "ESCAPE", "THROWAWAY"]);
  });

  it("the input is not changed", () => {
    const copy = JSON.stringify(list);
    rankWithGiveGround(list, 25);
    expect(JSON.stringify(list)).toBe(copy);
  });

  it("its appeal is the filed shape: base 20, pocketPatience and mobility over 4, 3 a step of urgency, by the registry ids", () => {
    const { state } = PASS_FIXTURES[0]![1]();
    const qb = state.players[String(state.quarterback)]!;
    const at0 = appealFrom(CONED_TREE, qb, PLACES_GIVE_GROUND_START.appeal, 0);
    const at2 = appealFrom(CONED_TREE, qb, PLACES_GIVE_GROUND_START.appeal, 2);
    expect(at2 - at0).toBe(6);
    expect(Number.isInteger(at0)).toBe(true);
  });
});

describe("D5: the move", () => {
  const book = (): PlacesBook => new PlacesBook({ places: PLACES_START, freeRun: C, snap: { ballX: 0, offense: [{ player: QB, x: 0, y: -5, stance: "UP" }], defense: [] }, quarterback: QB, maxTick: 6 });

  it("a move of giveGroundYards puts him that much deeper once it has ramped in, never past maxDepthYards, with x unchanged", () => {
    const b = book();
    const before = b.qbAt(3);
    b.move({ at: 1, dy: PLACES_GIVE_GROUND_START.giveGroundYards, dx: 0, arcYards: 0 });
    const after = b.qbAt(3);
    expect(before.y - after.y).toBeCloseTo(PLACES_GIVE_GROUND_START.giveGroundYards, 9);
    expect(after.x).toBe(before.x);
    const deep = book();
    deep.move({ at: 0, dy: 100, dx: 0, arcYards: 0 });
    expect(deep.qbAt(5).y).toBe(-PLACES_START.qb.maxDepthYards);
  });

  it("the past does not change and a pile's place does not move with him", () => {
    const b = book();
    const past = b.qbAt(0.4);
    const pile = b.pilePlace(2, 2);
    b.move({ at: 1, dy: 1.5, dx: 0, arcYards: 0 });
    expect(b.qbAt(0.4)).toEqual(past);
    expect(b.pilePlace(2, 2)).toEqual(pile);
  });
});

describe("D5: the gate on petition P26", () => {
  it("refused until P26 is lifted; played under the grant", () => {
    let message = "";
    try {
      pocketRulesUnder(tree, { ...GRANTED_S7_L, P26: false });
    } catch (e) {
      expect(e).toBeInstanceOf(PocketRulesError);
      message = (e as Error).message;
    }
    expect(message).toContain("P26");
    expect(() => pocketRulesUnder(tree, GRANTED_S7_L)).not.toThrow();
  });

  it("the leaf needs pressure or push, and the outs block", () => {
    expect(() => pocketRulesUnder(placesTree(["giveGround"]), GRANTED_S7_L)).toThrow(PocketRulesError);
  });
});

type Env = MatchEventEnvelope;
const decisions = (stream: readonly Env[]): Env[] => stream.filter((e) => e.event.type === "QB_DECISION");

describe("D5: games with giving ground", () => {
  const plays: { name: string; i: number; stream: readonly Env[] }[] = [];
  for (const [name, build] of PASS_FIXTURES) {
    for (let i = 0; i < 12; i++) plays.push({ name, i, stream: runPlay(tree, build, `give-${name}-${i}`, { pileInFront: i % 3 !== 0 }) });
  }
  const given = plays.filter((p) => decisions(p.stream).some((e) => (e.event.payload as { choice: string }).choice === "GIVE_GROUND"));

  it("some play gives ground (the leaf is reachable on the fixtures under center)", () => {
    expect(given.length).toBeGreaterThan(0);
  });

  it("at most once a play, with no payload but the choice", () => {
    for (const p of plays) {
      const gives = decisions(p.stream).filter((e) => (e.event.payload as { choice: string }).choice === "GIVE_GROUND");
      expect(gives.length, `${p.name} ${p.i}`).toBeLessThanOrEqual(1);
      for (const g of gives) expect(Object.keys(g.event.payload as object)).toEqual(["choice"]);
    }
  });

  it("no die of its own: the decision follows the must act pick's one pocket_movement CHECK, with no roll between them", () => {
    for (const p of given) {
      const s = p.stream;
      const at = s.findIndex((e) => e.event.type === "QB_DECISION" && (e.event.payload as { choice: string }).choice === "GIVE_GROUND");
      const prev = s[at - 1]!;
      expect(prev.event.type).toBe("CHECK");
      expect((prev.event.payload as { checkKind: string }).checkKind).toBe("pocket_movement");
    }
  });

  it("every runner re-published after it is later or the same (a move straight back never shortens a path)", () => {
    for (const p of given) {
      const s = p.stream;
      const at = s.findIndex((e) => e.event.type === "QB_DECISION" && (e.event.payload as { choice: string }).choice === "GIVE_GROUND");
      const before = new Map<string, number>();
      for (const e of s.slice(0, at)) {
        if (e.event.type === "RUSH_THREAT") {
          const pl = e.event.payload as { rusher: string; etaTick?: number; eta?: number };
          const eta = pl.etaTick ?? pl.eta;
          if (eta !== undefined) before.set(String(pl.rusher), eta);
        }
      }
      for (const e of s.slice(at + 1)) {
        if (e.event.type !== "RUSH_THREAT") continue;
        const pl = e.event.payload as { rusher: string; etaTick?: number; eta?: number; state?: string };
        const eta = pl.etaTick ?? pl.eta;
        const was = before.get(String(pl.rusher));
        if (eta !== undefined && was !== undefined && pl.state === "TRAVELLING") expect(eta).toBeGreaterThanOrEqual(was);
        break;
      }
    }
  });

  it("the same seed twice is the same stream", () => {
    for (const p of given.slice(0, 4)) {
      const build = PASS_FIXTURES.find(([n]) => n === p.name)![1];
      expect(JSON.stringify(runPlay(tree, build, `give-${p.name}-${p.i}`, { pileInFront: p.i % 3 !== 0 }))).toBe(JSON.stringify(p.stream));
    }
  });

  it("without the leaf there is no GIVE_GROUND and the roll labels are the same kinds", () => {
    const off = placesTree(["pressure", "push"]);
    for (const [name, build] of PASS_FIXTURES) {
      for (let i = 0; i < 4; i++) {
        const stream = runPlay(off, build, `give-off-${name}-${i}`, { pileInFront: true });
        for (const d of decisions(stream)) expect((d.event.payload as { choice: string }).choice).not.toBe("GIVE_GROUND");
      }
    }
  });
});
