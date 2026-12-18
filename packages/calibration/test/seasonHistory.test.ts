/**
 * ADR-100 S2 (step 2): the history a season save keeps, one record a season, oldest first.
 */
import { describe, expect, it } from "vitest";
import { teamId, type FranchiseEventEnvelope, type SeasonRecord } from "@ff/contracts";
import { seasonHistory } from "../src/season/history.js";

const record = (season: number, champion: string): SeasonRecord => ({ season, champion: teamId(champion), teams: [] });
const sent = (r: SeasonRecord, seq: number): FranchiseEventEnvelope => ({
  seq, at: { season: r.season, phase: "PLAYOFFS", week: 5, day: 7 }, event: { type: "SEASON_RECORDED", payload: { record: r } },
});

describe("the league's finished seasons in a save", () => {
  it("adds the season the run recorded to the ones the save kept, oldest first", () => {
    const kept = [record(2025, "A"), record(2026, "B")];
    expect(seasonHistory(kept, [sent(record(2027, "C"), 0)]).map((r) => r.season)).toEqual([2025, 2026, 2027]);
    expect(seasonHistory([record(2026, "B"), record(2025, "A")], []).map((r) => r.season)).toEqual([2025, 2026]);
  });

  it("keeps one record a season: a run that records a kept season again puts its record in that place", () => {
    const kept = [record(2026, "B"), record(2027, "C")];
    const again = seasonHistory(kept, [sent(record(2027, "C"), 3)]);
    expect(again).toEqual(kept);
    expect(seasonHistory(kept, [sent(record(2027, "D"), 3)]).map((r) => String(r.champion))).toEqual(["B", "D"]);
  });

  it("is empty for a new league that has not finished a season", () => {
    expect(seasonHistory([], [{ seq: 0, at: { season: 2027, phase: "TRAINING_CAMP", week: 1, day: 1 }, event: { type: "CALENDAR_PHASE_ENTERED", payload: { phase: "TRAINING_CAMP" } } }])).toEqual([]);
  });
});
