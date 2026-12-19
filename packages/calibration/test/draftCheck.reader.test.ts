import { describe, it, expect } from "vitest";
import type { FranchiseEvent, PlayerState, Position, Team } from "@ff/contracts";
import { draftReader, isWeekEight, outFourWeeksBand, STARTING } from "../src/season/draftCheck.js";
import { outFourWeeksBand as careerOutFourWeeks } from "../src/season/careerCheck.js";
import type { SeasonPeople } from "../src/season/realSeason.js";

// ADR-086 §17: the draft check's reader counts a pick at the position he was drafted at, and reads every
// man on a 53 at week 8 by his draft round, as the real count does.

function man(id: string, position: Position, draft: PlayerState["bio"]["draft"], team?: string): PlayerState {
  return {
    bio: { id, displayName: id, position, age: 24, heightIn: 72, weightLb: 200, draft },
    attributes: { kind: "true", values: {}, traits: new Set<string>() },
    condition: { stamina: 100, morale: 0 },
    personality: { needs: {}, type: "quiet", patience: 1 },
    ...(team === undefined ? {} : { teamId: team }),
  } as unknown as PlayerState;
}
const team = (id: string, roster: PlayerState[], depthChart: Partial<Record<Position, string[]>>): Team =>
  ({ id, roster: roster.map((p) => p.bio.id), depthChart } as unknown as Team);
const people = (teams: Team[], players: PlayerState[]): SeasonPeople => ({ teams, players } as unknown as SeasonPeople);
const picked = (player: string, round: number): FranchiseEvent =>
  ({ type: "DRAFT_PICK_MADE", payload: { team: "T1", player, round, pick: 1 } } as unknown as FranchiseEvent);

describe("the draft check's reader (ADR-086 §17)", () => {
  it("counts a round-1 pick at the position he was drafted at, though he is listed elsewhere later", () => {
    const reader = draftReader();
    const corner = man("p1", "CB", { year: 2027, round: 1, pick: 1 }, "T1");
    reader.onRun(2026, [picked("p1", 1)], people([team("T1", [corner], { CB: ["p1"] })], [corner]));
    // Signed to fill another side's hole, he is listed at receiver from then on.
    const moved = { ...corner, bio: { ...corner.bio, position: "WR" as Position } };
    reader.onRun(2027, [], people([team("T1", [moved], { WR: ["p1"] })], [moved]));
    const r = reader.result();
    expect(r.roundOneShare.DB).toBe(1);
    expect(r.roundOneShare.WR).toBe(0);
  });

  it("reads every man on a 53 at week 8 by his draft round, a starter in his position's starting spots", () => {
    const reader = draftReader();
    // Two quarterbacks (one starts), three corners (two start), an undrafted kicker (starts), a prospect (not counted).
    const qb1 = man("q1", "QB", { year: 2020, round: 1, pick: 3 }, "T1");
    const qb2 = man("q2", "QB", { year: 2024, round: 2, pick: 40 }, "T1");
    const cb1 = man("c1", "CB", { year: 2019, round: 2, pick: 50 }, "T1");
    const cb2 = man("c2", "CB", { year: 2022, round: 5, pick: 150 }, "T1");
    const cb3 = man("c3", "CB", "UDFA", "T1");
    const k = man("k1", "K", "UDFA", "T1");
    const prospect = man("x1", "WR", "PROSPECT");
    const t = team("T1", [qb1, qb2, cb1, cb2, cb3, k], { QB: ["q1", "q2"], CB: ["c1", "c2", "c3"], K: ["k1"] });
    expect(STARTING.QB).toBe(1);
    expect(STARTING.CB).toBe(2);
    expect(reader.result().week8StarterRate).toBeUndefined();
    reader.onWeek8(people([t], [qb1, qb2, cb1, cb2, cb3, k, prospect]));
    const r = reader.result();
    // Round 1: q1 starts. Round 2: c1 starts, q2 does not. Rounds 4-7: c2 starts. Undrafted: k1 starts, c3 does not.
    expect(r.week8StarterRate).toEqual({ "1": 1, "2": 0.5, "4-7": 1, UDFA: 0.5 });
    // Men a team: one team read once.
    expect(r.week8MenPerTeam).toEqual({ "1": 1, "2": 2, "4-7": 1, UDFA: 2 });
    // A second week 8 (a second season), the same men: rates the same, men a team the same.
    reader.onWeek8(people([t], [qb1, qb2, cb1, cb2, cb3, k, prospect]));
    expect(reader.result().week8MenPerTeam).toEqual({ "1": 1, "2": 2, "4-7": 1, UDFA: 2 });
  });

  it("leaves out a man out four weeks or more, as the real count leaves out injured reserve", () => {
    const reader = draftReader();
    const hurt = (p: PlayerState, band: string): PlayerState =>
      ({ ...p, condition: { ...p.condition, injury: { kind: "KNEE", band, weeksRemaining: 6, since: { season: 2027, phase: "REGULAR_SEASON", week: 5, day: 1 } } } } as unknown as PlayerState);
    // A round-1 corner out for the season (MAJOR) is off the count; his backup, a round-2 corner, starts. A round-2
    // receiver out a week or two (SHORT) stays on it and, out of the starting spots, counts as not starting.
    const cb1 = hurt(man("c1", "CB", { year: 2020, round: 1, pick: 9 }, "T1"), "MAJOR");
    const cb2 = man("c2", "CB", { year: 2022, round: 2, pick: 40 }, "T1");
    const wr = hurt(man("w1", "WR", { year: 2023, round: 2, pick: 50 }, "T1"), "SHORT");
    const t = team("T1", [cb1, cb2, wr], { CB: ["c2"], WR: [] });
    expect(outFourWeeksBand(cb1)).toBe(true);
    expect(outFourWeeksBand(wr)).toBe(false);
    expect(outFourWeeksBand(cb2)).toBe(false);
    // The career check's NFL-like 53s read the same rule.
    expect(careerOutFourWeeks).toBe(outFourWeeksBand);
    reader.onWeek8(people([t], [cb1, cb2, wr]));
    expect(reader.result().week8StarterRate).toEqual({ "2": 0.5 });
  });

  it("keeps the week-8 count through a checkpoint, and reads one written before it as none counted", () => {
    const reader = draftReader();
    const qb = man("q1", "QB", { year: 2020, round: 1, pick: 3 }, "T1");
    reader.onWeek8(people([team("T1", [qb], { QB: ["q1"] })], [qb]));
    const again = draftReader();
    again.restore(reader.save());
    expect(again.result()).toEqual(reader.result());
    const { week8: _w, ...before } = reader.save();
    const old = draftReader();
    old.restore(before);
    expect(old.result().week8StarterRate).toBeUndefined();
  });

  it("knows week 8's first day", () => {
    expect(isWeekEight({ season: 2027, phase: "REGULAR_SEASON", week: 8, day: 1 })).toBe(true);
    expect(isWeekEight({ season: 2027, phase: "REGULAR_SEASON", week: 8, day: 2 })).toBe(false);
    expect(isWeekEight({ season: 2027, phase: "PRESEASON", week: 8, day: 1 } as never)).toBe(false);
  });
});
