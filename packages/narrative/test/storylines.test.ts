/**
 * STORYLINES THAT LAST (ADR-100 step 1).
 *
 *  1. A head coach's seat heats with losses and climbs whispers -> hot -> brink; a playoff berth
 *     saves him; his firing ends it without a headline of its own (the coaching beat has that one).
 *  2. A new head coach is read at midseason and judged at the end of his first season.
 *  3. A grudge between the GM and the head coach opens their split; repairing it ends it.
 *  4. A GM whose team had a losing season out of the playoffs is questioned; a second such season
 *     heats him, carried across the season's end by the saved storylines; the playoffs save him.
 *  5. Q2 and Q3: at most 2 live storylines on another team and 3 on the user's, which opens sooner;
 *     at most 1 storyline headline a week, plus 1 of the user's team.
 *  6. The desk runs them: each change is a STORYLINE_CHANGED, the save's storylines carry on, and
 *     the same events give the same storylines.
 */
import { describe, expect, it } from "vitest";
import {
  type CalendarStamp, type FranchiseEvent, type GameResult, type StaffId, type StaffRole, type StorylineState, type TeamId,
} from "@ff/contracts";
import { writeNews, createNewsDesk } from "../src/news/desk.js";
import { applyResults, type Records } from "../src/news/records.js";
import { createStoryRoom, CAPPED, MAX_LIVE, STAGE_LINES, COACH_HEAT, type StoryRoom } from "../src/stories/room.js";
import { ALL, EMPTY, LEAGUE, T, day, game, input, schedule, seasonEvents } from "./fixtures.js";

const sid = (s: string) => s as StaffId;
const H = (t: TeamId) => sid(`H-${String(t)}`);
const G = (t: TeamId) => sid(`G-${String(t)}`);
const SEATS = ALL.flatMap((team) => [
  { id: H(team), team, role: "HEAD_COACH" as StaffRole },
  { id: G(team), team, role: "GM" as StaffRole },
]);

/** Drive a room week by week: each week's events, then its close, with the records kept. */
function driver(room: StoryRoom) {
  let records: Records = EMPTY;
  const changes: Extract<FranchiseEvent, { type: "STORYLINE_CHANGED" }>[] = [];
  const headlines: { week: string; kind: string; flavor?: string; teams: string[] }[] = [];
  return {
    week(at: CalendarStamp, events: FranchiseEvent[], results: GameResult[] = []) {
      for (const r of results) room.take({ type: "GAME_COMPLETED", payload: { result: r, kind: "REGULAR" } }, at);
      for (const e of events) room.take(e, at);
      if (at.phase === "REGULAR_SEASON" && results.length > 0) records = applyResults(records, results);
      const out = room.close(at, records);
      changes.push(...out.changes);
      headlines.push(...out.headlines.map((c) => ({ week: `${at.phase}/${at.week}`, kind: c.kind, ...(c.flavor === undefined ? {} : { flavor: c.flavor }), teams: c.teams.map(String) })));
      return out;
    },
    changes, headlines,
    get records() { return records; },
  };
}

/** A1 loses to A2 every week (and the other six teams split their games). */
const weekOf = (w: number, a1Wins = false): GameResult[] => [
  a1Wins ? game("A1", 24, "A2", 10, {}, `W${w}-A1`) : game("A1", 10, "A2", 24, {}, `W${w}-A1`),
  game("A3", 20, "A4", 17, {}, `W${w}-A3`), game("B1", 20, "B2", 17, {}, `W${w}-B1`), game("B3", 20, "B4", 17, {}, `W${w}-B3`),
];
const stagesOf = (changes: Extract<FranchiseEvent, { type: "STORYLINE_CHANGED" }>[], template: string, team: TeamId) =>
  changes.filter((c) => c.payload.storyline.template === template && c.payload.storyline.cast.teams[0] === team)
    .map((c) => c.payload.storyline.ended?.outcome ?? c.payload.storyline.stage);

describe("the head coach's seat", () => {
  it("heats with losses, climbs whispers, hot, brink, and is saved by a playoff berth", () => {
    const d = driver(createStoryRoom({ league: LEAGUE, seats: SEATS }));
    for (let w = 1; w <= 10; w++) d.week(day(w, 7), [], weekOf(w));
    expect(stagesOf(d.changes, "COACH_HOT_SEAT", T.A1!)).toEqual(["whispers", "hot", "brink"]);
    d.week(day(1, 1, "PLAYOFFS"), [{ type: "PLAYOFF_FIELD_SET", payload: { season: 2027, seeds: [{ conference: "ATL" as never, teams: [T.A1!, T.A3!] }] } }]);
    expect(stagesOf(d.changes, "COACH_HOT_SEAT", T.A1!)).toEqual(["whispers", "hot", "brink", "saved"]);
    // Winners never heat: the teams that won every week opened no hot seat.
    const winners = new Set([T.A2, T.A3, T.B1, T.B3].map(String));
    expect(d.changes.filter((c) => c.payload.storyline.template === "COACH_HOT_SEAT" && winners.has(String(c.payload.storyline.cast.teams[0])))).toEqual([]);
    // Each stage was reached only once its heat line was.
    const brink = d.changes.find((c) => c.payload.storyline.stage === "brink")!;
    expect(brink.payload.storyline.heat).toBeGreaterThanOrEqual(STAGE_LINES.COACH_HOT_SEAT[2]!.heat);
    expect(brink.payload.from).toBe("hot");
  });

  it("ends without a headline of its own when he is fired, and cools to an ending when the team turns it round", () => {
    const fired = driver(createStoryRoom({ league: LEAGUE, seats: SEATS }));
    for (let w = 1; w <= 5; w++) fired.week(day(w, 7), [], weekOf(w));
    const before = fired.headlines.length;
    fired.week(day(6, 2), [{ type: "STAFF_DEPARTED", payload: { staff: H(T.A1!), team: T.A1!, reason: "FIRED" } }]);
    expect(stagesOf(fired.changes, "COACH_HOT_SEAT", T.A1!).at(-1)).toBe("fired");
    expect(fired.headlines.length).toBe(before);

    const turned = driver(createStoryRoom({ league: LEAGUE, seats: SEATS }));
    for (let w = 1; w <= 3; w++) turned.week(day(w, 7), [], weekOf(w));
    for (let w = 4; w <= 12; w++) turned.week(day(w, 7), [], weekOf(w, true));
    expect(stagesOf(turned.changes, "COACH_HOT_SEAT", T.A1!)).toEqual(["whispers", "cooled"]);
  });

  it("ends once the coaching changes are done: a coach who was in real trouble survived, and whispers just die down", () => {
    const over: FranchiseEvent = { type: "CALENDAR_PHASE_ENTERED", payload: { phase: "OFF_EVAL" } };
    const change = (t: TeamId): FranchiseEvent[] => [
      { type: "STAFF_DEPARTED", payload: { staff: H(t), team: t, reason: "FIRED" } }, { type: "STAFF_HIRED", payload: { staff: sid(`NEW-${String(t)}`), team: t, role: "HEAD_COACH" } },
    ];
    const told = (out: ReturnType<StoryRoom["close"]>) => [...out.headlines, ...out.more].filter((c) => c.kind === "COACH_HOT_SEAT").map((c) => [c.flavor, String(c.teams[0])]);

    const d = driver(createStoryRoom({ league: LEAGUE, seats: SEATS }));
    for (let w = 1; w <= 10; w++) d.week(day(w, 7), [], weekOf(w)); // A1, A4, B2 and B4 lose them all
    // The week the season is over, with its firings and hires, and another with one more: nobody has survived yet.
    expect(told(d.week(day(1, 7, "OFF_EVAL"), [over, ...change(T.B2!)]))).toEqual([]);
    expect(told(d.week(day(2, 7, "OFF_EVAL"), change(T.B4!)))).toEqual([]);
    expect(stagesOf(d.changes, "COACH_HOT_SEAT", T.A1!)).toEqual(["whispers", "hot", "brink"]);
    expect(told(d.week(day(3, 7, "OFF_EVAL"), []))).toEqual([["survived", "A1"], ["survived", "A4"]]);
    expect(stagesOf(d.changes, "COACH_HOT_SEAT", T.A1!)).toEqual(["whispers", "hot", "brink", "survived"]);
    expect([T.B2!, T.B4!].map((t) => stagesOf(d.changes, "COACH_HOT_SEAT", t).at(-1))).toEqual(["fired", "fired"]);

    const talk = driver(createStoryRoom({ league: LEAGUE, seats: SEATS }));
    for (let w = 1; w <= 3; w++) talk.week(day(w, 7), [], weekOf(w));
    talk.week(day(1, 7, "OFF_EVAL"), [over]);
    expect(told(talk.week(day(2, 7, "OFF_EVAL"), []))).toEqual([]);
    expect(stagesOf(talk.changes, "COACH_HOT_SEAT", T.A1!)).toEqual(["whispers", "survived"]);
  });

  it("neither opens nor climbs once the season is over, however angry it gets", () => {
    const d = driver(createStoryRoom({ league: LEAGUE, seats: SEATS }));
    for (let w = 1; w <= 5; w++) d.week(day(w, 7), [], weekOf(w));
    const [seats, stages] = [d.headlines.length, stagesOf(d.changes, "COACH_HOT_SEAT", T.A1!)];
    const furious = [T.A1!, T.A2!].map((t): FranchiseEvent => ({ type: "COURSE_ARGUED", payload: { team: t, season: 2027, week: 18, gm: G(t), coach: H(t), gmStance: "SELL", coachStance: "BUY", heat: "RIFT", outcome: "SELL", byRecord: false } as never }));
    d.week(day(1, 7, "OFF_EVAL"), [{ type: "CALENDAR_PHASE_ENTERED", payload: { phase: "OFF_EVAL" } }, ...furious]);
    expect(stagesOf(d.changes, "COACH_HOT_SEAT", T.A1!)).toEqual(stages);
    for (let w = 1; w <= 5; w++) d.week(day(w, 7, "OFF_RESET_FA"), furious);
    for (let w = 1; w <= 3; w++) d.week(day(w, 7, "TRAINING_CAMP"), furious);
    expect(stagesOf(d.changes, "COACH_HOT_SEAT", T.A1!).slice(stages.length)).toEqual(["survived"]);
    expect(stagesOf(d.changes, "COACH_HOT_SEAT", T.A2!)).toEqual([]);
    expect(d.headlines.slice(seats).filter((h) => h.kind === "COACH_HOT_SEAT").map((h) => h.flavor).filter((f) => f !== "survived")).toEqual([]);
  });

  it("stays quiet about a coach whose team wins, however its last games went", () => {
    const d = driver(createStoryRoom({ league: LEAGUE, seats: SEATS }));
    for (let w = 1; w <= 8; w++) d.week(day(w, 7), [], weekOf(w, true));
    for (let w = 9; w <= 13; w++) d.week(day(w, 7), [], weekOf(w)); // 8-0 to 8-5, a share of .615
    expect(8 / 13).toBeGreaterThan(COACH_HEAT.safeShare);
    expect(stagesOf(d.changes, "COACH_HOT_SEAT", T.A1!)).toEqual([]);
    d.week(day(14, 7), [], weekOf(14)); // 8-6: six losses' heat at once
    expect(stagesOf(d.changes, "COACH_HOT_SEAT", T.A1!)).toEqual(["hot"]);
    d.week(day(15, 7), [], weekOf(15)); // 8-7 is still a winning record: hot at the most
    expect(d.changes.at(-1)!.payload.storyline.heat).toBeLessThan(STAGE_LINES.COACH_HOT_SEAT[2]!.heat);
    for (const w of [16, 17]) d.week(day(w, 7), [], weekOf(w)); // 8-8, 8-9
    expect(stagesOf(d.changes, "COACH_HOT_SEAT", T.A1!)).toEqual(["hot", "brink"]);
    expect(d.headlines.filter((h) => h.flavor === "brink" && h.teams[0] === "A1").map((h) => h.week)).toEqual(["REGULAR_SEASON/16"]);
  });

  it("goes easier on a coach in his first season", () => {
    const veteran = driver(createStoryRoom({ league: LEAGUE, seats: SEATS }));
    const rookie = driver(createStoryRoom({ league: LEAGUE, seats: SEATS }));
    rookie.week(day(1, 1, "TRAINING_CAMP"), [{ type: "STAFF_HIRED", payload: { staff: sid("NEW"), team: T.A1!, role: "HEAD_COACH" } }]);
    for (let w = 1; w <= 3; w++) { veteran.week(day(w, 7), [], weekOf(w)); rookie.week(day(w, 7), [], weekOf(w)); }
    expect(stagesOf(veteran.changes, "COACH_HOT_SEAT", T.A1!)).toEqual(["whispers"]);
    expect(stagesOf(rookie.changes, "COACH_HOT_SEAT", T.A1!)).toEqual([]);
    expect(COACH_HEAT.honeymoon).toBeLessThan(1);
  });
});

describe("a coach who takes over during a season (step 3)", () => {
  it("is no new coach in doubt, and his seat is not hot, until the season after", () => {
    const d = driver(createStoryRoom({ league: LEAGUE, seats: SEATS }));
    const change = (at: CalendarStamp, out: string) => d.week(at, [
      { type: "STAFF_DEPARTED", payload: { staff: H(T.A1!), team: T.A1!, reason: "FIRED" } },
      { type: "STAFF_HIRED", payload: { staff: sid(out), team: T.A1!, role: "HEAD_COACH" } },
    ]);
    change(day(2, 2), "INTERIM");
    // A1 loses every game, by enough to put any coach on the hot seat.
    for (let w = 2; w <= 17; w++) d.week(day(w, 7), [], weekOf(w));
    expect(stagesOf(d.changes, "COACH_HOT_SEAT", T.A1!)).toEqual([]);
    expect(stagesOf(d.changes, "FIRST_YEAR_COACH", T.A1!)).toEqual(["new"]);
    expect(d.headlines.filter((h) => h.teams[0] === "A1" && (h.kind === "COACH_HOT_SEAT" || h.kind === "FIRST_YEAR_COACH"))).toEqual([]);
    // Kept on, he is judged by the next season like any new head coach.
    for (let w = 1; w <= 9; w++) d.week({ ...day(w, 7), season: day(w, 7).season + 1 }, [], weekOf(w));
    expect(stagesOf(d.changes, "FIRST_YEAR_COACH", T.A1!)).toEqual(["new", "doubts"]);
    expect(stagesOf(d.changes, "COACH_HOT_SEAT", T.A1!).length).toBeGreaterThan(0);
  });
});

describe("a new head coach's first season", () => {
  it("opens quietly on the hire, is read at midseason and judged when the season ends", () => {
    const d = driver(createStoryRoom({ league: LEAGUE, seats: SEATS }));
    d.week({ season: 2026, phase: "OFF_EVAL", week: 2, day: 1 }, [
      { type: "STAFF_DEPARTED", payload: { staff: H(T.B1!), team: T.B1!, reason: "FIRED" } },
      { type: "STAFF_HIRED", payload: { staff: sid("NEW-B1"), team: T.B1!, role: "HEAD_COACH" } },
    ]);
    expect(stagesOf(d.changes, "FIRST_YEAR_COACH", T.B1!)).toEqual(["new"]);
    expect(d.headlines).toEqual([]);
    for (let w = 1; w <= 9; w++) d.week(day(w, 7), [], weekOf(w));
    expect(stagesOf(d.changes, "FIRST_YEAR_COACH", T.B1!)).toEqual(["new", "honeymoon"]);
    d.week(day(1, 1, "OFF_EVAL"), [{ type: "CALENDAR_PHASE_ENTERED", payload: { phase: "OFF_EVAL" } }]);
    expect(stagesOf(d.changes, "FIRST_YEAR_COACH", T.B1!)).toEqual(["new", "honeymoon", "goodStart"]);
  });
});

describe("the GM and the head coach falling out", () => {
  const grudge = (rift: "OPENED" | "REPAIRED"): FranchiseEvent => ({
    type: "RELATIONSHIP_CHANGED",
    payload: { from: G(T.B2!), of: { staff: H(T.B2!) }, delta: rift === "OPENED" ? -25 : 10, cause: "TEST", before: "professional", after: rift === "OPENED" ? "strained" : "professional", rift },
  });

  it("opens on a grudge between them and ends when it is repaired", () => {
    const d = driver(createStoryRoom({ league: LEAGUE, seats: SEATS }));
    d.week(day(3, 7), [grudge("OPENED")]);
    expect(stagesOf(d.changes, "FRONT_OFFICE_SPLIT", T.B2!)).toEqual(["split"]);
    const story = d.changes.at(-1)!.payload.storyline;
    expect(story.cast.staff).toEqual([G(T.B2!), H(T.B2!)]);
    d.week(day(4, 7), [{ type: "COURSE_ARGUED", payload: { team: T.B2!, season: 2027, week: 4, gm: G(T.B2!), coach: H(T.B2!), gmStance: "SELL", coachStance: "BUY", heat: "RIFT", outcome: "SELL" } }]);
    expect(stagesOf(d.changes, "FRONT_OFFICE_SPLIT", T.B2!)).toEqual(["split", "feud"]);
    d.week(day(5, 7), [grudge("REPAIRED")]);
    expect(stagesOf(d.changes, "FRONT_OFFICE_SPLIT", T.B2!)).toEqual(["split", "feud", "patched"]);
  });

  it("ends when one of them leaves", () => {
    const d = driver(createStoryRoom({ league: LEAGUE, seats: SEATS }));
    d.week(day(3, 7), [grudge("OPENED")]);
    d.week(day(4, 2), [{ type: "STAFF_DEPARTED", payload: { staff: H(T.B2!), team: T.B2!, reason: "FIRED" } }]);
    expect(stagesOf(d.changes, "FRONT_OFFICE_SPLIT", T.B2!)).toEqual(["split", "oneGone"]);
  });
});

describe("the GM's seat", () => {
  const field = (season: number, teams: TeamId[]): FranchiseEvent => ({ type: "PLAYOFF_FIELD_SET", payload: { season, seeds: [{ conference: "ATL" as never, teams }] } });

  it("opens after a losing season out of the playoffs, heats after a second, carried by the save, and the playoffs save him", () => {
    const first = driver(createStoryRoom({ league: LEAGUE, seats: SEATS }));
    for (let w = 1; w <= 6; w++) first.week(day(w, 7), [], weekOf(w));
    first.week(day(1, 1, "PLAYOFFS"), [field(2027, [T.A2!, T.A3!, T.B1!, T.B3!])]);
    expect(stagesOf(first.changes, "GM_HOT_SEAT", T.A1!)).toEqual(["questions"]);
    // A losing team out of the playoffs only: A4, B2 and B4 lost too, so they are questioned as well.
    expect(first.changes.filter((c) => c.payload.storyline.template === "GM_HOT_SEAT").map((c) => String(c.payload.storyline.cast.teams[0])).sort())
      .toEqual(["A1", "A4", "B2", "B4"]);

    // The next season, a new room starts from the saved storylines.
    const saved = JSON.parse(JSON.stringify(createRoomFrom(first))) as StorylineState[];
    const next = driver(createStoryRoom({ league: LEAGUE, seats: SEATS, storylines: saved }));
    const day28 = (w: number, d: number, phase: CalendarStamp["phase"] = "REGULAR_SEASON"): CalendarStamp => ({ season: 2028, phase, week: w, day: d });
    for (let w = 1; w <= 6; w++) next.week(day28(w, 7), [], weekOf(w));
    next.week(day28(1, 1, "PLAYOFFS"), [field(2028, [T.A2!, T.A3!, T.A4!, T.B1!, T.B3!])]);
    expect(stagesOf(next.changes, "GM_HOT_SEAT", T.A1!)).toEqual(["hot"]);
    expect(stagesOf(next.changes, "GM_HOT_SEAT", T.A4!)).toEqual(["saved"]);
  });

  /** The storylines a room kept (what a save holds). */
  function createRoomFrom(d: ReturnType<typeof driver>): StorylineState[] {
    const byId = new Map<string, StorylineState>();
    for (const c of d.changes) byId.set(String(c.payload.storyline.id), c.payload.storyline);
    return [...byId.values()];
  }
});

describe("how much (Q2, Q3)", () => {
  /** Grudges and losing runs on one team at once: a hot seat, a split and a first-year coach. */
  function busy(focus?: TeamId) {
    const d = driver(createStoryRoom({ league: LEAGUE, seats: SEATS, ...(focus ? { focus } : {}) }));
    d.week(day(1, 1, "TRAINING_CAMP"), [
      { type: "STAFF_HIRED", payload: { staff: sid("NEW"), team: T.A1!, role: "HEAD_COACH" } },
    ]);
    d.week(day(1, 2, "TRAINING_CAMP"), [{ type: "RELATIONSHIP_CHANGED", payload: { from: G(T.A1!), of: { staff: sid("NEW") }, delta: -25, cause: "TEST", before: "professional", after: "strained", rift: "OPENED" } }]);
    for (let w = 1; w <= 8; w++) d.week(day(w, 7), [], weekOf(w));
    return d;
  }

  it("holds at most 2 live storylines on another team and 3 on the user's", () => {
    const other = busy();
    const opened = (d: ReturnType<typeof driver>) => new Set(d.changes.filter((c) => c.payload.from === undefined && c.payload.storyline.cast.teams[0] === T.A1).map((c) => c.payload.storyline.template));
    expect(opened(other).size).toBe(MAX_LIVE.other);
    expect(opened(busy(T.A1!)).size).toBe(MAX_LIVE.focus);
  });

  it("opens the user's team's storylines on lower lines", () => {
    // Two losses: 20 heat, under the opening line of 25 but over 0.8 of it.
    const other = driver(createStoryRoom({ league: LEAGUE, seats: SEATS }));
    const mine = driver(createStoryRoom({ league: LEAGUE, seats: SEATS, focus: T.A1! }));
    for (let w = 1; w <= 2; w++) { other.week(day(w, 7), [], weekOf(w)); mine.week(day(w, 7), [], weekOf(w)); }
    expect(stagesOf(other.changes, "COACH_HOT_SEAT", T.A1!)).toEqual([]);
    expect(stagesOf(mine.changes, "COACH_HOT_SEAT", T.A1!)).toEqual(["whispers"]);
  });

  it("offers at most one storyline headline a week, and one more of the user's team", () => {
    const losers: GameResult[] = [game("A1", 0, "A2", 30, {}, "x1"), game("A3", 0, "A4", 30, {}, "x2"), game("B1", 0, "B2", 30, {}, "x3"), game("B3", 0, "B4", 30, {}, "x4")];
    for (const focus of [undefined, T.B3!]) {
      const d = driver(createStoryRoom({ league: LEAGUE, seats: SEATS, ...(focus ? { focus } : {}) }));
      for (let w = 1; w <= 6; w++) {
        const out = d.week(day(w, 7), [], losers.map((g) => ({ ...g, gameId: `${String(g.gameId)}-${w}` as never })));
        expect(out.headlines.length).toBeLessThanOrEqual(focus ? 2 : 1);
        if (focus) expect(out.headlines.filter((h) => h.teams[0] === focus).length).toBeLessThanOrEqual(1);
      }
      expect(d.headlines.length).toBeGreaterThan(0);
    }
  });
});

describe("the desk runs the storylines (S1)", () => {
  const sched = schedule(17);
  const seats = SEATS.map((s) => ({ ...s }));

  it("publishes storyline headlines, hands out each change once, and keeps the storylines for a save", () => {
    const desk = createNewsDesk({ ...input(sched, "arcs"), staff: seats });
    const eds = seasonEvents(sched, "arcs").flatMap((e) => desk.take(e));
    eds.push(...desk.finish());
    const changes = desk.storylineChanges();
    expect(changes.length).toBeGreaterThan(0);
    expect(desk.storylineChanges()).toEqual([]);
    for (const c of changes) expect(c.event.type).toBe("STORYLINE_CHANGED");
    expect(changes.map((c) => c.seq)).toEqual(changes.map((_, i) => i));
    const arcStories = eds.flatMap((e) => e.stories).filter((s) => ["COACH_HOT_SEAT", "FIRST_YEAR_COACH", "FRONT_OFFICE_SPLIT", "GM_HOT_SEAT"].includes(s.event.payload.kind));
    expect(arcStories.length).toBeGreaterThan(0);
    for (const s of arcStories) expect(s.event.payload.headline).not.toMatch(/[HG]-/); // staff by job, never by name
    // At most one storyline headline in any edition (no user's team here).
    for (const e of eds) expect(e.stories.filter((s) => arcStories.includes(s)).length).toBeLessThanOrEqual(1);
    // The kept storylines are every changed one, at its last stage (its heat moves between changes too).
    const last = new Map(changes.map((c) => [String(c.event.payload.storyline.id), c.event.payload.storyline]));
    const brief = (x: StorylineState) => [String(x.id), x.stage, x.ended?.outcome ?? null];
    expect(desk.storylines().map(brief)).toEqual([...last.values()].map(brief));
  });

  it("gives the same storylines for the same events (Iron Rule 4)", () => {
    const run = () => {
      const desk = createNewsDesk({ ...input(sched, "same"), staff: seats });
      for (const e of seasonEvents(sched, "same")) desk.take(e);
      desk.finish();
      return JSON.stringify(desk.storylineChanges());
    };
    expect(run()).toBe(run());
  });

  it("opens no storyline about the people in charge for a desk with no head coaches or GMs, only the teams' own", () => {
    const events = seasonEvents(sched, "plain");
    const desk = createNewsDesk(input(sched, "plain"));
    for (const e of events) desk.take(e);
    desk.finish();
    // Step 2: a rivalry is the teams' own, so it needs no seats.
    const templates = new Set(desk.storylineChanges().map((c) => c.event.payload.storyline.template));
    for (const t of templates) expect(CAPPED.has(t)).toBe(false);
    expect(writeNews(input(sched, "plain"), events).flatMap((e) => e.stories).length).toBeGreaterThan(0);
  });
});
