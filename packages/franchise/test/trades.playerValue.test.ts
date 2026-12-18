import { describe, it, expect } from "vitest";
import { staffId } from "@ff/contracts";
import {
  PLAYER_VALUE, BIAS, netSurplus, biasFactor, styleRead, pickUnitDollars, toPickUnits, equivalentPick, objectiveValue,
  drawFrontOfficeStyle, frontOfficeStyleOf, FRONT_OFFICE_STYLE,
} from "../src/index.js";

// ADR-095 §3 (step 4): a player's worth to a team, in net surplus value.
const M = 1_000_000;

describe("net surplus value (§3.1)", () => {
  it("sums help less cost over the seasons, later ones marked down; an overpaid man is below zero", () => {
    const seasons = [{ help: 20 * M, cost: 10 * M }, { help: 20 * M, cost: 10 * M }];
    expect(netSurplus({ seasons })).toBeCloseTo(10 * M + PLAYER_VALUE.seasonDiscount * 10 * M, 0);
    expect(netSurplus({ seasons: [{ help: 5 * M, cost: 25 * M }] })).toBeLessThan(0);
  });

  it("the stance tilts this season only; a buyer pays more for help now (owner's Q2 a)", () => {
    const seasons = [{ help: 20 * M, cost: 10 * M }, { help: 20 * M, cost: 10 * M }];
    const hold = netSurplus({ seasons });
    expect(netSurplus({ seasons, stance: "BUY" }) - hold).toBeCloseTo(0.25 * 20 * M, 0);
    expect(netSurplus({ seasons, stance: "SELL" }) - hold).toBeCloseTo(-0.25 * 20 * M, 0);
  });

  it("a rental counts the weeks left, plus the inside track when the buyer means to extend him", () => {
    const rental = netSurplus({ seasons: [{ help: 6 * M, cost: 4 * M }] });
    expect(netSurplus({ seasons: [{ help: 6 * M, cost: 4 * M }], extensionSurplus: 10 * M })).toBeCloseTo(rental + PLAYER_VALUE.insideTrack * 10 * M, 0);
    expect(netSurplus({ seasons: [{ help: 6 * M, cost: 4 * M }], compPick: 1 * M, seatCost: 0.5 * M })).toBeCloseTo(rental + 0.5 * M, 0);
  });

  it("the franchise quarterback carries a scarcity premium on his help (the owner's QB exception)", () => {
    const seasons = [{ help: 50 * M, cost: 45 * M }];
    expect(netSurplus({ seasons, franchiseQb: true })).toBeCloseTo(netSurplus({ seasons }) + PLAYER_VALUE.franchiseQb * 50 * M, 0);
  });
});

describe("own-player biases (§3.2) and style (§3.3)", () => {
  const traditional = 0, analytic = 100;

  it("a GM values a man he brought in more, the more he spent; analytics strips most of it", () => {
    const top = biasFactor({ own: true, broughtIn: true, spent: 1, style: traditional });
    const cheap = biasFactor({ own: true, broughtIn: true, spent: 0, style: traditional });
    expect(top).toBeCloseTo(1 + BIAS.endowment[1], 9);
    expect(top).toBeGreaterThan(cheap);
    expect(biasFactor({ own: true, broughtIn: true, spent: 1, style: analytic }) - 1).toBeCloseTo((top - 1) * (1 - BIAS.analyticStrip), 9);
  });

  it("outside men carry unknowns; the athletic non-producer is the exception ('we can fix him')", () => {
    expect(biasFactor({ own: false, riskAversion: 1, style: traditional })).toBeLessThan(1);
    expect(biasFactor({ own: false, riskAversion: 0, rawNotProducing: true, faithInStaff: 1, style: traditional })).toBeGreaterThan(1);
  });

  it("a new GM discounts the old regime's men, fading as they become his; the hot seat holds proven veterans", () => {
    expect(biasFactor({ own: true, broughtIn: false, seasonsSinceHire: 0, style: traditional })).toBeCloseTo(1 - BIAS.newRegime.discount, 9);
    expect(biasFactor({ own: true, broughtIn: false, seasonsSinceHire: 2, style: traditional })).toBe(1);
    expect(biasFactor({ own: true, proven: true, pressure: 1, style: traditional })).toBeCloseTo(1 + BIAS.hotSeat, 9);
  });

  it("the traditional GM reads a man's own hidden curve better, most for his own men; the analytic GM reads the typical one", () => {
    const x = { typicalChange: -2, ownCurveChange: 1 };
    expect(styleRead({ ...x, own: true, style: analytic })).toBe(-2);
    const own = styleRead({ ...x, own: true, style: traditional });
    const outside = styleRead({ ...x, own: false, style: traditional });
    expect(own).toBeGreaterThan(outside);
    expect(outside).toBeGreaterThan(-2);
  });

  it("style is drawn once per man, fixed by seed, and a held value wins", () => {
    const gm = { id: staffId("GM-7"), attributes: {} };
    expect(drawFrontOfficeStyle(gm, "s")).toBe(drawFrontOfficeStyle(gm, "s"));
    expect(frontOfficeStyleOf({ ...gm, attributes: { [FRONT_OFFICE_STYLE]: 83 } }, "s")).toBe(83);
    const all = Array.from({ length: 300 }, (_, i) => drawFrontOfficeStyle({ id: staffId(`G${i}`) }, "s"));
    expect(Math.min(...all)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...all)).toBeLessThanOrEqual(100);
    expect(Math.abs(all.reduce((s, v) => s + v, 0) / all.length - 50)).toBeLessThan(4);
  });
});

describe("players and picks in one currency", () => {
  it("a man's surplus matches a pick: the first pick's surplus is one unit", () => {
    const cap = 300 * M;
    expect(toPickUnits(pickUnitDollars(cap), cap)).toBe(1);
    expect(equivalentPick(1)).toBe(1);
    const half = toPickUnits(pickUnitDollars(cap) * objectiveValue(18), cap);
    expect(equivalentPick(half)).toBe(18);
    expect(equivalentPick(0)).toBeUndefined();
  });
});
