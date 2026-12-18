/**
 * ADR-100 S2 (step 2): the season's record, sent as SEASON_RECORDED right after the champion is decided.
 */
import { describe, expect, it } from "vitest";
import { createRng, type CalendarStamp, type FranchiseEventEnvelope, type SeasonRecord } from "@ff/contracts";
import { buildLeague, buildStaff, runSeason, seasonRecord, type GameResolver, type LeaguePeople } from "../src/index.js";
import { league as peopleLeague, startingPeople } from "./playersWorld.js";

const fake: GameResolver = (game, seed) => {
  const rng = createRng(seed, "record-game");
  const homeScore = rng.int(0, 6) * 7 + rng.int(0, 3), awayScore = rng.int(0, 6) * 7 + rng.int(0, 3);
  return { gameId: game.gameId, home: game.home, away: game.away, homeScore, awayScore, reason: homeScore === awayScore ? "TIE" : "REGULATION", seed };
};
const recordOf = (e: FranchiseEventEnvelope): SeasonRecord => (e.event as Extract<FranchiseEventEnvelope["event"], { type: "SEASON_RECORDED" }>).payload.record;
const recorded = (events: readonly FranchiseEventEnvelope[]) => events.filter((e) => e.event.type === "SEASON_RECORDED");

describe("the season's record, without people", () => {
  const league = buildLeague("record-world");
  const run = runSeason({ league, season: 2027, seed: "rec", resolve: fake });
  const sent = recorded(run.events);
  const record = recordOf(sent[0]!);

  it("is sent once, right after the champion is decided, on the same day", () => {
    expect(sent).toHaveLength(1);
    const champion = run.events.findIndex((e) => e.event.type === "CHAMPION_DECIDED");
    expect(run.events.indexOf(sent[0]!)).toBe(champion + 1);
    expect(sent[0]!.at).toEqual(run.events[champion]!.at);
    expect(record.season).toBe(2027);
    expect(record.champion).toBe(run.state.bracket!.champion);
  });

  it("copies every team's finish from the standings", () => {
    expect(record.teams).toHaveLength(32);
    for (const row of run.state.standings) {
      const t = record.teams.find((x) => x.team === row.team)!;
      expect([t.wins, t.losses, t.ties]).toEqual([row.overall.wins, row.overall.losses, row.overall.ties]);
      expect([t.pointsFor, t.pointsAgainst, t.divisionRank]).toEqual([row.pointsFor, row.pointsAgainst, row.divisionRank]);
    }
  });

  it("gives the field's seeds and counts each team's playoff wins", () => {
    const seeded = record.teams.filter((t) => t.playoffSeed !== undefined);
    expect(seeded).toHaveLength(14);
    for (const c of run.state.bracket!.seeds) {
      c.teams.forEach((team, i) => expect(record.teams.find((t) => t.team === team)!.playoffSeed).toBe(i + 1));
    }
    expect(record.teams.reduce((n, t) => n + t.playoffWins, 0)).toBe(13);
    expect(record.teams.filter((t) => t.playoffSeed === undefined).every((t) => t.playoffWins === 0)).toBe(true);
    const champ = record.teams.find((t) => t.team === record.champion)!;
    expect(champ.playoffWins).toBe(champ.playoffSeed === 1 ? 3 : 4);
  });

  it("names no seat holders without people, and no expected wins", () => {
    for (const t of record.teams) {
      expect(t.headCoach).toBeUndefined();
      expect(t.gm).toBeUndefined();
      expect(t.expectedWins).toBeUndefined();
    }
  });

  it("needs a champion", () => {
    const stopped = runSeason({ league, season: 2027, seed: "rec", resolve: fake, stopAfter: { season: 2027, phase: "REGULAR_SEASON", week: 9, day: 7 } });
    expect(recorded(stopped.events)).toHaveLength(0);
    expect(() => seasonRecord(stopped.state)).toThrow(/no champion/);
  });
});

describe("the season's record, with the coaches", () => {
  const base = startingPeople();
  const built = buildStaff(peopleLeague, { firstSeason: 2027, historySeasons: 4, lineups: true });
  const people: LeaguePeople = { ...base, staff: built.world.staff, coaching: { world: built.world } };
  const input = { league: peopleLeague, season: 2027, seed: "rec", resolve: fake, people, through: "YEAR" as const, coaching: {}, meeting: { headCoach: false } };
  const run = runSeason(input);
  const sent = recorded(run.events);
  const record = recordOf(sent[0]!);
  const carryOn = (first: ReturnType<typeof runSeason>, extra: { recorded?: readonly SeasonRecord[] } = {}) => runSeason({
    ...input, ...extra, people: structuredClone(first.people!), resumeFrom: first.state,
    stepsDoneThrough: first.calendar, resumeEvents: (first.stepEvents ?? []).map((e) => e.envelope),
  });

  it("names who held each team's head coach's and GM's seats on the champion's day", () => {
    expect(sent).toHaveLength(1);
    expect(new Set(record.teams.map((t) => String(t.headCoach))).size).toBe(32);
    expect(new Set(record.teams.map((t) => String(t.gm))).size).toBe(32);
    const onTheDay = runSeason({ ...input, stopAfter: sent[0]!.at });
    expect(recordOf(recorded(onTheDay.events)[0]!)).toEqual(record);
    expect(seasonRecord(onTheDay.state, onTheDay.people!.staff)).toEqual(record);
  });

  it("carries on from a stop before the final exactly", () => {
    const first = runSeason({ ...input, stopAfter: { season: 2027, phase: "REGULAR_SEASON", week: 9, day: 7 } });
    expect(carryOn(first).events.map((e) => e.event)).toEqual(run.events.map((e) => e.event));
  });

  it("sends a save's kept record again when the save was made after the champion was decided", () => {
    const after: CalendarStamp = { season: 2027, phase: "OFF_EVAL", week: 1, day: 1 };
    const first = runSeason({ ...input, stopAfter: after });
    const kept = recordOf(recorded(first.events)[0]!);
    // The carousel ran on the save's day, so some seats have changed hands since the champion's day.
    const hcNow = (team: string) => first.people!.staff!.find((s) => String(s.teamId) === team && s.role === "HEAD_COACH" && s.retiredAfter === undefined)?.id;
    expect(kept.teams.some((t) => hcNow(String(t.team)) !== t.headCoach)).toBe(true);
    const rest = carryOn(first, { recorded: [kept] });
    expect(rest.events.map((e) => e.event)).toEqual(run.events.map((e) => e.event));
    // Read again off the people as they stand at the save, the record would differ.
    expect(recordOf(recorded(carryOn(first).events)[0]!)).not.toEqual(kept);
  });

  it("ignores other seasons' records and refuses one that names another champion", () => {
    const first = runSeason({ ...input, stopAfter: { season: 2027, phase: "REGULAR_SEASON", week: 9, day: 7 } });
    const other: SeasonRecord = { ...record, season: 2026 };
    expect(recordOf(recorded(carryOn(first, { recorded: [other] }).events)[0]!)).toEqual(record);
    const wrong = record.teams.find((t) => t.team !== record.champion)!.team;
    expect(() => carryOn(first, { recorded: [{ ...record, champion: wrong }] })).toThrow(/another champion/);
  });
});
