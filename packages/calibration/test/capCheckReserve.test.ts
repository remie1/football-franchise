/**
 * The cap check's injured-reserve counts (ADR-085 step 15 part 2): a season's list, a team on average,
 * read from the run's step events by day and step.
 */
import { describe, expect, it } from "vitest";
import { playerId, teamId, type CalendarStamp, type FranchiseEvent } from "@ff/contracts";
import { reserveCounts } from "../src/season/capCheck.js";

const S = 2027;
const at = (phase: CalendarStamp["phase"], week: number, day: number): CalendarStamp => ({ season: S, phase, week, day });
const CUTDOWN = at("PRESEASON", 3, 2);
const T = teamId("T01");
const P = playerId("p");
const placed: FranchiseEvent = { type: "RESERVE_PLACED", payload: { player: P, team: T, list: "INJURED", weeks: 6 } };
const back: FranchiseEvent = { type: "RESERVE_ACTIVATED", payload: { player: P, team: T } };
const signed: FranchiseEvent = { type: "CONTRACT_SIGNED", payload: { player: P, team: T, kind: "MINIMUM", years: 1 } };
const claimed: FranchiseEvent = { type: "WAIVER_CLAIMED", payload: { player: P, from: T, to: teamId("T02") } };
const released: FranchiseEvent = { type: "PLAYER_RELEASED", payload: { player: P, team: T, postJune1: true } };

describe("the cap check's injured-reserve counts (ADR-085 step 15 part 2)", () => {
  it("splits the placements by when: cut-down day, before the first game, the regular season, the playoffs", () => {
    const e = (step: string, when: CalendarStamp, event: FranchiseEvent) => ({ step, envelope: { seq: 0, at: when, event } });
    const run = {
      stepEvents: [
        e("cutdown", CUTDOWN, placed), e("cutdown", CUTDOWN, placed),
        e("players:week", at("PRESEASON", 3, 7), placed),
        e("players:week", at("REGULAR_SEASON", 1, 7), placed), e("players:week", at("REGULAR_SEASON", 18, 7), placed),
        e("players:week", at("PLAYOFFS", 1, 7), placed),
        e("players:week", at("REGULAR_SEASON", 6, 7), back), e("reserve-season-end", at("OFF_EVAL", 1, 1), back),
        e("players:week", at("REGULAR_SEASON", 2, 7), signed), e("players:week", at("REGULAR_SEASON", 2, 7), claimed),
        e("players:week", at("REGULAR_SEASON", 2, 7), released),
        // Not the season's moves: the league year's signing on cut-down's next day, a day before cut-down, last season.
        e("season-compliance", at("PRESEASON", 3, 3), signed), e("players:week", at("PRESEASON", 2, 7), signed),
        e("players:week", { season: S - 1, phase: "REGULAR_SEASON", week: 5, day: 7 }, placed),
      ],
    };
    expect(reserveCounts(run, S, CUTDOWN, 2, 6)).toEqual({
      atWeekOne: { file: 3, cutdown: 1, weekBefore: 0.5 }, placedInSeason: 1, placedInPlayoffs: 0.5, returned: 0.5, signed: 0.5, claimed: 0.5, released: 0.5,
    });
    expect(reserveCounts({}, S, CUTDOWN, 32, 0)).toEqual({
      atWeekOne: { file: 0, cutdown: 0, weekBefore: 0 }, placedInSeason: 0, placedInPlayoffs: 0, returned: 0, signed: 0, claimed: 0, released: 0,
    });
  });
});
