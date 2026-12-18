import { describe, it, expect } from "vitest";
import type { StaffState } from "@ff/contracts";
import {
  buildLeague, capForecast, makeGm, tradeSide, tradeSteps, gmOf,
  FRONT_OFFICE_STYLE, PICK_CURVE, FUTURE_PICK_DIAL, TRADE_STYLE, GM_CURVE_NAMES, TRADE_TRAITS,
  drawFrontOfficeStyle, drawPickCurve, drawFuturePickDial, frontOfficeStyleOf, pickCurveOf, futurePickDialOf, tradeStyleOf, winNowLean,
  holdsTradeTraits, withTradeTraits, holdTradeTraits,
  type LeaguePeople,
} from "../src/index.js";
import type { DayStepContext } from "../src/season/people.js";

// ADR-095 step 7: a GM's trade traits are his for his career, not drawn again each season.
const league = buildLeague("world-traits");
const gms = league.teams.map((t) => makeGm(t, "gm-seed"));
const coach: StaffState = { ...gms[0]!, id: "HC-not-a-gm" as StaffState["id"], role: "HEAD_COACH", displayName: "A head coach" };
const gm = gms[0]!;

function people(shared: boolean): LeaguePeople {
  const staff = [...gms, coach];
  return {
    teams: league.teams, players: [], picks: [], classes: [], freeAgents: [], contracts: [], deadMoney: [],
    staff, coaching: { world: { season: 2026, teams: league.teams, staff: shared ? staff : [...staff], contracts: [] } },
  };
}

describe("a GM's trade traits (ADR-095 step 7)", () => {
  it("are what the reads would draw on the day he is first seen, held as open keys", () => {
    const held = withTradeTraits(gm, "season-a");
    for (const k of TRADE_TRAITS) expect(held.attributes[k]).toBeDefined();
    expect(holdsTradeTraits(held)).toBe(true);
    expect(held.attributes[FRONT_OFFICE_STYLE]).toBe(frontOfficeStyleOf(gm, "season-a"));
    const style = frontOfficeStyleOf(gm, "season-a");
    expect(GM_CURVE_NAMES[held.attributes[PICK_CURVE]!]).toBe(pickCurveOf(gm, "season-a", style));
    expect(held.attributes[FUTURE_PICK_DIAL]).toBe(futurePickDialOf(gm, "season-a", winNowLean(gm, "season-a"), style));
    expect(held.attributes[TRADE_STYLE]).toBe(tradeStyleOf(gm, "season-a"));
    // The rest of his ratings as they were.
    for (const [k, v] of Object.entries(gm.attributes)) expect(held.attributes[k]).toBe(v);
  });

  it("stay his on every later season's seed", () => {
    const held = withTradeTraits(gm, "season-a");
    expect(withTradeTraits(held, "season-b")).toBe(held);
    const side = tradeSide(league.teams[0]!, [held], "season-b");
    expect(side.style).toBe(held.attributes[FRONT_OFFICE_STYLE]);
    expect(side.curve).toBe(GM_CURVE_NAMES[held.attributes[PICK_CURVE]!]);
    expect(side.dial).toBe(held.attributes[FUTURE_PICK_DIAL]);
    // Unheld, a new season's seed draws again: some GM's style differs between the two seeds.
    expect(gms.some((g) => drawFrontOfficeStyle(g, "season-a") !== drawFrontOfficeStyle(g, "season-b"))).toBe(true);
  });

  it("flipped, take 100 less the drawn style, with the chart and dial drawn on the flipped style", () => {
    for (const g of gms.slice(0, 8)) {
      const drawn = drawFrontOfficeStyle(g, "season-a");
      const held = withTradeTraits(g, "season-a", "flipped");
      const style = held.attributes[FRONT_OFFICE_STYLE]!;
      expect(style).toBe(100 - drawn);
      expect(GM_CURVE_NAMES[held.attributes[PICK_CURVE]!]).toBe(drawPickCurve(g, "season-a", style));
      expect(held.attributes[FUTURE_PICK_DIAL]).toBe(drawFuturePickDial(g, "season-a", winNowLean(g, "season-a"), style));
    }
    // A style he already holds is never flipped again.
    const holds: StaffState = { ...gm, attributes: { ...gm.attributes, [FRONT_OFFICE_STYLE]: 70 } };
    expect(withTradeTraits(holds, "season-a", "flipped").attributes[FRONT_OFFICE_STYLE]).toBe(70);
  });

  it("are held for every seated GM in both staff lists, which stay one list when they were one", () => {
    for (const shared of [true, false]) {
      const before = people(shared);
      const after = holdTradeTraits(before, "season-a");
      expect(after).not.toBe(before);
      expect(after.staff === after.coaching!.world.staff).toBe(shared);
      for (const t of league.teams) {
        expect(holdsTradeTraits(gmOf(t.id, after.staff)!)).toBe(true);
        expect(holdsTradeTraits(gmOf(t.id, after.coaching!.world.staff)!)).toBe(true);
      }
      // Anyone not a seated GM is the same object.
      expect(after.staff!.find((s) => s.id === coach.id)).toBe(coach);
      // Held once, a second day changes nothing.
      expect(holdTradeTraits(after, "season-b")).toBe(after);
    }
    const bare: LeaguePeople = { ...people(true), staff: [] };
    expect(holdTradeTraits(bare, "season-a")).toBe(bare);
  });

  it("are held by the trade steps' first step, every day, with the styles as the config draws them", () => {
    const cap = capForecast("cap-seed");
    const step = (styles?: "flipped") => tradeSteps({ rate: () => 50, cap, ...(styles ? { styles } : {}) }).find((s) => s.id === "trade-traits")!;
    const ctx = { seed: "season-a", season: 2026, day: { season: 2026, phase: "OFF_SUMMER", week: 1, day: 1 } } as unknown as DayStepContext;
    const before = people(true);
    const drawn = step().run(before, ctx)!;
    const flipped = step("flipped").run(before, ctx)!;
    expect(drawn.events).toEqual([]);
    for (const t of league.teams) {
      const d = gmOf(t.id, drawn.people.staff)!.attributes[FRONT_OFFICE_STYLE]!;
      expect(gmOf(t.id, flipped.people.staff)!.attributes[FRONT_OFFICE_STYLE]).toBe(100 - d);
    }
    expect(step().run(drawn.people, { ...ctx, seed: "season-b" } as DayStepContext)).toBeUndefined();
    expect(tradeSteps({ rate: () => 50, cap }).map((s) => s.id)[0]).toBe("trade-traits");
  });
});
