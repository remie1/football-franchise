/**
 * THE LOCKER ROOM IN THE NEWS (ADR-102 step 3, `LOCKER_ROOM`'s first stages).
 *
 * With personality on, franchise reads each team's room once a week (`LOCKER_ROOM_READ`, -100 lost to
 * 100 united). The story room opens `LOCKER_ROOM` uneasy at -25 or below (the focus team's on a lower
 * line), climbs to lost at -50 or below, and ends mended once the room is back above -10, each with a
 * headline. A head coach's departure ends it quietly (the coaching beat has that news), and so does the
 * season's end. With no reading (personality off) it never opens.
 */
import { describe, expect, it } from "vitest";
import {
  type CalendarStamp, type FranchiseEvent, type GameResult, type StaffId, type StaffRole, type TeamId,
} from "@ff/contracts";
import { applyResults, type Records } from "../src/news/records.js";
import type { Candidate } from "../src/news/stories.js";
import { FOCUS_OPEN_SHARE, ROOM_LINES, STAGE_LINES, createStoryRoom, type StoryRoom } from "../src/stories/room.js";
import { ALL, EMPTY, LEAGUE, T, day, game } from "./fixtures.js";

const sid = (s: string) => s as StaffId;
const H = (t: TeamId) => sid(`H-${String(t)}`);
const SEATS = ALL.map((team) => ({ id: H(team), team, role: "HEAD_COACH" as StaffRole }));
const A1 = T.A1!;
const A2 = T.A2!;

type Change = Extract<FranchiseEvent, { type: "STORYLINE_CHANGED" }>;

const read = (team: TeamId, room: number): FranchiseEvent => ({ type: "LOCKER_ROOM_READ", payload: { team, room, groups: {} } });

function driver(room: StoryRoom) {
  let records: Records = EMPTY;
  const changes: Change[] = [];
  const headlines: Candidate[] = [];
  return {
    room,
    week(at: CalendarStamp, events: FranchiseEvent[], results: GameResult[] = []) {
      for (const r of results) room.take({ type: "GAME_COMPLETED", payload: { result: r, kind: "REGULAR" } }, at);
      for (const e of events) room.take(e, at);
      if (results.length > 0) records = applyResults(records, results);
      const out = room.close(at, records, {});
      changes.push(...out.changes);
      headlines.push(...out.headlines);
      return out;
    },
    changes, headlines,
  };
}
const stagesOf = (changes: Change[], team: TeamId) =>
  changes.filter((c) => c.payload.storyline.template === "LOCKER_ROOM" && c.payload.storyline.cast.teams[0] === team)
    .map((c) => c.payload.storyline.ended?.outcome ?? c.payload.storyline.stage);
const roomHeadlines = (headlines: Candidate[]) => headlines.filter((h) => h.kind === "LOCKER_ROOM").map((h) => h.flavor);

describe("the locker room storyline (ADR-102 step 3)", () => {
  it("keeps its lines on the room's reading", () => {
    expect(ROOM_LINES).toEqual({ uneasy: 25, lost: 50, mended: 10 });
    expect(STAGE_LINES.LOCKER_ROOM).toEqual([{ stage: "uneasy", heat: ROOM_LINES.uneasy }, { stage: "lost", heat: ROOM_LINES.lost }]);
  });

  it("opens uneasy at -25, is lost at -50, and ends mended above -10, with a headline at each", () => {
    const d = driver(createStoryRoom({ league: LEAGUE, seats: SEATS }));
    const readings = [-20, -25, -40, -50, -30, -10, -9];
    // No games, so no other storyline (a losing coach's hot seat) takes the week's storyline headline.
    readings.forEach((r, i) => d.week(day(3 + i, 7), [read(A1, r)]));
    expect(stagesOf(d.changes, A1)).toEqual(["uneasy", "lost", "mended"]);
    // Opened at week 4 (the -25 reading), lost at week 6, mended at week 9 (-10 is not yet above -10).
    const at = d.changes.filter((c) => c.payload.storyline.template === "LOCKER_ROOM").map((c) => c.payload.storyline.changed.week);
    expect(at).toEqual([4, 6, 9]);
    expect(roomHeadlines(d.headlines)).toEqual(["uneasy", "lost", "mended"]);
    const story = d.changes.find((c) => c.payload.storyline.template === "LOCKER_ROOM")!.payload.storyline;
    expect(story.cast).toEqual({ teams: [A1], staff: [H(A1)], players: [] });
    expect(story.heat).toBe(25);
    // A2's room was never read: no storyline.
    expect(stagesOf(d.changes, A2)).toEqual([]);
  });

  it("opens the focus team's on a lower line", () => {
    const line = -ROOM_LINES.uneasy * FOCUS_OPEN_SHARE; // -20
    const d = driver(createStoryRoom({ league: LEAGUE, seats: SEATS, focus: A1 }));
    d.week(day(5, 7), [read(A1, line), read(A2, line)]);
    expect(stagesOf(d.changes, A1)).toEqual(["uneasy"]);
    expect(stagesOf(d.changes, A2)).toEqual([]);
  });

  it("ends quietly when the head coach leaves, opening anew only on the next week's reading", () => {
    const d = driver(createStoryRoom({ league: LEAGUE, seats: SEATS }));
    d.week(day(4, 7), [read(A1, -30)]);
    d.week(day(5, 7), [{ type: "STAFF_DEPARTED", payload: { staff: H(A1), team: A1, reason: "FIRED" } }, read(A1, -30)]);
    expect(stagesOf(d.changes, A1)).toEqual(["uneasy", "fired"]);
    expect(roomHeadlines(d.headlines)).toEqual(["uneasy"]);
    d.week(day(6, 7), [read(A1, -30)]);
    expect(stagesOf(d.changes, A1)).toEqual(["uneasy", "fired", "uneasy"]);
    // The new one has no head coach in its cast until one is hired.
    const reopened = d.changes.filter((c) => c.payload.storyline.template === "LOCKER_ROOM").at(-1)!.payload.storyline;
    expect(reopened.cast.staff).toEqual([]);
    expect(reopened.opened.week).toBe(6);
  });

  it("ends quietly when the season is over", () => {
    const d = driver(createStoryRoom({ league: LEAGUE, seats: SEATS }));
    d.week(day(16, 7), [read(A1, -55)]);
    d.week(day(1, 1, "OFF_EVAL"), [{ type: "CALENDAR_PHASE_ENTERED", payload: { phase: "OFF_EVAL" } }]);
    expect(stagesOf(d.changes, A1)).toEqual(["lost", "offseason"]);
    expect(roomHeadlines(d.headlines)).toEqual(["lost"]);
    expect(d.room.storylines().filter((s) => s.template === "LOCKER_ROOM" && s.ended === undefined)).toEqual([]);
  });

  it("never opens with no reading (personality off)", () => {
    const d = driver(createStoryRoom({ league: LEAGUE, seats: SEATS }));
    for (let w = 1; w <= 17; w++) d.week(day(w, 7), [], [game("A1", 0, "A2", 35, {}, `g${w}`)]);
    expect(d.changes.filter((c) => c.payload.storyline.template === "LOCKER_ROOM")).toEqual([]);
  });
});
