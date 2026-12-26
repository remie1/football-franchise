/**
 * THE COACHING BEAT (ADR-084 L4; coaching-change news, Q5 a; leaks, Q4 b).
 *
 *  1. Every head coach who leaves and every one hired gets a headline; coordinator moves, one roundup.
 *  2. Only a man holding a strained or broken view leaks, never by name, about once in two years
 *     strained and once a year broken, at most once a team a week, and only in the room left.
 *  3. A grudge opening is its own story.
 */
import { describe, expect, it } from "vitest";
import {
  type CalendarStamp, type FranchiseEvent, type FranchiseEventEnvelope, type RelationshipWord, type StaffId, type TeamId,
} from "@ff/contracts";
import { writeNews } from "../src/news/desk.js";
import { LEAK_AGAIN, type StaffSeat, type StaffView } from "../src/news/staff.js";
import { linesFor } from "../src/news/words.js";
import { day, input, schedule, seasonEvents, T } from "./fixtures.js";

const sched = schedule(18);
const sid = (s: string) => s as StaffId;
/** Each team: head coach H-<team>, coordinators O-, D-, S-. */
const SEATS: StaffSeat[] = Object.values(T).flatMap((team) => ([
  ["H", "HEAD_COACH"], ["O", "OC"], ["D", "DC"], ["S", "STC"],
] as const).map(([p, role]) => ({ id: sid(`${p}-${String(team)}`), team, role })));

const offDay = (week: number): CalendarStamp => day(week, 1, "OFF_EVAL");
let seq = 10_000;
const at = (when: CalendarStamp, event: FranchiseEvent): FranchiseEventEnvelope => ({ seq: seq++, at: when, event });
const stories = (eds: ReturnType<typeof writeNews>) => eds.flatMap((e) => e.stories.map((s) => ({ label: e.label, ...s.event.payload })));

describe("coaching changes (Q5 a)", () => {
  const w = offDay(1);
  const carousel = [
    at(w, { type: "STAFF_DEPARTED", payload: { staff: sid(`H-${String(T.A1)}`), team: T.A1!, reason: "FIRED" } }),
    at(w, { type: "STAFF_DEPARTED", payload: { staff: sid(`H-${String(T.B1)}`), team: T.B1!, reason: "FIRED" } }),
    at(w, { type: "STAFF_DEPARTED", payload: { staff: sid(`D-${String(T.A3)}`), team: T.A3!, reason: "FIRED" } }),
    at(w, { type: "STAFF_HIRED", payload: { staff: sid(`O-${String(T.A1)}`), team: T.A1!, role: "HEAD_COACH" } }),
    at(w, { type: "STAFF_DEPARTED", payload: { staff: sid(`O-${String(T.A2)}`), team: T.A2!, reason: "HIRED_AWAY" } }),
    at(w, { type: "STAFF_HIRED", payload: { staff: sid(`O-${String(T.A2)}`), team: T.B1!, role: "HEAD_COACH" } }),
    at(w, { type: "STAFF_HIRED", payload: { staff: sid("NEW-1"), team: T.A3!, role: "DC" } }),
  ];
  const events = [...seasonEvents(sched, "beat"), ...carousel, at(offDay(2), { type: "CALENDAR_PHASE_ENTERED", payload: { phase: "OFF_EVAL" } })];
  const eds = writeNews({ ...input(sched), staff: SEATS }, events);
  const coaching = stories(eds).filter((s) => s.label === "Coaching changes");

  it("runs a headline for each head coach who leaves and each one hired, whatever the cap", () => {
    expect(coaching.filter((s) => s.kind === "COACH_DEPARTS").map((s) => s.teams.map(String))).toEqual([[String(T.A1)], [String(T.B1)]]);
    expect(coaching.filter((s) => s.kind === "COACH_HIRED")).toHaveLength(2);
  });

  it("tells a promotion from a hire off another staff, and names jobs and teams, never men", () => {
    const hires = coaching.filter((s) => s.kind === "COACH_HIRED").map((s) => s.headline);
    expect(hires.some((h) => /offensive coordinator/.test(h) && /Ashford|Anchors/.test(h))).toBe(true);
    expect(hires.some((h) => /Bayport|Bison/.test(h))).toBe(true);
    for (const s of coaching) expect(s.headline).not.toMatch(/H-|O-|D-|NEW-/);
  });

  it("tells a change made during the season as one: no \"Black Monday\", an interim for the rest of it, and the interim who is not kept (ADR-100 step 3)", () => {
    const wed = day(6, 3, "REGULAR_SEASON");
    const lines = (kind: string) => [...linesFor("COACH_DEPARTS", kind).straight, ...linesFor("COACH_DEPARTS", kind).punchy];
    const names = (kind: string) => [...linesFor("COACH_HIRED", kind).straight, ...linesFor("COACH_HIRED", kind).punchy];
    const fits = (headline: string, all: readonly string[]) =>
      all.some((l) => new RegExp(`^${l.replace(/[.*+?^$()|[\]\\]/g, "\\$&").replace(/\{\w+\}/g, ".+")}$`).test(headline));
    for (const [who, told] of [[`D-${String(T.A3)}`, "interim"], ["POSITION-COACH", "interimStaff"]] as const) {
      const all = stories(writeNews({ ...input(sched, who), staff: SEATS }, [
        at(wed, { type: "STAFF_DEPARTED", payload: { staff: sid(`H-${String(T.A3)}`), team: T.A3!, reason: "FIRED" } }),
        at(wed, { type: "STAFF_HIRED", payload: { staff: sid(who), team: T.A3!, role: "HEAD_COACH" } }),
        at(w, { type: "STAFF_DEPARTED", payload: { staff: sid(who), team: T.A3!, reason: "CONTRACT_EXPIRED" } }),
        at(w, { type: "STAFF_HIRED", payload: { staff: sid("NEW-9"), team: T.A3!, role: "HEAD_COACH" } }),
      ]));
      const gone = all.filter((s) => s.kind === "COACH_DEPARTS").map((s) => s.headline);
      const come = all.filter((s) => s.kind === "COACH_HIRED").map((s) => s.headline);
      expect(gone).toHaveLength(2);
      expect(fits(gone[0]!, lines("firedInSeason"))).toBe(true);
      expect(fits(gone[1]!, lines("interimOut"))).toBe(true);
      expect(come).toHaveLength(2);
      expect(fits(come[0]!, names(told))).toBe(true);
      expect(fits(come[1]!, names("outside"))).toBe(true);
    }
  });

  it("rolls the coordinator moves into one roundup", () => {
    const roundup = coaching.filter((s) => s.kind === "COORDINATOR_ROUNDUP");
    expect(roundup).toHaveLength(1);
    expect(roundup[0]!.headline).toMatch(/\b(2|two)\b/i); // two seats: A2's OC (gone), A3's DC (left and filled)
  });

  it("words one staff's coordinator change as that team's, never \"1 jobs across 1 teams\"", () => {
    const one = (moves: FranchiseEventEnvelope[]) => stories(writeNews({ ...input(sched), staff: SEATS }, moves))
      .filter((s) => s.kind === "COORDINATOR_ROUNDUP");
    for (const seed of ["c1", "c2", "c3", "c4"]) {
      const single = stories(writeNews({ ...input(sched, seed), staff: SEATS }, [
        at(w, { type: "STAFF_DEPARTED", payload: { staff: sid(`D-${String(T.A3)}`), team: T.A3!, reason: "FIRED" } }),
      ])).filter((s) => s.kind === "COORDINATOR_ROUNDUP");
      expect(single).toHaveLength(1);
      expect(single[0]!.teams).toEqual([T.A3]);
      expect(single[0]!.headline).toMatch(/Cedar Point|Comets/);
      expect(single[0]!.headline).not.toMatch(/\b1\b|jobs|teams/);
    }
    const both = one([
      at(w, { type: "STAFF_DEPARTED", payload: { staff: sid(`D-${String(T.A3)}`), team: T.A3!, reason: "FIRED" } }),
      at(w, { type: "STAFF_DEPARTED", payload: { staff: sid(`O-${String(T.A3)}`), team: T.A3!, reason: "FIRED" } }),
    ]);
    expect(both).toHaveLength(1);
    expect(both[0]!.teams).toEqual([T.A3]);
    expect(both[0]!.headline).toMatch(/two coordinator/);
  });
});

/** A year of quiet offseason weeks (one event each), with every view in `word`. */
function quietYear(word: RelationshipWord, seed = "leaks") {
  const views: StaffView[] = SEATS.filter((s) => s.role !== "HEAD_COACH").map((s) => ({
    from: s.id, of: { staff: sid(`H-${String(s.team)}`) }, word,
  }));
  const events: FranchiseEventEnvelope[] = [];
  for (let y = 0; y < 10; y++) {
    for (let w = 1; w <= 52; w++) {
      const when: CalendarStamp = { season: 2027 + y, phase: "OFF_SUMMER", week: w, day: 1 };
      events.push(at(when, { type: "CALENDAR_DEADLINE_REACHED", payload: { deadline: "x" } } as unknown as FranchiseEvent));
    }
  }
  return stories(writeNews({ ...input(sched, seed), staff: SEATS, views }, events));
}

describe("leaks (Q4 b)", () => {
  it("come only from a strained or broken view, about once a year a man when broken, half that strained", () => {
    const broken = quietYear("broken").filter((s) => s.kind === "LEAK");
    const strained = quietYear("strained").filter((s) => s.kind === "LEAK");
    // 24 coordinators over 10 years: about 240 broken, about 120 strained, less the one-a-team-a-week rule.
    expect(broken.length).toBeGreaterThan(160);
    expect(broken.length).toBeLessThan(300);
    expect(strained.length).toBeGreaterThan(70);
    expect(strained.length).toBeLessThan(170);
    expect(quietYear("professional").some((s) => s.kind === "LEAK")).toBe(false);
    expect(quietYear("good").some((s) => s.kind === "LEAK")).toBe(false);
  });

  it("do not tell of the same view again within weeks", () => {
    const [team, one] = [T.A3!, sid(`O-${String(T.A3)}`)];
    // One broken view for a thousand years of quiet weeks: about a thousand leaks, some weeks of them close by chance.
    const events = Array.from({ length: 52_000 }, (_, i): FranchiseEventEnvelope => at(
      { season: 2027 + Math.floor(i / 52), phase: "OFF_SUMMER", week: 1 + (i % 52), day: 1 }, { type: "CALENDAR_DEADLINE_REACHED", payload: { deadline: "x" } } as unknown as FranchiseEvent,
    ));
    const eds = writeNews({ ...input(sched, "again"), staff: SEATS, views: [{ from: one, of: { staff: sid(`H-${String(team)}`) }, word: "broken" }] }, events);
    const weeks = eds.filter((e) => e.stories.some((s) => s.event.payload.kind === "LEAK")).map((e) => 52 * e.at.season + e.at.week);
    expect(weeks.length).toBeGreaterThan(600);
    expect(Math.min(...weeks.slice(1).map((w, i) => w - weeks[i]!))).toBeGreaterThanOrEqual(LEAK_AGAIN);
  });

  it("name the job, never the man", () => {
    for (const s of quietYear("broken").filter((x) => x.kind === "LEAK")) {
      expect(s.headline).toMatch(/coordinator|staff/);
      expect(s.headline).not.toMatch(/O-|D-|S-|H-/);
    }
  });

  it("wait for room: a week whose games fill the paper carries none", () => {
    const views: StaffView[] = SEATS.filter((s) => s.role !== "HEAD_COACH").map((s) => ({ from: s.id, of: { staff: sid(`H-${String(s.team)}`) }, word: "broken" }));
    const eds = writeNews({ ...input(sched), staff: SEATS, views }, seasonEvents(sched, "beat"));
    for (const e of eds) {
      const leaks = e.stories.filter((s) => s.event.payload.kind === "LEAK").length;
      const others = e.stories.filter((s) => s.event.payload.kind !== "LEAK").length;
      if (leaks > 0) expect(others).toBeLessThan(4);
    }
  });

  it("follow the views as they move: a view that turns sour starts leaking, one that recovers stops", () => {
    const holder = sid(`O-${String(T.A1)}`);
    const boss = { staff: sid(`H-${String(T.A1)}`) };
    const change = (when: CalendarStamp, before: RelationshipWord, after: RelationshipWord) =>
      at(when, { type: "RELATIONSHIP_CHANGED", payload: { from: holder, of: boss, delta: 0, cause: "TEST", before, after } });
    const events: FranchiseEventEnvelope[] = [];
    for (let y = 0; y < 20; y++) {
      for (let w = 1; w <= 52; w++) {
        const when: CalendarStamp = { season: 2027 + y, phase: "OFF_SUMMER", week: w, day: 1 };
        if (y === 0 && w === 1) events.push(change(when, "professional", "broken"));
        else if (y === 10 && w === 1) events.push(change(when, "broken", "good"));
        else events.push(at(when, { type: "CALENDAR_DEADLINE_REACHED", payload: { deadline: "x" } } as unknown as FranchiseEvent));
      }
    }
    const eds = writeNews({ ...input(sched), staff: SEATS }, events);
    const leakSeasons = eds.filter((e) => e.stories.some((s) => s.event.payload.kind === "LEAK")).map((e) => e.at.season);
    expect(leakSeasons.length).toBeGreaterThan(3);
    for (const s of leakSeasons) expect(s).toBeLessThan(2037);
  });
});

describe("grudges", () => {
  it("a rift opening is a story of its own", () => {
    const when = offDay(3);
    const events = [at(when, { type: "RELATIONSHIP_CHANGED", payload: {
      from: sid(`D-${String(T.B2)}`), of: { staff: sid(`O-${String(T.B2)}`) }, delta: -35, cause: "OPEN_ARGUMENT",
      before: "professional", after: "strained", rift: "OPENED",
    } })];
    const s = stories(writeNews({ ...input(sched), staff: SEATS }, events));
    expect(s.map((x) => x.kind)).toEqual(["RIFT"]);
    expect(s[0]!.headline).toMatch(/defensive coordinator/);
    expect(s[0]!.teams.map(String)).toEqual([String(T.B2 as TeamId)]);
  });
});

describe("the GM and his head coach (ADR-094 step 5)", () => {
  const gm = (t: TeamId) => sid(`G-${String(t)}`);
  const hc = (t: TeamId) => sid(`H-${String(t)}`);
  const WITH_GMS: StaffSeat[] = [...SEATS, ...Object.values(T).map((team) => ({ id: gm(team), team, role: "GM" as const }))];
  const argued = (when: CalendarStamp, team: TeamId, coachStance: "BUY" | "HOLD" | "SELL", outcome: "BUY" | "HOLD" | "SELL", heat: "POLITE" | "OPEN_ARGUMENT" | "RIFT") =>
    at(when, { type: "COURSE_ARGUED", payload: {
      team, season: when.season, week: when.week, gm: gm(team), coach: hc(team), gmStance: outcome, coachStance, heat, outcome,
    } });

  it("seats the GM on the beat: his sour views leak, by job, and his moves stay out of the coordinator roundup", () => {
    const views: StaffView[] = Object.values(T).map((team) => ({ from: gm(team), of: { staff: hc(team) }, word: "broken" }));
    const events: FranchiseEventEnvelope[] = [];
    for (let w = 1; w <= 52 * 3; w++) {
      events.push(at({ season: 2027 + Math.floor((w - 1) / 52), phase: "OFF_SUMMER", week: ((w - 1) % 52) + 1, day: 1 },
        { type: "CALENDAR_DEADLINE_REACHED", payload: { deadline: "x" } } as unknown as FranchiseEvent));
    }
    const leaks = stories(writeNews({ ...input(sched, "gm-leaks"), staff: WITH_GMS, views }, events)).filter((s) => s.kind === "LEAK");
    expect(leaks.length).toBeGreaterThan(10); // 8 men, 3 years, about once a year each
    for (const s of leaks) {
      expect(s.headline).toMatch(/general manager|front office/i);
      expect(s.headline).not.toMatch(/G-|H-/);
    }
    const w = offDay(1);
    const moves = [
      at(w, { type: "STAFF_DEPARTED", payload: { staff: gm(T.A1!), team: T.A1!, reason: "FIRED" } }),
      at(w, { type: "STAFF_HIRED", payload: { staff: sid("NEW-GM"), team: T.A1!, role: "GM" } }),
    ];
    expect(stories(writeNews({ ...input(sched), staff: WITH_GMS }, moves)).some((s) => s.kind === "COORDINATOR_ROUNDUP")).toBe(false);
  });

  it("leaks an open argument over the course now and then, the week the split starts, and never a polite one", () => {
    const count = (heat: "POLITE" | "OPEN_ARGUMENT" | "RIFT") => {
      let leaks = 0;
      for (let i = 0; i < 400; i++) {
        const when: CalendarStamp = { season: 2027 + i, phase: "OFF_SUMMER", week: 1, day: 1 };
        const s = stories(writeNews({ ...input(sched, `course-${i}`), staff: WITH_GMS }, [argued(when, T.B3!, "BUY", "HOLD", heat)]));
        leaks += s.filter((x) => x.kind === "COURSE_LEAK").length;
        for (const x of s) expect(x.headline).not.toMatch(/G-|H-/);
      }
      return leaks;
    };
    expect(count("POLITE")).toBe(0);
    const open = count("OPEN_ARGUMENT"), rift = count("RIFT");
    expect(open).toBeGreaterThan(60); // 400 x 0.25
    expect(open).toBeLessThan(140);
    expect(rift).toBeGreaterThan(200); // 400 x 0.6
    expect(rift).toBeLessThan(280);
  });

  it("does not leak the same split again the next week, but does when it widens", () => {
    let again = 0, wider = 0;
    for (let i = 0; i < 300; i++) {
      const w1: CalendarStamp = { season: 2027, phase: "OFF_SUMMER", week: 1, day: 1 };
      const w2: CalendarStamp = { ...w1, week: 2 };
      const same = stories(writeNews({ ...input(sched, `again-${i}`), staff: WITH_GMS }, [
        argued(w1, T.A2!, "BUY", "HOLD", "RIFT"), argued(w2, T.A2!, "BUY", "HOLD", "RIFT"),
      ]));
      again += same.filter((x) => x.kind === "COURSE_LEAK").length > 1 ? 1 : 0;
      const grew = stories(writeNews({ ...input(sched, `again-${i}`), staff: WITH_GMS }, [
        argued(w1, T.A2!, "BUY", "HOLD", "RIFT"), argued(w2, T.A2!, "BUY", "SELL", "RIFT"),
      ]));
      // ADR-100: two rifts in two weeks open the GM and coach's storyline, whose headline then
      // carries the widened split in the leak's place (a team is in one story a week).
      wider += grew.filter((x) => x.kind === "COURSE_LEAK" || x.kind === "FRONT_OFFICE_SPLIT").length > 1 ? 1 : 0;
    }
    expect(again).toBe(0);
    expect(wider).toBeGreaterThan(60); // both weeks leak about 0.6 x 0.6 of the time
  });

  it("runs a deadline-week headline for each team still split after the last games before the deadline", () => {
    const events = [...seasonEvents(sched, "deadline")];
    const ins = (e: FranchiseEventEnvelope) => {
      const i = events.findIndex((x) => compareAt(x.at, e.at) > 0);
      events.splice(i < 0 ? events.length : i, 0, e);
    };
    const compareAt = (a: CalendarStamp, b: CalendarStamp) => a.week - b.week || a.day - b.day;
    ins(argued(day(8, 7), T.A3!, "BUY", "SELL", "POLITE")); // split in week 8, made up by week 9
    ins(argued(day(9, 7), T.A1!, "BUY", "HOLD", "POLITE"));
    ins(argued(day(9, 7), T.B2!, "HOLD", "SELL", "OPEN_ARGUMENT"));
    ins(argued(day(9, 7), T.B4!, "BUY", "BUY", "POLITE")); // the GM met him all the way: no split
    ins(at(day(10, 2), { type: "DEADLINE_REACHED", payload: { deadlineId: "TRADE_DEADLINE", autoResolved: true } }));
    const s = stories(writeNews({ ...input(sched), staff: WITH_GMS }, events)).filter((x) => x.kind === "DEADLINE_SPLIT");
    expect(s.map((x) => x.label)).toEqual(["Week 10", "Week 10"]);
    expect(s.map((x) => String(x.teams[0])).sort()).toEqual([String(T.A1), String(T.B2)]);
    expect(s.find((x) => String(x.teams[0]) === String(T.A1))!.headline).toMatch(/Ashford|Anchors/);
    for (const x of s) expect(x.headline).not.toMatch(/G-|H-/);
  });
});

/**
 * ADR-081 meeting news: a team's turn of course is a headline (a first course only when it is a
 * rebuild); a heated meeting argument leaks at the in-season course rates; the GM's sour views of
 * his coordinators, and theirs of him, leak with their own words (F3 a).
 */
describe("the end-of-season meeting in the news (ADR-081)", () => {
  const gm = (t: TeamId) => sid(`G-${String(t)}`);
  const WITH_GMS: StaffSeat[] = [...SEATS, ...Object.values(T).map((team) => ({ id: gm(team), team, role: "GM" as const }))];
  const course = (when: CalendarStamp, team: TeamId, direction: "CONTEND" | "RETOOL" | "REBUILD") =>
    at(when, { type: "TEAM_DIRECTION_SET", payload: { team, season: when.season, direction, authority: "GM" } });
  const meeting = (when: CalendarStamp, team: TeamId, point: "WINDOW" | "HOLES", between: [StaffId, StaffId], heat: "POLITE" | "OPEN_ARGUMENT" | "RIFT") =>
    at(when, { type: "STAFF_MEETING_HELD", payload: { meeting: { team, season: when.season, at: when, takes: [], clashes: [{ point, between, heat }] } } });

  it("runs a turn to a rebuild or to contending, never a quiet turn to a retool, and a first course only when it is a rebuild", () => {
    const y1 = offDay(1), y2: CalendarStamp = { ...offDay(1), season: y1.season + 1 };
    const s = stories(writeNews({ ...input(sched), staff: WITH_GMS }, [
      course(y1, T.A1!, "REBUILD"), course(y1, T.A2!, "CONTEND"), course(y1, T.B1!, "RETOOL"),
      course(y2, T.A1!, "REBUILD"), course(y2, T.A2!, "RETOOL"), course(y2, T.B1!, "CONTEND"),
    ])).filter((x) => x.kind === "COURSE_SET");
    // A1: a first rebuild. A2: contend to retool, quiet. B1: retool to contend.
    expect(s.map((x) => String(x.teams[0])).sort()).toEqual([String(T.A1), String(T.B1)].sort());
    expect(s.find((x) => String(x.teams[0]) === String(T.A1))!.headline).toMatch(/rebuild/i);
    for (const x of s) expect(x.headline).not.toMatch(/G-|H-/);
  });

  it("leaks a heated meeting argument at the course rates, one a team, and never a polite one", () => {
    const count = (heat: "POLITE" | "OPEN_ARGUMENT" | "RIFT") => {
      let leaks = 0;
      for (let i = 0; i < 400; i++) {
        const when: CalendarStamp = { season: 2027 + i, phase: "OFF_EVAL", week: 1, day: 1 };
        const s = stories(writeNews({ ...input(sched, `meet-${i}`), staff: WITH_GMS }, [
          meeting(when, T.B3!, "WINDOW", [gm(T.B3!), sid(`O-${String(T.B3)}`)], heat),
        ]));
        leaks += s.filter((x) => x.kind === "MEETING_LEAK").length;
        for (const x of s) expect(x.headline).not.toMatch(/G-|O-/);
      }
      return leaks;
    };
    expect(count("POLITE")).toBe(0);
    const open = count("OPEN_ARGUMENT"), rift = count("RIFT");
    expect(open).toBeGreaterThan(60);
    expect(open).toBeLessThan(140);
    expect(rift).toBeGreaterThan(200);
    expect(rift).toBeLessThan(280);
    // Two heated arguments on one staff still make one story.
    let most = 0;
    for (let i = 0; i < 100; i++) {
      const when: CalendarStamp = { season: 2027 + i, phase: "OFF_EVAL", week: 1, day: 1 };
      const s = stories(writeNews({ ...input(sched, `two-${i}`), staff: WITH_GMS }, [
        meeting(when, T.A1!, "WINDOW", [gm(T.A1!), sid(`O-${String(T.A1)}`)], "RIFT"),
        meeting(when, T.A1!, "HOLES", [sid(`D-${String(T.A1)}`), sid(`O-${String(T.A1)}`)], "RIFT"),
      ]));
      most = Math.max(most, s.filter((x) => x.kind === "MEETING_LEAK").length);
    }
    expect(most).toBe(1);
  });

  it("words a leak between the GM and a coordinator as theirs, not the head coach's", () => {
    const views: StaffView[] = Object.values(T).flatMap((team) => [
      { from: gm(team), of: { staff: sid(`O-${String(team)}`) }, word: "broken" as RelationshipWord },
      { from: sid(`D-${String(team)}`), of: { staff: gm(team) }, word: "broken" as RelationshipWord },
    ]);
    // Four seasons of games, so enough leaks get into papers that ADR-100's storyline headlines now share.
    const events = ["gm-coord", "gm-coord-2", "gm-coord-3", "gm-coord-4"].flatMap((s) => seasonEvents(sched, s));
    const leaks = stories(writeNews({ ...input(sched, "gm-coord"), staff: WITH_GMS, views }, events)).filter((s) => s.kind === "LEAK");
    expect(leaks.length).toBeGreaterThan(5);
    for (const s of leaks) {
      expect(s.headline).not.toMatch(/head coach/i);
      expect(s.headline).toMatch(/general manager|front office/i);
      expect(s.headline).toMatch(/offensive coordinator|defensive coordinator/i);
    }
  });
});
