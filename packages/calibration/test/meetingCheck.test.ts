import { describe, expect, it } from "vitest";
import type { AccuracyGrade, MeetingPoint, StaffMeeting, TeamDirection } from "@ff/contracts";
import {
  courseOf, gradeMeetingCheck, meetingSeasonLine, mixedSkill, renderMeetingCheck, targetRates, type MeetingSeasonLine,
} from "../src/meeting/meetingCheck.js";

// ADR-081 M5: the meeting check's targets, its line and its grade, on made-up seasons.
describe("meeting check (ADR-081 M5)", () => {
  it("gives the ADR's target rates at its own rows", () => {
    const pct = (xs: number[]) => xs.map((x) => Math.round(x * 100));
    expect(pct(targetRates(85, 0))).toEqual([80, 15, 4, 1]);
    expect(pct(targetRates(50, 1))).toEqual([25, 30, 28, 17]);
    expect(pct(targetRates(25, 0))).toEqual([35, 30, 22, 13]);
    for (const s of [10, 40, 70, 99]) for (const d of [0, 0.5, 1, 1.25]) {
      const r = targetRates(s, d);
      expect(r.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 9);
      expect(Math.min(...r)).toBeGreaterThan(0);
    }
    // Better skill, more sharp reads.
    expect(targetRates(70, 1)[0]!).toBeGreaterThan(targetRates(40, 1)[0]!);
  });

  it("mixes a man's skills by the ADR's table, an unrated skill at 50", () => {
    expect(mixedSkill({ performanceAnalysis: 90, forecasting: 40 }, "LUCK")).toBeCloseTo(80);
    expect(mixedSkill({}, "WINDOW")).toBe(50);
  });

  it("reads the course the next two seasons say", () => {
    expect(courseOf(0.65, 0.3)).toBe("CONTEND");
    expect(courseOf(0.4, 0.4)).toBe("REBUILD");
    expect(courseOf(0.4, 0.5)).toBe("RETOOL");
    expect(courseOf(0.55, 0.2)).toBe("RETOOL");
  });

  it("reads a season's line off the walk's events and people", () => {
    const meeting: StaffMeeting = {
      team: "T1" as never, season: 2026, at: { season: 2026, phase: "OFFSEASON", day: 1 } as never,
      takes: [{ speaker: "GM-T1" as never, claim: { point: "WINDOW", direction: "REBUILD" }, grade: "SHARP", certainty: 80, volunteered: true }],
      clashes: [],
    };
    const gm = { id: "GM-T1", role: "GM", personalityType: "quiet", attributes: { forecasting: 70, coaching: 99 } };
    const people = { staff: [gm] } as never;
    const line = meetingSeasonLine(2026, [
      { type: "STAFF_MEETING_HELD", payload: { meeting } },
      { type: "TEAM_DIRECTION_SET", payload: { team: "T1", season: 2026, direction: "REBUILD", authority: "GM" } },
    ] as never, people, {
      before: people,
      run: { state: { standings: [{ team: "T1", overall: { wins: 5, losses: 11, ties: 1 } }] } } as never,
    });
    expect(line.wins).toEqual({ T1: 5.5 });
    expect(line.games).toEqual({ T1: 17 });
    expect(line.gm).toEqual({ T1: "GM-T1" });
    expect(line.speakers["GM-T1"]).toEqual({ role: "GM", personalityType: "quiet", skills: { forecasting: 70 } });
    expect(line.directions).toEqual([{ team: "T1", direction: "REBUILD", authority: "GM" }]);
  });

  // Made-up seasons: a sharp GM (window skill 80) calls the course the next two seasons bear out; a
  // poor one (20) calls the opposite. Team A wins big in even seasons; team B loses in every one.
  function season(s: number): MeetingSeasonLine {
    const take = (speaker: string, point: MeetingPoint, grade: AccuracyGrade, direction?: TeamDirection) =>
      ({ speaker: speaker as never, claim: { point, ...(direction ? { direction } : {}) }, grade, certainty: grade === "SHARP" ? 90 : 50, volunteered: false });
    const meet = (team: string, takes: StaffMeeting["takes"]): StaffMeeting => ({ team: team as never, season: s, at: {} as never, takes, clashes: [] });
    const skills = (x: number) => ({ performanceAnalysis: x, forecasting: x, capManagement: x, marketSense: x, talentEvaluation: x });
    // The next two seasons after s: A's next season is s+1 (odd = poor, even = strong); B is always poor.
    const aNext: TeamDirection = (s + 1) % 2 === 0 ? "CONTEND" : "RETOOL";
    return {
      version: 1, season: s,
      wins: { A: s % 2 === 0 ? 13 : 8, B: 4 }, games: { A: 17, B: 17 },
      gm: { A: "GA", B: "GB" },
      meetings: [
        meet("A", [take("GA", "WINDOW", "SHARP", aNext), take("GA", "LUCK", "SHARP")]),
        meet("B", [take("GB", "WINDOW", "MISS", "CONTEND"), take("GB", "LUCK", "MISS")]),
      ],
      directions: [{ team: "A", direction: aNext, authority: "GM" }, { team: "B", direction: "CONTEND", authority: "GM" }],
      speakers: { GA: { role: "GM", personalityType: "quiet", skills: skills(80) }, GB: { role: "GM", personalityType: "fiery", skills: skills(20) } },
    };
  }

  it("grades the timing by window skill and counts the grades", () => {
    const lines = Array.from({ length: 12 }, (_, i) => season(2026 + i));
    const r = gradeMeetingCheck(new Map([["s", lines]]));
    expect(r.meetings).toBe(24);
    expect(r.takes).toBe(48);
    expect(r.overall.observed).toEqual([0.5, 0, 0, 0.5]);
    // Ten seasons each have two more after them; two teams each.
    expect(r.timingAll.n).toBe(20);
    const high = r.timing[2]!, low = r.timing[0]!;
    expect(high.meanSkill).toBe(80);
    expect(high.gmRight).toBe(1);
    expect(high.courseRight).toBe(1);
    expect(low.meanSkill).toBe(20);
    expect(low.courseRight).toBe(0);
    expect(low.rebuildN).toBe(7); // the lowest third of 20 judged team-seasons, all the poor GM's
    expect(low.rebuildsMissedAsContend).toBe(1);
    expect(r.decades.map((d) => d.seasons)).toEqual(["1-10", "11-20"]);
    expect(r.decades[0]!.courses).toEqual({ CONTEND: 15, RETOOL: 5, REBUILD: 0 });
    // Team A turns every season (contend, retool, ...): nine turns in the first ten, none a jump.
    expect(r.decades[0]!.courseTurns).toBe(9);
    expect(r.decades[0]!.courseJumps).toBe(0);
    expect(renderMeetingCheck(r)).toMatch(/Do sharp GMs time their rebuilds better/);
  });

  it("is the same graded twice", () => {
    const lines = Array.from({ length: 5 }, (_, i) => season(2026 + i));
    expect(gradeMeetingCheck(new Map([["s", lines]]))).toEqual(gradeMeetingCheck(new Map([["s", lines]])));
  });
});
