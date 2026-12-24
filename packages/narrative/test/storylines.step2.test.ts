/**
 * STORYLINES, STEP 2 (ADR-100 §4.6 and §5).
 *
 *  1. Big games count double: a late race game heats a head coach twice as fast, and a big game lost
 *     by a rout or after leading by two scores is the last straw. Late race games are the last four
 *     weeks' games between two teams still in it.
 *  2. Big seasons: five wins off what the league expected (last season's record, pulled to the middle)
 *     is news of its own; a collapse opens the GM's seat already hot; a loss heats a coach more where
 *     winning was expected; with no last season nothing is expected.
 *  3. REBUILD opens quietly on a turn of course, wears patience each season out of the playoffs and
 *     ends when the team makes them; going all in ends at the next field; a GM's departure resets it.
 *  4. DROUGHT_OR_DYNASTY reads the league's finished seasons: five straight misses, and its end; two
 *     titles in four seasons, broken by a missed postseason.
 *  5. RIVALRY opens on meetings that keep mattering, makes the next meeting big, one a team, and fades.
 *  6. COACHING_TREE grows when a coordinator becomes another team's head coach and ends when he meets
 *     his old team.
 *  7. END_OF_AN_ERA: a head coach leaving after eight seasons or more, read from his start or the records.
 */
import { describe, expect, it } from "vitest";
import {
  createRng,
  type CalendarStamp, type FranchiseEvent, type GameKind, type GameResult, type SeasonRecord, type StaffId, type StaffRole,
  type StorylineState, type TeamDirection, type TeamId,
} from "@ff/contracts";
import { applyResults, type Records, type TeamRecord } from "../src/news/records.js";
import { lateRaceGames } from "../src/news/race.js";
import { createStaffBeat, ERA_SEASONS, type StaffSeat } from "../src/news/staff.js";
import type { Candidate } from "../src/news/stories.js";
import { BIG_SEASON, COACH_HEAT, DROUGHT, RIVALRY_HEAT, createStoryRoom, expectedShare, type StoryRoom, type WeekContext } from "../src/stories/room.js";
import { ALL, EMPTY, LEAGUE, T, day, game, quarters, schedule } from "./fixtures.js";

const sid = (s: string) => s as StaffId;
const H = (t: TeamId) => sid(`H-${String(t)}`);
const G = (t: TeamId) => sid(`G-${String(t)}`);
const O = (t: TeamId) => sid(`O-${String(t)}`);
const SEATS = ALL.flatMap((team) => [
  { id: H(team), team, role: "HEAD_COACH" as StaffRole },
  { id: G(team), team, role: "GM" as StaffRole },
  { id: O(team), team, role: "OC" as StaffRole },
]);
const on = (season: number, phase: CalendarStamp["phase"], week: number, d = 7): CalendarStamp => ({ season, phase, week, day: d });
const field = (season: number, teams: TeamId[]): FranchiseEvent => ({ type: "PLAYOFF_FIELD_SET", payload: { season, seeds: [{ conference: "ATL" as never, teams }] } });
const course = (team: TeamId, direction: TeamDirection, season = 2027): FranchiseEvent => ({ type: "TEAM_DIRECTION_SET", payload: { team, season, direction, authority: "GM" } });
const offseason: FranchiseEvent = { type: "CALENDAR_PHASE_ENTERED", payload: { phase: "OFF_EVAL" } };

type Change = Extract<FranchiseEvent, { type: "STORYLINE_CHANGED" }>;

/** Drive a room week by week: each week's games and events, then its close, with the regular season's records kept. */
function driver(room: StoryRoom) {
  let records: Records = EMPTY;
  const changes: Change[] = [];
  const headlines: Candidate[] = [];
  const stories: Candidate[] = [];
  return {
    room,
    week(at: CalendarStamp, events: FranchiseEvent[], results: GameResult[] = [], context: WeekContext = {}, kind: GameKind = "REGULAR") {
      for (const r of results) room.take({ type: "GAME_COMPLETED", payload: { result: r, kind } }, at);
      for (const e of events) room.take(e, at);
      if (kind === "REGULAR" && results.length > 0) records = applyResults(records, results);
      const out = room.close(at, records, context);
      changes.push(...out.changes);
      headlines.push(...out.headlines);
      stories.push(...out.stories);
      return out;
    },
    changes, headlines, stories,
  };
}
const stagesOf = (changes: Change[], template: string, team?: TeamId) =>
  changes.filter((c) => c.payload.storyline.template === template && (team === undefined || c.payload.storyline.cast.teams[0] === team))
    .map((c) => c.payload.storyline.ended?.outcome ?? c.payload.storyline.stage);
const keyOf = (c: Candidate) => `${c.kind}.${c.flavor ?? ""}`;

/** A finished season: `made` in the playoffs (seeded in order), the champion, wins by team (8 when not given; 17 games). */
function season(year: number, made: string[], champion: string, wins: Partial<Record<string, number>> = {}, coaches: Partial<Record<string, StaffId>> = {}): SeasonRecord {
  return {
    season: year, champion: T[champion]!,
    teams: ALL.map((team) => {
      const w = wins[String(team)] ?? 8;
      const seed = made.indexOf(String(team));
      const hc = coaches[String(team)];
      return {
        team, wins: w, losses: 17 - w, ties: 0, pointsFor: 300, pointsAgainst: 300, divisionRank: 1,
        playoffWins: String(team) === champion ? 3 : 0, ...(seed >= 0 ? { playoffSeed: seed + 1 } : {}), ...(hc === undefined ? {} : { headCoach: hc }),
      };
    }),
  };
}

describe("big games count double (§4.6)", () => {
  it("heats a head coach twice as fast in late race games", () => {
    const plain = driver(createStoryRoom({ league: LEAGUE, seats: SEATS }));
    const big = driver(createStoryRoom({ league: LEAGUE, seats: SEATS }));
    const losses = [game("A1", 17, "A2", 20, {}, "L1"), game("A1", 17, "A3", 20, {}, "L2")];
    losses.forEach((g, i) => {
      plain.week(day(14 + i, 7), [], [g]);
      big.week(day(14 + i, 7), [], [g], { raceGames: new Set([String(g.gameId)]) });
    });
    // Two losses: 20 heat, under the 25 line; counted twice, 40: whispers.
    expect(stagesOf(plain.changes, "COACH_HOT_SEAT", T.A1!)).toEqual([]);
    expect(stagesOf(big.changes, "COACH_HOT_SEAT", T.A1!)).toEqual(["whispers"]);
  });

  it("makes a big game lost by a rout, or after leading by two scores, the last straw", () => {
    const stage = (g: GameResult, big: boolean) => {
      const d = driver(createStoryRoom({ league: LEAGUE, seats: SEATS }));
      d.week(day(16, 7), [], [g], big ? { raceGames: new Set([String(g.gameId)]) } : {});
      return stagesOf(d.changes, "COACH_HOT_SEAT", T.A1!);
    };
    // A big loss is 20; the last straw adds 15 (35: whispers).
    expect(stage(game("A1", 3, "A2", 38, {}, "rout"), true)).toEqual(["whispers"]);
    expect(stage(game("A1", 21, "A2", 23, { periods: quarters([14, 7, 0, 0], [0, 0, 10, 13]) }, "blown"), true)).toEqual(["whispers"]);
    expect(stage(game("A1", 20, "A2", 23, {}, "close"), true)).toEqual([]);
    // Not a big game: a rout is one loss (10).
    expect(stage(game("A1", 3, "A2", 38, {}, "quiet"), false)).toEqual([]);
    expect(COACH_HEAT.lastStrawRout).toBe(28);
  });

  it("finds the late race games: the last four weeks, both teams neither out nor division champions", () => {
    const sched = schedule(17);
    const rec = (wins: number, losses: number): TeamRecord => ({ wins, losses, ties: 0, pointsFor: 0, pointsAgainst: 0, streak: null, longestWinStreak: 0, longestLosingStreak: 0 });
    const g = game("B1", 20, "B2", 17, {}, "g");
    expect([...lateRaceGames(sched, 13, 4, { records: EMPTY, league: LEAGUE, playoffTeams: 3 }, [g])]).toEqual([]);
    expect([...lateRaceGames(sched, 14, 4, { records: EMPTY, league: LEAGUE, playoffTeams: 3 }, [g])]).toEqual(["g"]);
    // A1 is out, A2 has won the division; the A3-A4 race and the Pacific are still on.
    const records: Records = new Map([["A1", rec(0, 15)], ["A2", rec(15, 0)], ["A3", rec(10, 5)], ["A4", rec(10, 5)], ["B1", rec(8, 7)], ["B2", rec(7, 8)]]);
    const week16 = [game("A1", 20, "A3", 17, {}, "x"), game("A2", 10, "A4", 13, {}, "y"), game("A3", 10, "A4", 13, {}, "w"), g];
    expect([...lateRaceGames(sched, 16, 4, { records, league: LEAGUE, playoffTeams: 3 }, week16)].sort()).toEqual(["g", "w"]);
  });
});

describe("big seasons (§4.6)", () => {
  const last = season(2026, ["A1", "A3", "B1", "B3"], "A1", { A1: 14, A2: 3 });

  it("reads what the league expected off last season's record, pulled toward the middle", () => {
    expect(expectedShare({ wins: 14, losses: 3, ties: 0 })).toBeCloseTo(0.5 + 0.335 * (14 / 17 - 0.5), 10);
    expect(expectedShare({ wins: 8, losses: 8, ties: 1 })).toBeCloseTo(0.5, 10);
    expect(expectedShare(undefined)).toBeUndefined();
    expect(BIG_SEASON.line).toBe(5);
  });

  /** A1 (14-3 last season) loses every game, A2 (3-14) wins every game, against the Pacific in turn. */
  function playSeason(seasons: SeasonRecord[]) {
    const d = driver(createStoryRoom({ league: LEAGUE, seats: SEATS, seasons }));
    const pac = ["B1", "B2", "B3", "B4"];
    for (let w = 1; w <= 17; w++) {
      d.week(day(w, 7), [], [game(pac[w % 4]!, 24, "A1", 10, {}, `a${w}`), game("A2", 24, pac[(w + 2) % 4]!, 10, {}, `b${w}`)]);
    }
    d.week(day(1, 1, "PLAYOFFS"), [field(2027, [T.A2!, T.A3!, T.B1!, T.B3!])]);
    return d;
  }

  it("runs a collapse and a surprise when the regular season ends, and the collapse opens the GM's seat already hot", () => {
    const d = playSeason([last]);
    const big = d.stories.filter((s) => s.kind === "BIG_SEASON");
    expect(big.map((s) => [String(s.teams[0]), s.flavor])).toEqual([["A1", "collapse"], ["A2", "surprise"]]);
    expect(big[0]!.facts["expected"]).toBe(Math.round(17 * expectedShare({ wins: 14, losses: 3, ties: 0 })!));
    expect(big[0]!.facts["record"]).toBe("0-17");
    expect(stagesOf(d.changes, "GM_HOT_SEAT", T.A1!)).toEqual(["hot"]);
  });

  it("expects nothing, so finds no big season, without last season", () => {
    const d = playSeason([]);
    expect(d.stories).toEqual([]);
    expect(stagesOf(d.changes, "GM_HOT_SEAT", T.A1!)).toEqual(["questions"]);
  });

  it("heats a coach more for a loss where winning was expected", () => {
    const d = driver(createStoryRoom({ league: LEAGUE, seats: SEATS, seasons: [last] }));
    const pac = ["B1", "B2", "B3", "B4"];
    for (let w = 1; w <= 5; w++) d.week(day(w, 7), [], [game(pac[w % 4]!, 20, "A1", 17, {}, `x${w}`), game(pac[(w + 1) % 4]!, 20, "A2", 17, {}, `y${w}`)]);
    // Five losses each: A1, expected to win, is hot; A2, expected to lose, still only whispered about.
    expect(stagesOf(d.changes, "COACH_HOT_SEAT", T.A1!)).toEqual(["whispers", "hot"]);
    expect(stagesOf(d.changes, "COACH_HOT_SEAT", T.A2!)).toEqual(["whispers"]);
  });
});

describe("a rebuild", () => {
  /** Carry a room's storylines into the next season's room, as a save does. */
  const next = (room: StoryRoom, seasons: SeasonRecord[] = []) => createStoryRoom({ league: LEAGUE, seats: SEATS, storylines: room.storylines(), seasons });

  it("opens quietly on a turn to a rebuild, wears patience each season out, and ends when the team makes the playoffs", () => {
    const first = driver(createStoryRoom({ league: LEAGUE, seats: SEATS }));
    first.week(on(2027, "OFF_EVAL", 1, 2), [course(T.A4!, "REBUILD")]);
    expect(stagesOf(first.changes, "REBUILD", T.A4!)).toEqual(["rebuilding"]);
    expect(first.headlines).toEqual([]);
    expect(first.changes[0]!.payload.storyline.cast.staff).toEqual([G(T.A4!)]);
    const changes = [...first.changes];
    const headlines: Candidate[] = [];
    let room = first.room;
    for (const [year, made] of [[2028, false], [2029, false], [2030, true]] as const) {
      const d = driver(next(room));
      d.week(on(year, "PLAYOFFS", 1, 1), [field(year, made ? [T.A4!] : [T.A1!])]);
      changes.push(...d.changes);
      headlines.push(...d.headlines);
      room = d.room;
    }
    // 20 at the turn, 45 after a first season out, 70 after a second (growing pains), then the playoffs.
    expect(stagesOf(changes, "REBUILD", T.A4!)).toEqual(["rebuilding", "growingPains", "arrived"]);
    expect(headlines.map(keyOf)).toEqual(["REBUILD.growingPains", "REBUILD.arrived"]);
  });

  it("ends quietly when the course turns, and going all in ends at the next field", () => {
    const d = driver(createStoryRoom({ league: LEAGUE, seats: SEATS }));
    d.week(on(2027, "OFF_EVAL", 1, 2), [course(T.B2!, "REBUILD"), course(T.B3!, "CONTEND"), course(T.B4!, "REBUILD")]);
    d.week(on(2027, "OFF_EVAL", 2, 2), [course(T.B2!, "CONTEND"), course(T.B4!, "RETOOL")]);
    // A first course of contending is no turn (as the coaching beat reads it); a retool ends a rebuild quietly.
    expect(stagesOf(d.changes, "REBUILD", T.B2!)).toEqual(["rebuilding", "turned", "allIn"]);
    expect(stagesOf(d.changes, "REBUILD", T.B3!)).toEqual([]);
    expect(stagesOf(d.changes, "REBUILD", T.B4!)).toEqual(["rebuilding", "turned"]);
    expect(d.headlines).toEqual([]);
    const after = driver(next(d.room));
    after.week(on(2028, "PLAYOFFS", 1, 1), [field(2028, [T.A1!])]);
    expect(stagesOf(after.changes, "REBUILD", T.B2!)).toEqual(["fellShort"]);
    expect(after.headlines.map(keyOf)).toEqual(["REBUILD.fellShort"]);
  });

  it("starts over when the GM leaves", () => {
    const d = driver(createStoryRoom({ league: LEAGUE, seats: SEATS }));
    d.week(on(2027, "OFF_EVAL", 1, 2), [course(T.A3!, "REBUILD")]);
    d.week(on(2027, "OFF_EVAL", 3, 1), [{ type: "STAFF_DEPARTED", payload: { staff: G(T.A3!), team: T.A3!, reason: "FIRED" } }]);
    expect(stagesOf(d.changes, "REBUILD", T.A3!)).toEqual(["rebuilding", "reset"]);
    expect(d.headlines.map(keyOf)).toEqual(["REBUILD.reset"]);
  });
});

describe("droughts and dynasties", () => {
  // A4 made the playoffs in 2022 and missed 2023-2026; A1 won the 2025 title.
  const history = [
    season(2022, ["A4", "A1", "B1", "B3"], "B1"), season(2023, ["A1", "A3", "B2", "B4"], "A3"), season(2024, ["A2", "A3", "B1", "B2"], "B2"),
    season(2025, ["A1", "A2", "B3", "B4"], "A1"), season(2026, ["A2", "A3", "B1", "B4"], "B4"),
  ];
  const recorded = (r: SeasonRecord): FranchiseEvent => ({ type: "SEASON_RECORDED", payload: { record: r } });

  it("opens a drought at a fifth straight season out, ends it when the team gets in, and counts it right", () => {
    const d = driver(createStoryRoom({ league: LEAGUE, seats: SEATS, seasons: history }));
    d.week(on(2027, "PLAYOFFS", 1, 1), [field(2027, [T.A1!, T.A2!, T.B1!, T.B3!])]);
    expect(stagesOf(d.changes, "DROUGHT_OR_DYNASTY")).toEqual(["drought"]);
    expect(d.headlines.map(keyOf)).toEqual(["DROUGHT_OR_DYNASTY.drought"]);
    expect(d.headlines[0]!.facts).toMatchObject({ team: "Foundry", count: 5, nth: "fifth" });
    // 2028, from the save: 2027 is in the league's seasons now, and A4 gets in after five seasons out.
    const later = [...history, season(2027, ["A1", "A2", "B1", "B3"], "A2")];
    const n = driver(createStoryRoom({ league: LEAGUE, seats: SEATS, seasons: later, storylines: d.room.storylines() }));
    n.week(on(2028, "PLAYOFFS", 1, 1), [field(2028, [T.A4!, T.A1!, T.B1!, T.B3!])]);
    expect(stagesOf(n.changes, "DROUGHT_OR_DYNASTY", T.A4!)).toEqual(["ended"]);
    expect(n.headlines[0]!.facts).toMatchObject({ team: "Foundry", count: 5, countWord: "five" });
  });

  it("ends a drought the league's seasons show but no storyline held, and calls ten straight a long one", () => {
    const long = [2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025, 2026].map((y) => season(y, y === 2017 ? ["B2", "A1"] : ["A1", "A2"], "A1"));
    const d = driver(createStoryRoom({ league: LEAGUE, seats: SEATS, seasons: long }));
    d.week(on(2027, "PLAYOFFS", 1, 1), [field(2027, [T.A3!, T.B4!])]);
    // B4 never made it: in now after ten seasons, opened and ended at once. B2: a tenth straight season out.
    expect(stagesOf(d.changes, "DROUGHT_OR_DYNASTY", T.B4!)).toEqual(["longDrought", "ended"]);
    expect(stagesOf(d.changes, "DROUGHT_OR_DYNASTY", T.B2!)).toEqual(["longDrought"]);
    expect(DROUGHT.long).toBe(10);
  });

  it("calls two titles in four seasons a dynasty, and a missed postseason ends it", () => {
    const d = driver(createStoryRoom({ league: LEAGUE, seats: SEATS, seasons: history }));
    const r2027 = season(2027, ["A1", "A2", "B1", "B3"], "A1");
    d.week(on(2027, "PLAYOFFS", 4, 7), [recorded(r2027)]);
    expect(stagesOf(d.changes, "DROUGHT_OR_DYNASTY", T.A1!)).toEqual(["dynasty"]);
    expect(d.headlines[0]!.facts).toMatchObject({ team: "Anchors", countWord: "two", spanWord: "three", nth: "second" });
    const n = driver(createStoryRoom({ league: LEAGUE, seats: SEATS, seasons: [...history, r2027], storylines: d.room.storylines() }));
    n.week(on(2028, "PLAYOFFS", 1, 1), [field(2028, [T.A2!, T.B1!])]);
    expect(stagesOf(n.changes, "DROUGHT_OR_DYNASTY", T.A1!)).toEqual(["broken"]);
  });
});

describe("rivalries", () => {
  const rivalry = (teams: [TeamId, TeamId], heat: number): StorylineState => ({
    id: `RIVALRY/${String(teams[0])}/${String(teams[1])}/2026-PLAYOFFS-2` as never, template: "RIVALRY",
    cast: { teams, staff: [], players: [] }, stage: heat >= 70 ? "bitter" : "heated", heat, opened: on(2026, "PLAYOFFS", 2), changed: on(2026, "PLAYOFFS", 2),
  });

  it("opens on meetings that keep mattering and turns bitter on a playoff rematch", () => {
    const d = driver(createStoryRoom({ league: LEAGUE, seats: SEATS }));
    // Two close late race games: 3 + 8 + 10 each.
    d.week(day(15, 7), [], [game("B1", 20, "B2", 17, {}, "r1")], { raceGames: new Set(["r1"]) });
    expect(stagesOf(d.changes, "RIVALRY")).toEqual([]);
    d.week(day(17, 7), [], [game("B2", 24, "B1", 21, {}, "r2")], { raceGames: new Set(["r2"]) });
    expect(stagesOf(d.changes, "RIVALRY")).toEqual(["heated"]);
    expect(d.changes.at(-1)!.payload.storyline.cast.teams).toEqual([T.B2, T.B1]);
    expect(d.headlines.map(keyOf)).toEqual(["RIVALRY.heated"]);
    expect(d.headlines[0]!.facts).toMatchObject({ team: "Lynx", opponent: "Hawks", opponentCity: "Easton" });
    // A playoff rematch: 3 + 8 + 25 more.
    d.week(on(2027, "PLAYOFFS", 2, 7), [], [game("B1", 27, "B2", 24, {}, "p1")], {}, "DIVISIONAL");
    expect(stagesOf(d.changes, "RIVALRY")).toEqual(["heated", "bitter"]);
    expect(RIVALRY_HEAT.playoff).toBeGreaterThan(RIVALRY_HEAT.race);
  });

  it("makes a meeting between rivals a big game, holds one a team, and fades in the offseason", () => {
    const withRival = driver(createStoryRoom({ league: LEAGUE, seats: SEATS, storylines: [rivalry([T.A1!, T.A2!], 45)] }));
    const without = driver(createStoryRoom({ league: LEAGUE, seats: SEATS }));
    for (const d of [withRival, without]) {
      d.week(day(3, 7), [], [game("A2", 31, "A1", 10, {}, "m1")]);
      d.week(day(4, 7), [], [game("A3", 21, "A1", 20, {}, "m2"), game("A3", 21, "A1", 20, {}, "m2b")]);
    }
    // The rivalry game counted twice: 20 + 10 + 10 = 40 (whispers) against 30 without it.
    expect(stagesOf(withRival.changes, "COACH_HOT_SEAT", T.A1!)).toEqual(["whispers"]);
    expect(stagesOf(without.changes, "COACH_HOT_SEAT", T.A1!)).toEqual(["whispers"]);
    expect(withRival.changes.find((c) => c.payload.storyline.template === "COACH_HOT_SEAT")!.payload.storyline.heat)
      .toBeGreaterThan(without.changes.find((c) => c.payload.storyline.template === "COACH_HOT_SEAT")!.payload.storyline.heat);
    // A1 already has its rivalry: two close late race games with A3 open none.
    const one = driver(createStoryRoom({ league: LEAGUE, seats: SEATS, storylines: [rivalry([T.A1!, T.A2!], 45)] }));
    one.week(day(15, 7), [], [game("A1", 20, "A3", 17, {}, "z1")], { raceGames: new Set(["z1"]) });
    one.week(day(17, 7), [], [game("A3", 20, "A1", 17, {}, "z2")], { raceGames: new Set(["z2"]) });
    expect(stagesOf(one.changes, "RIVALRY")).toEqual([]);
    // The offseason cools a rivalry; below the line it fades, with no headline.
    const cool = driver(createStoryRoom({ league: LEAGUE, seats: SEATS, storylines: [rivalry([T.B1!, T.B2!], 30)] }));
    cool.week(on(2027, "OFF_EVAL", 1, 1), [offseason]);
    expect(stagesOf(cool.changes, "RIVALRY")).toEqual(["faded"]);
    expect(cool.headlines).toEqual([]);
  });
});

describe("coaching trees", () => {
  const branch = [
    { type: "STAFF_DEPARTED", payload: { staff: H(T.B2!), team: T.B2!, reason: "FIRED" } },
    { type: "STAFF_DEPARTED", payload: { staff: O(T.A1!), team: T.A1!, reason: "HIRED_AWAY" } },
    { type: "STAFF_HIRED", payload: { staff: O(T.A1!), team: T.B2!, role: "HEAD_COACH" } },
  ] satisfies FranchiseEvent[];
  /** The seats once A1's offensive coordinator is B2's head coach. */
  const after: StaffSeat[] = [...SEATS.filter((s) => s.id !== H(T.B2!) && s.id !== O(T.A1!)), { id: O(T.A1!), team: T.B2!, role: "HEAD_COACH" }];

  it("grows quietly when a coordinator becomes another team's head coach, and ends when he first meets his old team", () => {
    const d = driver(createStoryRoom({ league: LEAGUE, seats: SEATS }));
    d.week(on(2027, "OFF_EVAL", 1, 1), branch);
    const tree = d.changes.filter((c) => c.payload.storyline.template === "COACHING_TREE");
    expect(tree.map((c) => c.payload.storyline.stage)).toEqual(["branch"]);
    expect(tree[0]!.payload.storyline.cast).toEqual({ teams: [T.B2, T.A1], staff: [O(T.A1!)], players: [] });
    expect(d.headlines.filter((h) => h.kind === "COACHING_TREE")).toEqual([]);
    const n = driver(createStoryRoom({ league: LEAGUE, seats: after, storylines: d.room.storylines() }));
    n.week(on(2028, "REGULAR_SEASON", 5), [], [game("B2", 24, "A1", 17, {}, "reunion")]);
    expect(stagesOf(n.changes, "COACHING_TREE", T.B2!)).toEqual(["beatOld"]);
    const h = n.headlines.find((x) => x.kind === "COACHING_TREE")!;
    expect(h.facts).toMatchObject({ team: "Lynx", opponent: "Anchors" });
  });

  it("is remembered quietly when the two never meet in his first season", () => {
    const d = driver(createStoryRoom({ league: LEAGUE, seats: SEATS }));
    d.week(on(2027, "OFF_EVAL", 1, 1), branch);
    const n = driver(createStoryRoom({ league: LEAGUE, seats: after, storylines: d.room.storylines() }));
    n.week(on(2028, "REGULAR_SEASON", 5), [], [game("B2", 24, "A3", 17, {}, "other")]);
    n.week(on(2028, "OFF_EVAL", 1, 1), [offseason]);
    expect(stagesOf(n.changes, "COACHING_TREE", T.B2!)).toEqual(["remembered"]);
    expect(n.headlines.filter((x) => x.kind === "COACHING_TREE")).toEqual([]);
  });
});

describe("the end of an era (the coaching beat)", () => {
  const departed = (team: TeamId, reason: "FIRED" | "RETIRED"): FranchiseEvent => ({ type: "STAFF_DEPARTED", payload: { staff: H(team), team, reason } });

  it("runs END_OF_AN_ERA for a head coach leaving after eight seasons or more, the plain departure for others", () => {
    const seats: StaffSeat[] = [
      { id: H(T.A1!), team: T.A1!, role: "HEAD_COACH", since: 2015 },
      { id: H(T.A2!), team: T.A2!, role: "HEAD_COACH", since: 2024 },
    ];
    const beat = createStaffBeat(LEAGUE, seats);
    beat.take(departed(T.A1!, "RETIRED"), on(2027, "OFF_EVAL", 1, 1));
    beat.take(departed(T.A2!, "FIRED"), on(2027, "OFF_EVAL", 1, 1));
    const out = beat.close(createRng("era", "test"), EMPTY).always;
    expect(out.map((c) => [c.kind, c.flavor, String(c.teams[0]), c.facts["count"]])).toEqual([
      ["END_OF_AN_ERA", "retired", "A1", 13], ["COACH_DEPARTS", "fired", "A2", undefined],
    ]);
    expect(ERA_SEASONS).toBe(8);
  });

  it("reads his tenure off the league's finished seasons when his start is not known, the season under way counted", () => {
    const named = (from: number) => [2019, 2020, 2021, 2022, 2023, 2024, 2025, 2026].map((y) => season(y, [], "B1", {}, y >= from ? { A1: H(T.A1!) } : {}));
    const kind = (from: number) => {
      const beat = createStaffBeat(LEAGUE, [{ id: H(T.A1!), team: T.A1!, role: "HEAD_COACH" }], [], named(from));
      beat.take(departed(T.A1!, "FIRED"), on(2027, "REGULAR_SEASON", 6, 2));
      return beat.close(createRng("era", "x"), EMPTY).always.map((c) => [c.kind, c.facts["count"]]);
    };
    expect(kind(2019)).toEqual([["END_OF_AN_ERA", 9]]);
    expect(kind(2021)).toEqual([["COACH_DEPARTS", undefined]]);
  });
});
