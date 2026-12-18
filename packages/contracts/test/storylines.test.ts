import { describe, expect, it } from "vitest";
import {
  gameId, playerId, staffId, storylineId, teamId,
  type CalendarStamp, type FranchiseEvent, type GameResult, type PlayerGameLine, type SaveFile, type SeasonRecord, type StorylineState,
} from "../src/index.js";

const at: CalendarStamp = { season: 2026, phase: "REGULAR_SEASON", week: 6, day: 1 };

describe("storyline shapes (ADR-100)", () => {
  const story: StorylineState = {
    id: storylineId("COACH_HOT_SEAT/T1/2026-6"),
    template: "COACH_HOT_SEAT",
    cast: { teams: [teamId("T1")], staff: [staffId("S1")], players: [] },
    stage: "hot",
    heat: 61,
    opened: { ...at, week: 4 },
    changed: at,
  };

  it("S1: a storyline change carries the state after it and the stage before", () => {
    const opened: FranchiseEvent = { type: "STORYLINE_CHANGED", payload: { storyline: { ...story, stage: "whispers", heat: 30, changed: story.opened } } };
    const moved: FranchiseEvent = { type: "STORYLINE_CHANGED", payload: { storyline: story, from: "whispers" } };
    const ended: FranchiseEvent = { type: "STORYLINE_CHANGED", payload: { storyline: { ...story, stage: "fired", ended: { outcome: "fired", at } }, from: "hot" } };
    for (const e of [opened, moved, ended]) expect(JSON.parse(JSON.stringify(e))).toEqual(e);
    expect("from" in opened.payload).toBe(false);
  });

  it("S1 and S2: the save holds narrative's storylines and the league's past seasons", () => {
    const record: SeasonRecord = {
      season: 2026, champion: teamId("T1"),
      teams: [
        { team: teamId("T1"), wins: 13, losses: 4, ties: 0, pointsFor: 450, pointsAgainst: 300, divisionRank: 1, playoffSeed: 1, playoffWins: 3, headCoach: staffId("S1"), gm: staffId("G1"), expectedWins: 10.5 },
        { team: teamId("T2"), wins: 4, losses: 13, ties: 0, pointsFor: 280, pointsAgainst: 420, divisionRank: 4, playoffWins: 0 },
      ],
    };
    const recorded: FranchiseEvent = { type: "SEASON_RECORDED", payload: { record } };
    expect(JSON.parse(JSON.stringify(recorded))).toEqual(recorded);
    const narrativeState: SaveFile["world"]["narrativeState"] = { storylines: [story] };
    const history: SaveFile["history"] = { seasons: [record], transactions: [] };
    expect(JSON.parse(JSON.stringify({ narrativeState, history }))).toEqual({ narrativeState, history });
    // Saves written before S1 and S2 carry null and an empty list, which still type.
    const before: Pick<SaveFile["world"], "narrativeState"> & { history: SaveFile["history"] } = { narrativeState: null, history: { seasons: [], transactions: [] } };
    expect(before.history.seasons).toEqual([]);
  });

  it("S3: a finished game may carry each player's line", () => {
    const line: PlayerGameLine = {
      player: playerId("P1"), team: teamId("T1"),
      passing: { attempts: 38, completions: 24, yards: 281, touchdowns: 2, interceptions: 4, sacked: 3, sackYards: 19 },
      rushing: { attempts: 2, yards: 7, touchdowns: 0, longest: 5 },
      receiving: { targets: 0, receptions: 0, yards: 0, touchdowns: 0, drops: 0 },
      defense: { tackles: 0, sacks: 0, interceptions: 0, passesDefensed: 0, tacklesForLoss: 0 },
      kicking: { fieldGoalAttempts: 0, fieldGoalsMade: 0, extraPointAttempts: 0, extraPointsMade: 0, punts: 0, puntGrossYards: 0 },
      returns: { kickReturns: 0, kickReturnYards: 0, puntReturns: 0, puntReturnYards: 0 },
    };
    const result: GameResult = { gameId: gameId("G1"), home: teamId("T1"), away: teamId("T2"), homeScore: 17, awayScore: 31, reason: "REGULATION", seed: "s" };
    const done: FranchiseEvent = { type: "GAME_COMPLETED", payload: { result, kind: "REGULAR", lines: [line] } };
    expect(JSON.parse(JSON.stringify(done))).toEqual(done);
  });
});
