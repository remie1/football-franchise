/**
 * ADR-102 §11 (step 6), the personality check's pieces: the parts of the players' personality a walk
 * plays (`personalityPartsOf`), what a personality arm adds to an arm's input (`withPersonality`), the
 * seed runner's refusal of rows and checkpoints played with another personality, the line reader on a
 * made-up season, and the grade's marks on made-up lines.
 */
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { CalendarStamp } from "@ff/contracts";
import { PERSONALITY_PARTS, personalityPartsOf, runCapCheck, type CapCheckRun } from "../src/season/capCheck.js";
import { CAREER_ROWS_VERSION } from "../src/season/careerCheck.js";
import { armInput, CAREER_CHECK_VERSION, careerCachePaths, runCareerSeed, withPersonality } from "../src/season/careerCheckRun.js";
import { MOOD_BINS, personalityReader, type PersonalitySeasonLine, type RoomRow } from "../src/season/personalityLines.js";
import { GM_WARMUP, gradePersonalityCheck, MARKS, renderPersonalityCheck, summarizeArm, type ArmInput } from "../src/season/personalityGrade.js";
import type { SeasonPeople } from "../src/season/realSeason.js";

describe("the parts a walk plays", () => {
  it("every part with the switch, one part alone, or none; never both, and no unknown part", () => {
    expect([...personalityPartsOf({})]).toEqual([]);
    expect([...personalityPartsOf({ players: { development: true, personality: true } })]).toEqual([...PERSONALITY_PARTS]);
    for (const part of PERSONALITY_PARTS) expect([...personalityPartsOf({ personalityPart: part })]).toEqual([part]);
    expect(() => personalityPartsOf({ players: { personality: true }, personalityPart: "mood" })).toThrow(/give one of them/);
    expect(() => personalityPartsOf({ personalityPart: "temper" as never })).toThrow(/no personality part "temper"/);
  });

  it("refuses a part without the players' switches, as the switch is refused", () => {
    expect(() => runCapCheck({ seed: "parts", file: {} as never, seasons: 1, personalityPart: "president" })).toThrow(/needs the players' switches/);
    expect(() => runCapCheck({ seed: "parts", file: {} as never, seasons: 1, players: { personality: true } })).toThrow(/needs the players' switches/);
  });

  it("refuses camp stances (ADR-105 step 2) without the mood part, which keeps the moods they read", () => {
    expect(() => runCapCheck({ seed: "parts", file: {} as never, seasons: 1, players: { development: true, holdouts: true } })).toThrow(/camp stances need the players' personality/);
    expect(() => runCapCheck({ seed: "parts", file: {} as never, seasons: 1, players: { development: true, holdouts: true }, personalityPart: "draft" }))
      .toThrow(/camp stances need the players' personality/);
  });

  it("refuses trade requests (ADR-105 step 3) without the mood part, and without the trade market that shops a man", () => {
    expect(() => runCapCheck({ seed: "parts", file: {} as never, seasons: 1, players: { development: true, tradeRequests: true }, trades: true }))
      .toThrow(/trade requests need the players' personality/);
    expect(() => runCapCheck({ seed: "parts", file: {} as never, seasons: 1, players: { development: true, personality: true, tradeRequests: true } }))
      .toThrow(/trade requests need the trade market/);
  });

  it("refuses rehab plans (ADR-105 step 4) without the mood part, and without the injuries they are for", () => {
    expect(() => runCapCheck({ seed: "parts", file: {} as never, seasons: 1, players: { injuries: true, rehabPlans: true } })).toThrow(/rehab plans need the players' personality/);
    expect(() => runCapCheck({ seed: "parts", file: {} as never, seasons: 1, players: { injuries: true, rehabPlans: true }, personalityPart: "president" }))
      .toThrow(/rehab plans need the players' personality/);
    expect(() => runCapCheck({ seed: "parts", file: {} as never, seasons: 1, players: { development: true, personality: true, rehabPlans: true } }))
      .toThrow(/rehab plans need the players' injuries/);
  });

  it("refuses the retirement watch (ADR-105 step 5) without the mood part, and without players who retire by their own choice", () => {
    const players = { development: true, injuries: true, retirement: "choice" as const, retirementWatch: true };
    expect(() => runCapCheck({ seed: "parts", file: {} as never, seasons: 1, players })).toThrow(/the retirement watch needs the players' personality/);
    expect(() => runCapCheck({ seed: "parts", file: {} as never, seasons: 1, players, personalityPart: "draft" })).toThrow(/the retirement watch needs the players' personality/);
    expect(() => runCapCheck({ seed: "parts", file: {} as never, seasons: 1, players: { development: true, injuries: true, personality: true, retirementWatch: true } }))
      .toThrow(/the retirement watch needs players who retire by their own choice/);
  });

  it("refuses signings by the whole sheet and the GMs' tolerances (ADR-105 step 6) without the mood part", () => {
    const run = (players: object, personalityPart?: "draft") => () => runCapCheck({
      seed: "parts", file: {} as never, seasons: 1, players: { development: true, ...players }, ...(personalityPart ? { personalityPart } : {}),
    });
    expect(run({ wholeSheet: true })).toThrow(/signings by the whole sheet need the players' personality/);
    expect(run({ wholeSheet: true }, "draft")).toThrow(/signings by the whole sheet need the players' personality/);
    expect(run({ gmTolerances: true })).toThrow(/the GMs' tolerances outside the draft need the players' personality/);
    expect(run({ gmTolerances: true }, "draft")).toThrow(/the GMs' tolerances outside the draft need the players' personality/);
  });

  it("refuses units' complaints (ADR-105 step 7) without the mood part", () => {
    const players = { development: true, unitComplaints: true };
    expect(() => runCapCheck({ seed: "parts", file: {} as never, seasons: 1, players })).toThrow(/units' complaints about their coordinators need the players' personality/);
    expect(() => runCapCheck({ seed: "parts", file: {} as never, seasons: 1, players, personalityPart: "draft" })).toThrow(/units' complaints about their coordinators need the players' personality/);
  });

  it("refuses the president's hand (ADR-105 step 8) without the mood part", () => {
    const players = { development: true, presidentsHand: true };
    expect(() => runCapCheck({ seed: "parts", file: {} as never, seasons: 1, players })).toThrow(/the president's hand needs the players' personality/);
    expect(() => runCapCheck({ seed: "parts", file: {} as never, seasons: 1, players, personalityPart: "draft" })).toThrow(/the president's hand needs the players' personality/);
  });

  it("refuses off-field marks (ADR-105 step 10) without the mood part", () => {
    const players = { development: true, offField: true };
    expect(() => runCapCheck({ seed: "parts", file: {} as never, seasons: 1, players })).toThrow(/off-field marks need the players' personality/);
    expect(() => runCapCheck({ seed: "parts", file: {} as never, seasons: 1, players, personalityPart: "draft" })).toThrow(/off-field marks need the players' personality/);
  });

  it("an arm's input: the switch on the players for all, the part named for one alone, nothing for none", () => {
    const both = armInput("both");
    expect(withPersonality(both, undefined)).toBe(both);
    expect(withPersonality(both, "all")).toEqual({ ...both, players: { ...both.players, personality: true } });
    expect(withPersonality(both, "president")).toEqual({ ...both, personalityPart: "president" });
    expect(() => withPersonality(both, "loud" as never)).toThrow(/no personality arm "loud"/);
  });
});

describe("the seed runner keeps each personality apart", () => {
  const options = (dir: string) => ({ file: {} as never, league: { path: "x", sha256: "y" }, seed: "p-seed", arm: "both" as const, seasons: 2, cacheDir: dir, fingerprint: "f" });

  it("refuses finished rows played with another personality, and reads its own", () => {
    const dir = mkdtempSync(join(tmpdir(), "personality-check-"));
    try {
      const { rows } = careerCachePaths(dir, "both", "p-seed", 2);
      writeFileSync(rows, JSON.stringify({ version: CAREER_CHECK_VERSION, seed: "p-seed", arm: "both", seasons: 2, personality: "mood", rows: { version: CAREER_ROWS_VERSION } }));
      expect(() => runCareerSeed(options(dir))).toThrow(/another personality \(mood, not none\)/);
      expect(() => runCareerSeed({ ...options(dir), personality: "all" })).toThrow(/another personality \(mood, not all\)/);
      expect(runCareerSeed({ ...options(dir), personality: "mood" }).from).toBe("cache");
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("refuses to carry on from a checkpoint played with another personality, before its people are read", () => {
    const dir = mkdtempSync(join(tmpdir(), "personality-check-"));
    try {
      const { checkpoint } = careerCachePaths(dir, "both", "p-seed", 2);
      writeFileSync(checkpoint, JSON.stringify({ version: CAREER_CHECK_VERSION, seed: "p-seed", arm: "both", seasons: 2, fingerprint: "f", personality: "draft", people: "not read" }));
      expect(() => runCareerSeed(options(dir))).toThrow(/is for another personality/);
      expect(() => runCareerSeed({ ...options(dir), personality: "president" })).toThrow(/is for another personality/);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

// A made-up season for the reader: two teams, three men, two regular-season weeks and a playoff day.
const stamp = (phase: CalendarStamp["phase"], week: number, day: number): CalendarStamp => ({ season: 2030, phase, week, day });
const people = (rooms: Record<string, { room: number; leaders: number; soured: number }> | undefined, morale: Record<string, number> = {}) => ({
  teams: [{ id: "T1", roster: ["p1", "p2"] }, { id: "T2", roster: ["p3"] }],
  players: Object.entries(morale).map(([id, m]) => ({ bio: { id }, condition: { morale: m } })),
  ...(rooms === undefined ? {} : { playerMemory: { personality: { rooms: Object.fromEntries(Object.entries(rooms).map(([t, r]) => [t, { ...r, groups: {} }])) } } }),
  staff: [
    { id: "hc1", role: "HEAD_COACH", career: [{ role: "HEAD_COACH", team: "T1" }] },
    { id: "gm2", role: "GM", career: [{ role: "SCOUTING_DIRECTOR", team: "T1" }, { role: "GM", team: "T2" }] },
  ],
}) as unknown as SeasonPeople;
const envelope = (at: CalendarStamp, event: unknown) => ({ at, event });
const run = (): CapCheckRun => ({
  before: people(undefined),
  run: {
    state: {
      schedule: { games: [
        { gameId: "g1", kind: "REGULAR", at: stamp("REGULAR_SEASON", 1, 7) },
        { gameId: "g2", kind: "REGULAR", at: stamp("REGULAR_SEASON", 2, 7) },
        { gameId: "p1", kind: "PLAYOFF", at: stamp("PLAYOFFS", 1, 7) },
      ] },
      results: [
        { gameId: "g1", home: "T1", away: "T2", homeScore: 10, awayScore: 17 },
        { gameId: "g2", home: "T2", away: "T1", homeScore: 20, awayScore: 3 },
        { gameId: "p1", home: "T2", away: "T1", homeScore: 30, awayScore: 0 },
      ],
    },
    events: [
      envelope(stamp("REGULAR_SEASON", 2, 2), { type: "STAFF_DEPARTED", payload: { staff: "hc1", team: "T1", reason: "FIRED" } }),
      envelope(stamp("REGULAR_SEASON", 2, 2), { type: "STAFF_HIRED", payload: { staff: "int1", team: "T1", role: "HEAD_COACH" } }),
      envelope(stamp("OFF_EVAL", 1, 1), { type: "STAFF_DEPARTED", payload: { staff: "gm2", team: "T2", reason: "FIRED" } }),
      envelope(stamp("OFF_EVAL", 1, 1), { type: "STAFF_DEPARTED", payload: { staff: "hc9", team: "T2", reason: "RETIRED" } }),
      envelope(stamp("OFF_EVAL", 1, 2), { type: "STAFF_HIRED", payload: { staff: "hc3", team: "T1", role: "HEAD_COACH" } }),
      envelope(stamp("OFF_EVAL", 1, 2), { type: "STAFF_HIRED", payload: { staff: "gm3", team: "T2", role: "GM" } }),
      envelope(stamp("OFF_DRAFT", 1, 1), { type: "DRAFT_BUZZ", payload: { draft: 2031, prospects: [{ player: "x1", position: "QB", from: 3, to: 3 }], needs: [] } }),
      envelope(stamp("OFF_DRAFT", 3, 3), { type: "DRAFT_BUZZ", payload: { draft: 2031, prospects: [
        { player: "x1", position: "QB", from: 3, to: 9, reason: "CHARACTER" }, { player: "x2", position: "WR", from: 20, to: 30, reason: "CHARACTER" },
      ], needs: [] } }),
      envelope(stamp("OFF_DRAFT", 3, 4), { type: "DRAFT_BUZZ", payload: { draft: 2031, prospects: [{ player: "x2", position: "WR", from: 30, to: 31, reason: "CHARACTER" }], needs: [] } }),
    ],
  },
} as unknown as CapCheckRun);

describe("the line reader on a made-up season", () => {
  it("keeps each week's rooms from the next week's first day, the last at the season's end with every 53's mood, and counts the staff and the leaks", () => {
    const r = personalityReader();
    const morale = { p1: -80, p2: 100, p3: 10 };
    r.onDay(2030, stamp("REGULAR_SEASON", 1, 1), people({ T1: { room: 0, leaders: 0, soured: 0 }, T2: { room: 0, leaders: 0, soured: 0 } }));
    r.onDay(2030, stamp("REGULAR_SEASON", 2, 1), people({ T1: { room: -55, leaders: 2, soured: 1 }, T2: { room: 20, leaders: 1, soured: 0 } }));
    r.onDay(2030, stamp("REGULAR_SEASON", 2, 4), people({ T1: { room: -99, leaders: 9, soured: 9 }, T2: { room: 99, leaders: 9, soured: 9 } }));
    r.onDay(2030, stamp("PLAYOFFS", 1, 1), people({ T1: { room: -40, leaders: 2, soured: 2 }, T2: { room: 30, leaders: 1, soured: 0 } }, morale));
    // Days after the first past the regular season add nothing.
    r.onDay(2030, stamp("PLAYOFFS", 1, 2), people({ T1: { room: -99, leaders: 0, soured: 0 }, T2: { room: 99, leaders: 0, soured: 0 } }, { p1: 0, p2: 0, p3: 0 }));
    const line = r.onRun(2030, people(undefined, morale), run());
    expect(line.season).toBe(2030);
    expect(line.records).toEqual({ T1: [0, 2, 0], T2: [2, 0, 0] });
    expect(line.byWeek).toEqual({ T1: { 1: [0, 1], 2: [0, 2] }, T2: { 1: [1, 0], 2: [2, 0] } });
    expect(line.rooms).toEqual({ T1: [[1, -55, 2, 1], [2, -40, 2, 2]], T2: [[1, 20, 1, 0], [2, 30, 1, 0]] } satisfies Record<string, RoomRow[]>);
    expect(line.moodEnd).toEqual({ losing: [2, 1], winning: [1, 0], even: [0, 0] });
    expect(line.moodBins).toHaveLength(MOOD_BINS);
    expect(line.moodBins![2]).toBe(1);
    expect(line.moodBins![11]).toBe(1);
    expect(line.moodBins![MOOD_BINS - 1]).toBe(1);
    expect(line.pinned).toBe(1);
    // The head coach fired in the season (his interim not counted as a hire), the GM after it (placed by his
    // role at the team he left, not his first), a retirement not a firing; the leaked men once each.
    expect(line.staff).toEqual({ hcHired: 1, gmHired: 1, hcFiredInSeason: 1, gmFiredInSeason: 0, hcFiredAfter: 0, gmFiredAfter: 1 });
    expect(line.draft).toBe(2031);
    expect(line.leaks).toBe(2);
  });

  it("has no moods or rooms with the weekly step off, and reads each season afresh", () => {
    const r = personalityReader();
    r.onDay(2030, stamp("REGULAR_SEASON", 2, 1), people(undefined));
    r.onDay(2030, stamp("PLAYOFFS", 1, 1), people(undefined, { p1: -80 }));
    const off = r.onRun(2030, people(undefined), run());
    expect(off.rooms).toBeUndefined();
    expect(off.moodEnd).toBeUndefined();
    expect(off.staff.hcFiredInSeason).toBe(1);
    // A season the reader saw no days of has its records and staff, and nothing kept from the season before.
    const next = r.onRun(2031, people(undefined), run());
    expect(next.season).toBe(2031);
    expect(next.rooms).toBeUndefined();
  });
});

// Made-up lines for the grade: one seed, `n` seasons of two teams, one losing and one winning.
function lines(n: number, o: { lostRooms?: number; soured?: number; gmHired?: (i: number) => number; hcHired?: number; leaks?: number; weekly?: boolean }): PersonalitySeasonLine[] {
  return Array.from({ length: n }, (_, i) => {
    const teams = Array.from({ length: 8 }, (_, t) => `T${t}`);
    const records = Object.fromEntries(teams.map((t, k) => [t, (k % 2 === 0 ? [4, 13, 0] : [13, 4, 0]) as [number, number, number]]));
    const byWeek = Object.fromEntries(teams.map((t, k) => [t, { 9: (k % 2 === 0 ? [2, 6] : [6, 2]) as [number, number] }]));
    const rooms = Object.fromEntries(teams.map((t, k) => [t, [[9, k % 2 === 0 && k / 2 < (o.lostRooms ?? 0) ? -60 : 5, 2, k / 2 < (o.soured ?? 0) ? 1 : 0]] as RoomRow[]]));
    const line: PersonalitySeasonLine = {
      season: 2026 + i, records, byWeek,
      staff: { hcHired: o.hcHired ?? 7, gmHired: o.gmHired?.(i) ?? 4, hcFiredInSeason: 2, gmFiredInSeason: 1, hcFiredAfter: 5, gmFiredAfter: 3 },
      draft: 2027 + i, leaks: o.leaks ?? 2,
    };
    if (o.weekly === false) return line;
    const bins = new Array<number>(MOOD_BINS).fill(0);
    bins[2] = 10; bins[10] = 80; bins[17] = 10;
    return { ...line, moodEnd: { losing: [40, 8], winning: [40, 1], even: [0, 0] }, moodBins: bins, pinned: 0, rooms };
  });
}
const arm = (ls: PersonalitySeasonLine[]): ArmInput => ({ lines: new Map([["s1", ls]]), draft: new Map() });
const meta = { league: "standin", build: "b", seasonsPerSeed: 12 };

describe("the grade's marks on made-up lines", () => {
  it("reads the GMs from the warm-up's end, as the staff check does, and the head coaches from the first season", () => {
    const s = summarizeArm("president", arm(lines(GM_WARMUP + 2, { gmHired: (i) => (i < GM_WARMUP ? 0 : 4), weekly: false })));
    expect(s.staff.gmHired.mean).toBe(4);
    expect(s.staff.gmHired.n).toBe(2);
    expect(s.staff.hcHired.n).toBe(GM_WARMUP + 2);
    // A seed with fewer seasons than the warm-up keeps its last.
    expect(summarizeArm("president", arm(lines(3, { gmHired: (i) => i, weekly: false }))).staff.gmHired).toMatchObject({ mean: 2, n: 1 });
  });

  it("passes rooms lost a few a season on losing teams with a soured leader, and misses them too rare or too common", () => {
    const pass = gradePersonalityCheck(new Map([["mood", arm(lines(12, { lostRooms: 3, soured: 3 }))]]), meta);
    const mark = (r: typeof pass, start: string) => r.marks.find((m) => m.mark.startsWith(start))!;
    expect(mark(pass, "Lost rooms a few a season")).toMatchObject({ arm: "mood", pass: true, value: "3.00 (±0.00)" });
    expect(mark(pass, "Two thirds or more")).toMatchObject({ pass: true, value: "36 of 36 (100.0%)" });
    expect(mark(pass, "Never more than a quarter")).toMatchObject({ pass: false });
    expect(mark(pass, "Men below -50")).toMatchObject({ pass: true });
    expect(mark(pass, "No team's room stays")).toMatchObject({ pass: true });
    const rare = gradePersonalityCheck(new Map([["mood", arm(lines(12, { lostRooms: 1, soured: 0 }))]]), meta);
    expect(mark(rare, "Lost rooms a few a season").pass).toBe(false);
    expect(mark(rare, "Two thirds or more")).toMatchObject({ pass: false, value: "0 of 12 (0.0%)" });
    expect(mark(rare, "Never more than a quarter")).toMatchObject({ pass: true, value: "worst season 25.0%; 0 seasons past" });
    // The lost room's record is the one it had in the week it was lost.
    expect(summarizeArm("mood", arm(lines(1, { lostRooms: 1 }))).rooms!.lost[0]).toMatchObject({ week: 9, record: [2, 6], losingThen: true, losingAtEnd: true, leaders: 2 });
  });

  it("grades the firings and leaks only for the arms that play them, and holds the totals against the switch off", () => {
    const r = gradePersonalityCheck(new Map([
      ["off", arm(lines(12, { weekly: false, hcHired: 7 }))],
      ["draft", arm(lines(12, { weekly: false, leaks: 0 }))],
      ["president", arm(lines(12, { weekly: false, hcHired: 9.5 }))],
    ]), meta);
    expect(r.marks.filter((m) => m.arm === "off")).toEqual([]);
    expect(r.marks.filter((m) => m.arm === "draft").map((m) => [m.mark.slice(0, 18), m.pass])).toEqual([["Flags leak a few t", false]]);
    const president = r.marks.filter((m) => m.arm === "president");
    expect(president.find((m) => m.mark.startsWith("Head coaches hired after the season a season"))!.pass).toBe(false);
    expect(president.find((m) => m.mark.startsWith("Head coaches hired after the season held"))).toMatchObject({ pass: false, value: "+2.50 (±0.00)" });
    expect(president.find((m) => m.mark.startsWith("GMs hired after the season held"))!.pass).toBe(true);
    expect(MARKS.totalsHeld).toBe(1);
  });

  it("names the seasons each arm read, and says why the draft's rows are missing while no seed has finished", () => {
    const r = gradePersonalityCheck(new Map([["off", arm(lines(12, { weekly: false }))], ["draft", arm(lines(10, { weekly: false }))]]), meta);
    const md = renderPersonalityCheck(r);
    expect(md).toContain("12 seasons a seed asked; seeds and seasons read: switch off s1 (12); draft alone s1 (10).");
    expect(md).toContain("No seed finished its seasons, so the walk's draft rows are not here");
    // An arm that plays no draft part needs no such note.
    expect(renderPersonalityCheck(gradePersonalityCheck(new Map([["mood", arm(lines(2, {}))]]), meta))).not.toContain("## The draft");
  });
});
