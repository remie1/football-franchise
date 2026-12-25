import { describe, it, expect } from "vitest";
import { staffTurnoverCheck } from "../src/index.js";

/**
 * ADR-080 C5: coaching turnover against the REPORTED NFL figures (ADR-080 provenance table). One seed
 * and 30 offseasons; the bands are wide enough for any seed, narrow enough to catch a broken rule.
 */
describe("the turnover check (ADR-080 C5)", () => {
  const r = staffTurnoverCheck({ seed: "staff-check-test", seasons: 30 });
  const s = r.summary;
  const src = (k: keyof typeof s.hcSourceShares) => s.hcSourceShares[k] ?? 0;

  it("changes about as many head coaches and coordinators a year as the NFL", () => {
    expect(r.perSeason).toHaveLength(30);
    expect(s.changesPerYear.HEAD_COACH.mean).toBeGreaterThan(5); // NFL about 7
    expect(s.changesPerYear.HEAD_COACH.mean).toBeLessThan(9);
    expect(s.changesPerYear.OC.mean).toBeGreaterThan(9); // NFL 10, 18, 16
    expect(s.changesPerYear.OC.mean).toBeLessThan(17);
    expect(s.changesPerYear.DC.mean).toBeGreaterThan(8); // NFL 11
    expect(s.changesPerYear.DC.mean).toBeLessThan(15);
    expect(s.hcTenure.mean).toBeGreaterThan(3.5);
    expect(s.hcTenure.mean).toBeLessThan(6.5);
  });

  it("counts how much teams differ in head coach changes, over a 24-season window as the real spread is counted (ADR-102 step 5)", () => {
    expect(s.hcSpread).toBeDefined();
    expect(s.hcSpread!.windows).toBe(1);
    expect(s.hcSpread!.perTeam).toBeGreaterThan(3.5); // NFL 2002-2025: 4.75 a team
    expect(s.hcSpread!.perTeam).toBeLessThan(7.5);
    expect(s.hcSpread!.sd).toBeGreaterThan(0.8); // NFL 1.94
    expect(s.hcSpread!.sd).toBeLessThan(3.5);
    expect(s.hcSpread!.withMidseasonSd).toBeGreaterThanOrEqual(s.hcSpread!.sd - 0.5);
    expect(staffTurnoverCheck({ seed: "staff-check-test", seasons: 3 }).summary.hcSpread).toBeUndefined();
  });

  it("with the presidents' patience (ADR-102 step 5), keeps the year's changes in the same bands and the run its own", () => {
    const p = staffTurnoverCheck({ seed: "staff-check-test", seasons: 30, president: true });
    expect(p.perSeason).not.toEqual(r.perSeason);
    expect(p.summary.changesPerYear.HEAD_COACH.mean).toBeGreaterThan(5);
    expect(p.summary.changesPerYear.HEAD_COACH.mean).toBeLessThan(9);
    expect(p.summary.hcSpread!.windows).toBe(1);
    expect(staffTurnoverCheck({ seed: "staff-check-test", seasons: 4, president: true }).perSeason).toEqual(p.perSeason.slice(0, 4));
  });

  it("hires head coaches mostly from coordinators and earlier head coaches, a few from college", () => {
    expect(src("OC") + src("DC")).toBeGreaterThan(0.3); // NFL 47%
    expect(src("OC")).toBeGreaterThan(src("DC")); // NFL 28% to 19%
    expect(src("RETREAD") + src("OUT_OF_WORK")).toBeGreaterThan(0.15); // NFL 26%
    expect(src("RETREAD") + src("OUT_OF_WORK")).toBeLessThan(0.45);
    expect(src("COLLEGE")).toBeLessThan(0.25); // NFL about 10%
  });

  it("keeps the ruler anchored, the pool stocked and the disguise habit near the owner's band", () => {
    expect(s.anchor.coordinatorAverageSkill).toBeGreaterThan(47);
    expect(s.anchor.coordinatorAverageSkill).toBeLessThan(53);
    expect(s.anchor.headCoachAverageSkill).toBeGreaterThan(s.anchor.coordinatorAverageSkill);
    expect(Math.abs(s.dcDisguiseMean.atStart - 0.315)).toBeLessThan(1e-9);
    expect(s.dcDisguiseMean.min).toBeGreaterThan(0.25);
    expect(s.dcDisguiseMean.max).toBeLessThan(0.38);
    expect(s.poolSize.min).toBeGreaterThan(250);
    expect(s.meanHcAge.mean).toBeGreaterThan(44);
    expect(s.meanHcAge.mean).toBeLessThan(57);
    expect(s.treeShareOfCoordinatorHires).toBeGreaterThan(0.15);
    // Most fired head coaches never step down (ADR-080 §7.1); without that rule 20-29 OCs were.
    expect(s.exHeadCoaches.OC.mean).toBeLessThan(20);
    expect(s.exHeadCoaches.DC.mean).toBeLessThan(14);
  });

  it("is the same report for the same seed", () => {
    expect(staffTurnoverCheck({ seed: "staff-check-test", seasons: 3 }).perSeason)
      .toEqual(r.perSeason.slice(0, 3));
  }, 30_000);
});

describe("the win-now rows (ADR-094 step 7)", () => {
  const r = staffTurnoverCheck({ seed: "staff-check-win-now", seasons: 4, gms: true, views: true, winNow: true });
  it("reads every team every week but the last, and counts the deadline's stances once a team", () => {
    for (const p of r.perSeason) {
      const w = p.winNow!;
      expect(w.teamWeeks).toBe(32 * 17);
      expect(w.deadlineStances.BUY + w.deadlineStances.HOLD + w.deadlineStances.SELL).toBe(32);
      expect(w.heat.POLITE + w.heat.OPEN_ARGUMENT + w.heat.RIFT).toBe(w.argued);
      expect(w.argued).toBeGreaterThan(0);
      expect(w.overruled).toBeLessThanOrEqual(w.argued);
      expect(w.deadlineSplits).toBeLessThanOrEqual(32);
      expect(Object.values(w.pairWords).reduce((a, b) => a + b, 0)).toBeGreaterThan(0);
    }
    expect(r.summary.winNow!.total.argued).toBe(r.perSeason.reduce((n, p) => n + p.winNow!.argued, 0));
  });
  it("is the same with the same seed, and leaves the rows out unless asked", () => {
    expect(staffTurnoverCheck({ seed: "staff-check-win-now", seasons: 4, gms: true, views: true, winNow: true }).perSeason).toEqual(r.perSeason);
    const plain = staffTurnoverCheck({ seed: "staff-check-win-now", seasons: 2, gms: true, views: true });
    expect(plain.perSeason.every((p) => p.winNow === undefined)).toBe(true);
    expect(plain.summary.winNow).toBeUndefined();
  });
});
