/**
 * ADR-097 step 0: the playing-time count, on small hand-made sets (both sides share the count).
 */
import { describe, expect, it } from "vitest";
import {
  bandOf, marks, MARKS, measurePlayingTime, playerSeasons, seasonLines, splitChange,
  type GameLine, type PlayerSeason, type SeasonLine, type Seasons,
} from "../src/playingTime/measure.js";
import { parse } from "../src/playingTime/args.js";
import { buildReport, renderMarkdown } from "../src/playingTime/report.js";
import { PLAYING_TIME_RECORD_VERSION, playingTimePath, playingTimeWatcher, readPlayingTimeRecord, recordRows, seasonsOfRecord } from "../src/playingTime/sim.js";
import { addPlanBlock, emptyPlanData, lookUp, measurePlan, namedMen, planSeasons, quantile, type PlanLine, type TeamPlan } from "../src/playingTime/plan.js";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { CapCheckDayGames } from "../src/season/capCheck.js";
import type { SeasonPeople } from "../src/season/realSeason.js";

const line = (o: Partial<GameLine> & { player: string; gameId: string }): GameLine => ({ season: 2020, team: "AAA", offense: 0, defense: 0, special: 0, ...o });

describe("seasonLines", () => {
  // Two games. g1: Ann 60 offense (busiest), Bo 30. g2: Ann 50 (busiest), Bo missed; Cy 20 offense; Di 40 defense (busiest defense).
  const lines: GameLine[] = [
    line({ gameId: "g1", player: "ann", offense: 60 }),
    line({ gameId: "g1", player: "bo", offense: 30, special: 5 }),
    line({ gameId: "g2", player: "ann", offense: 50 }),
    line({ gameId: "g2", player: "cy", offense: 20 }),
    line({ gameId: "g1", player: "di", defense: 50 }),
    line({ gameId: "g2", player: "di", defense: 40 }),
  ];
  const out = seasonLines(lines, 2020);

  it("the busiest man has share 1, games 1 and per game 1", () => {
    expect(out.get("ann")).toEqual({ team: "AAA", side: "offense", share: 1, games: 1, perGame: 1 });
    expect(out.get("di")).toMatchObject({ side: "defense", share: 1, games: 1, perGame: 1 });
  });
  it("games he missed count zero in his share, not in his per-game share", () => {
    const bo = out.get("bo")!;
    expect(bo.share).toBeCloseTo(30 / 110);
    expect(bo.games).toBeCloseTo(0.5);
    expect(bo.perGame).toBeCloseTo(30 / 60);
    const cy = out.get("cy")!;
    expect(cy.share).toBeCloseTo(20 / 110);
    expect(cy.perGame).toBeCloseTo(20 / 50);
  });
  it("another season's lines are not read", () => {
    expect(seasonLines(lines, 2021).size).toBe(0);
  });
  it("his side is the one he played more, offense on a tie; special teams only has no line", () => {
    const two: GameLine[] = [
      line({ gameId: "g1", player: "x", offense: 10, defense: 10 }),
      line({ gameId: "g1", player: "y", offense: 20, defense: 30 }),
      line({ gameId: "g1", player: "z", special: 12 }),
    ];
    const r = seasonLines(two, 2020);
    expect(r.get("x")!.side).toBe("offense");
    expect(r.get("y")!.side).toBe("defense");
    expect(r.has("z")).toBe(false);
  });
  it("his team is the one with most snaps; a tie goes to the earlier code", () => {
    const moved: GameLine[] = [
      line({ gameId: "a1", team: "BBB", player: "m", offense: 30 }),
      line({ gameId: "a2", team: "AAA", player: "m", offense: 40 }),
      line({ gameId: "a1", team: "BBB", player: "q", offense: 50 }),
      line({ gameId: "a2", team: "AAA", player: "q", offense: 50 }),
      line({ gameId: "t1", team: "CCC", player: "t", offense: 10 }),
      line({ gameId: "t2", team: "BBB", player: "t", offense: 10 }),
      line({ gameId: "t1", team: "CCC", player: "u", offense: 10 }),
      line({ gameId: "t2", team: "BBB", player: "u", offense: 10 }),
    ];
    const r = seasonLines(moved, 2020);
    expect(r.get("m")!.team).toBe("AAA");
    expect(r.get("m")!.share).toBeCloseTo(40 / 50);
    expect(r.get("t")!.team).toBe("BBB");
  });
});

describe("splitChange", () => {
  it("the two parts add up to the change when the busiest man is constant", () => {
    // One game's busiest man plays 60 every game, so share = games x perGame exactly.
    const was: SeasonLine = { team: "A", side: "offense", share: 1 * 0.9, games: 1, perGame: 0.9 };
    const next: SeasonLine = { team: "A", side: "offense", share: 0.75 * 0.8, games: 0.75, perGame: 0.8 };
    const s = splitChange(was, next);
    expect(s.change).toBeCloseTo(0.6 - 0.9);
    expect(s.fromGames + s.fromPerGame).toBeCloseTo(s.change);
    expect(s.rest).toBeCloseTo(0);
    expect(s.fromGames).toBeLessThan(0);
    expect(s.fromPerGame).toBeLessThan(0);
  });
});

const ps = (group: PlayerSeason["group"], age: number, games: number, perGame: number): PlayerSeason => ({
  group, age, team: "A", side: "offense", share: games * perGame, games, perGame,
});
const seasons = (y1: [string, PlayerSeason][], y2: [string, PlayerSeason][]): Seasons => new Map([[2020, new Map(y1)], [2021, new Map(y2)]]);

describe("measurePlayingTime", () => {
  const set = seasons([
    ["healthy-same", ps("OL", 26, 1, 1)],
    ["healthy-benched", ps("OL", 26, 1, 1)],
    ["healthy-trimmed", ps("OL", 26, 1, 1)],
    ["hurt", ps("OL", 26, 1, 1)],
    ["old-backup", ps("WR", 31, 1, 0.3)],
    ["old-starter", ps("OL", 31, 1, 1)],
    ["unfollowed", ps("OL", 26, 1, 1)],
    ["age-28", ps("OL", 28, 1, 1)],
  ], [
    ["healthy-same", ps("OL", 27, 1, 1)],
    ["healthy-benched", ps("OL", 27, 1, 0.4)],
    ["healthy-trimmed", ps("OL", 27, 0.9, 0.85)],
    ["hurt", ps("OL", 27, 0.4, 1)],
    ["old-backup", ps("WR", 32, 1, 0.5)],
    ["old-starter", ps("OL", 32, 1, 0.7)],
    ["age-28", ps("OL", 29, 1, 1)],
  ]);
  const m = measurePlayingTime(set);
  const young = m.byBand["25-27"], old = m.byBand["30-32"];

  it("counts starters, followed men, and healthy ones by band", () => {
    expect(young.starters).toBe(7); // 2020: five, 2021: two (the others fell under half)
    expect(young.followed).toBe(4);
    expect(young.healthy).toBe(3);
    expect(old.starters).toBe(3); // old-starter twice, and the old backup, now at exactly half
    expect(old.followed).toBe(1);
  });
  it("benched and trimmed are shares of the healthy starters", () => {
    expect(young.benched).toBeCloseTo(1 / 3);
    expect(young.trimmed).toBeCloseTo(1 / 3);
    expect(old.benched).toBe(0);
    expect(old.healthy).toBe(1);
    expect(old.trimmed).toBe(0); // down 30 points is not a trim (5 to 25)
  });
  it("backups' change is their share change; men outside the two bands are left out of the bands", () => {
    expect(old.backups).toBe(1);
    expect(old.backupChange).toBeCloseTo(0.5 - 0.3);
    expect(m.byGroup["WR"]!["30-32"].backups).toBe(1);
    expect(m.byGroup["OL"]!["25-27"].followed).toBe(4);
    expect(m.allAges.followed).toBe(6);
  });
  it("a man down 20 points to under half the snaps is both benched and trimmed", () => {
    const both = measurePlayingTime(seasons([["a", ps("OL", 26, 1, 0.6)]], [["a", ps("OL", 27, 1, 0.45)]]));
    expect(both.byBand["25-27"].benched).toBe(1);
    expect(both.byBand["25-27"].trimmed).toBe(1);
  });
  it("is the same twice", () => {
    expect(JSON.stringify(measurePlayingTime(set))).toBe(JSON.stringify(m));
  });
  it("bandOf", () => {
    expect([24, 25, 27, 28, 29, 30, 32, 33].map(bandOf)).toEqual([null, "25-27", "25-27", null, null, "30-32", "30-32", null]);
    expect(bandOf(null)).toBeNull();
  });
});

describe("marks", () => {
  const real = measurePlayingTime(seasons([["a", ps("OL", 26, 1, 1)], ["b", ps("OL", 31, 1, 1)]], [["a", ps("OL", 27, 1, 0.8)], ["b", ps("OL", 32, 1, 0.8)]]));
  it("pass when within the tolerance of the real value, miss otherwise", () => {
    const same = marks(real, real);
    expect(same.filter((x) => x.pass === false)).toEqual([]);
    expect(same.find((x) => x.name.startsWith("starters' per-game share"))!.pass).toBe(true);
    const far = measurePlayingTime(seasons([["a", ps("OL", 26, 1, 1)], ["b", ps("OL", 31, 1, 1)]], [["a", ps("OL", 27, 1, 1)], ["b", ps("OL", 32, 1, 1)]]));
    const m = marks(real, far);
    expect(m.find((x) => x.name === "healthy starters trimmed 5-25 points, 25-27")!.pass).toBe(false);
    expect(m.find((x) => x.name === "starters' per-game share, every age")!.within).toBe(MARKS.perGameLeague);
  });
  it("a value not counted is not a pass or a miss", () => {
    expect(marks(real, measurePlayingTime(new Map())).every((x) => x.pass === null)).toBe(true);
  });
  it("the report renders with and without our side", () => {
    const meta = { measuredOn: "2026-12-16", realSeasons: [2020, 2021], realCounts: { rosterRows: 0, snapRows: 4 } };
    expect(renderMarkdown(buildReport(meta, real, null))).toContain("real side alone");
    expect(renderMarkdown(buildReport(meta, real, real))).toContain("OURS 30-32");
  });
});

describe("the sim watcher", () => {
  const player = (id: string, position: string, age: number) => ({ bio: { id, position, age } });
  const people = { players: [player("p1", "QB", 25), player("p2", "LT", 31), player("p3", "ILB", 28)], teams: [] } as unknown as SeasonPeople;
  const game = (gameId: string, kind: string, report: unknown[]) => ({ game: { gameId, kind, home: "H", away: "V" }, extras: { participation: report } });
  const rep = (player: string, team: string, offense: number, defense: number, special = 0) => ({ player, team, snaps: { offense, defense, special } });
  const feed = (w: ReturnType<typeof playingTimeWatcher>) => {
    const day = { season: 2026, phase: "REGULAR_SEASON", week: 1, day: 1 } as never;
    w.onDay(2026, day, people, [
      game("g1", "REGULAR", [rep("p1", "H", 60, 0), rep("p2", "H", 55, 0), rep("p3", "V", 0, 50)]),
      game("pf", "PLAYOFF", [rep("p1", "H", 99, 0)]),
    ] as unknown as CapCheckDayGames);
    const older = [player("p1", "QB", 26), player("p2", "LT", 32)];
    w.onDay(2026, { ...(day as object), week: 2 } as never, { ...people, players: older } as unknown as SeasonPeople, [
      game("g2", "REGULAR", [rep("p1", "H", 30, 0), rep("p2", "H", 60, 0)]),
    ] as unknown as CapCheckDayGames);
  };

  it("reads regular games only, with each man's group and his age at his first game", () => {
    const w = playingTimeWatcher();
    feed(w);
    expect(w.lines().length).toBe(5);
    const men = w.seasons().get(2026)!;
    expect([...men.keys()].sort()).toEqual(["p1", "p2", "p3"]);
    expect(men.get("p1")).toMatchObject({ group: "QB", age: 25, team: "H", side: "offense" });
    expect(men.get("p2")).toMatchObject({ group: "OL", age: 31 });
    expect(men.get("p3")).toMatchObject({ group: "LB", side: "defense", share: 1 });
    // p1: 90 snaps over the busiest men's 60 + 60; two of two games; per game 90 / 120.
    expect(men.get("p1")!.share).toBeCloseTo(90 / 120);
    expect(men.get("p1")!.games).toBe(1);
  });
  it("is the same twice, and a record's rows give the same men back", () => {
    const a = playingTimeWatcher(), b = playingTimeWatcher();
    feed(a); feed(b);
    expect(JSON.stringify(recordRows(a.seasons()))).toBe(JSON.stringify(recordRows(b.seasons())));
    const back = seasonsOfRecord({ rows: recordRows(a.seasons()) }, "0:");
    expect(back.get(2026)!.get("0:p2")).toEqual(a.seasons().get(2026)!.get("p2"));
  });
  it("playerSeasons orders men by id", () => {
    const lines = [line({ gameId: "g", player: "b", offense: 5 }), line({ gameId: "g", player: "a", offense: 5 })];
    expect([...playerSeasons(lines, 2020, () => ({ group: null, age: null })).keys()]).toEqual(["a", "b"]);
  });
});

describe("the command line", () => {
  it("plays one seed or reports, and refuses the rest", () => {
    expect(parse(["--league", "x.json", "--seed-set", "tune", "--index", "2"]).seed).toBe("d5b-t2");
    expect(parse(["--league", "x.json", "--report"]).seasons).toBe(6);
    expect(() => parse(["--league", "x.json"])).toThrow(/--seed/);
    expect(() => parse(["--report"])).toThrow(/--league/);
    expect(() => parse(["--league", "x.json", "--report", "--seed", "a"])).toThrow(/cached/);
  });
  it("--snap-sharing is a flag on runs and on reports, off by default", () => {
    expect(parse(["--league", "x.json", "--seed", "a"]).snapSharing).toBe(false);
    expect(parse(["--league", "x.json", "--seed", "a", "--snap-sharing"]).snapSharing).toBe(true);
    expect(parse(["--league", "x.json", "--report", "--snap-sharing", "--seeds", "a,b"])).toMatchObject({ snapSharing: true, seeds: ["a", "b"] });
  });
});

const plan = (entries: Record<string, { player: string; share: number; situations?: string[] }[]>): TeamPlan => entries as unknown as TeamPlan;

describe("the plan lookup", () => {
  const p = plan({
    WR: [{ player: "w1", share: 0.9 }, { player: "w2", share: 0.8, situations: ["PASSING_DOWN"] }],
    TE: [{ player: "t1", share: 1 }, { player: "w2", share: 0.2 }],
  });
  it("prefers the spot of his listed position, else any spot he appears in, else absent", () => {
    expect(lookUp(p, "w2", "WR")).toEqual({ share: 0.8, named: true });
    expect(lookUp(p, "w2", "TE")).toEqual({ share: 0.2, named: true });
    expect(lookUp(p, "w2", "RB")).toEqual({ share: 0.8, named: true });
    expect(lookUp(p, "t1", "TE")).toEqual({ share: 1, named: false });
    expect(lookUp(p, "zz", "QB")).toEqual({ share: null, named: false });
  });
  it("names each situational man once", () => {
    expect([...namedMen(p)]).toEqual(["w2"]);
  });
});

describe("the plan aggregates, on a tiny hand-made set", () => {
  // Season 2020, team AAA, two games. Each game: the QB (a starter) plays 60 of 60 offense snaps; the OL starter "ol" plays 60 and 40.
  // The preview is per man: his own snaps times his own planned share (1 when in no entry).
  const lines: GameLine[] = [];
  for (const g of ["g1", "g2"]) {
    lines.push(line({ gameId: g, player: "qb", offense: 60 }));
    lines.push(line({ gameId: g, player: "ol", offense: g === "g1" ? 60 : 40 }));
    for (let i = 0; i < 9; i++) lines.push(line({ gameId: g, player: `x${i}`, offense: 60 }));
  }
  const planLines: PlanLine[] = [
    { season: 2020, gameId: "g1", team: "AAA", player: "qb", share: 1, named: false },
    { season: 2020, gameId: "g2", team: "AAA", player: "qb", share: 1, named: false },
    { season: 2020, gameId: "g1", team: "AAA", player: "ol", share: 0.9, named: false },
    { season: 2020, gameId: "g2", team: "AAA", player: "ol", share: null, named: true },
  ];
  const sides = new Map([[2020, new Map([["qb", { team: "AAA", side: "offense" as const }], ["ol", { team: "AAA", side: "offense" as const }]])]]);
  const bySeason = planSeasons(lines, planLines, sides);
  it("counts games, listed games, planned sums and the follow-the-plan sums", () => {
    expect(bySeason.get(2020)!.get("qb")).toEqual({ games: 2, listed: 2, shareSum: 2, followed: 120, busiest: 120, named: 0 });
    // ol: g1 plays 60 x 0.9; g2 in no entry counts share 1 in the preview (40 snaps) and is left out of the mean.
    expect(bySeason.get(2020)!.get("ol")).toEqual({ games: 2, listed: 1, shareSum: 0.9, followed: 54 + 40, busiest: 120, named: 1 });
  });
  it("measures the cells: mean planned share, the preview beside today's, planned trims, contact", () => {
    const seasons: Seasons = new Map([[2020, new Map<string, PlayerSeason>([
      ["qb", { team: "AAA", side: "offense", share: 1, games: 1, perGame: 1, group: "QB", age: 26 }],
      ["ol", { team: "AAA", side: "offense", share: 0.8, games: 1, perGame: 0.8, group: "OL", age: 31 }],
    ])]]);
    const data = emptyPlanData();
    addPlanBlock(data, {
      columns: [], rows: [[2020, "qb", 2, 2, 2, 120, 120, 0], [2020, "ol", 2, 1, 0.9, 94, 120, 1]],
      teamWeeks: [[2020, 4]], named: [[2020, "OL", 2], [2020, "WR", 1]], contact: [[2020, "qb", 100], [2020, "ol", 300]],
    });
    const m = measurePlan(seasons, data);
    expect(m.byBand["25-27"].planned).toBeCloseTo(1);
    expect(m.byBand["30-32"].planned).toBeCloseTo(0.9);
    expect(m.byBand["30-32"].followed).toBeCloseTo(94 / 120);
    expect(m.byBand["30-32"].today).toBeCloseTo(0.8);
    expect(m.byBand["30-32"].unlisted).toBeCloseTo(0.5);
    expect(m.byBand["30-32"]).toMatchObject({ healthy: 1, trimmed: 1 });
    expect(m.byBand["25-27"]).toMatchObject({ healthy: 1, trimmed: 0 });
    expect(m.namedPerTeamWeek["OL"]).toBeCloseTo(0.5);
    expect(m.namedPerTeamWeek["All"]).toBeCloseTo(0.75);
    expect(m.contact["All"]).toMatchObject({ n: 2, median: 200 });
    expect(m.contact["OL"]).toMatchObject({ n: 1, median: 300, p90: 300 });
  });
  it("quantile interpolates", () => {
    expect(quantile([1, 2, 3, 4, 5], 0.5)).toBe(3);
    expect(quantile([0, 10], 0.9)).toBeCloseTo(9);
    expect(quantile([], 0.5)).toBeNull();
  });
});

describe("the watcher with a plan", () => {
  const player = (id: string, position: string) => ({ bio: { id, position, age: 26 } });
  const memory = (contact: number) => ({
    snapPlans: { H: { QB: [{ player: "p1", share: 0.95, situations: ["PASSING_DOWN"] }] } },
    snapPlanContact: { season: 2026, contact: { p1: contact } },
  });
  const people = (m?: unknown) => ({ players: [player("p1", "QB"), player("p2", "LT")], teams: [], ...(m === undefined ? {} : { playerMemory: m }) }) as unknown as SeasonPeople;
  const g = (gameId: string, report: unknown[]) => [{ game: { gameId, kind: "REGULAR", home: "H", away: "V" }, extras: { participation: report } }] as unknown as CapCheckDayGames;
  const rep = (p: string, offense: number) => ({ player: p, team: "H", snaps: { offense, defense: 0, special: 0 } });
  const day = { season: 2026, phase: "REGULAR_SEASON", week: 1, day: 1 } as never;
  it("keeps nothing without a plan (a run with snap sharing off)", () => {
    const w = playingTimeWatcher();
    w.onDay(2026, day, people(), g("g1", [rep("p1", 60)]));
    expect(w.plan()).toBeUndefined();
  });
  it("keeps planned shares, named men per team-week and the last contact tally", () => {
    const w = playingTimeWatcher();
    w.onDay(2026, day, people(memory(10)), g("g1", [rep("p1", 66), rep("p2", 66)]));
    w.onDay(2026, day, people(memory(25)), []);
    const b = w.plan()!;
    expect(b.rows).toEqual([[2026, "p1", 1, 1, 0.95, 66 * 0.95, 66, 1], [2026, "p2", 1, 0, 0, 66, 66, 0]]);
    expect(b.teamWeeks).toEqual([[2026, 1]]);
    expect(b.named).toEqual([[2026, "QB", 1]]);
    expect(b.contact).toEqual([[2026, "p1", 25]]);
  });
});

describe("records of version 1 and 2", () => {
  const dir = mkdtempSync(join(tmpdir(), "pt-"));
  const write = (name: string, version: number) => {
    const path = join(dir, name);
    writeFileSync(path, JSON.stringify({ version, fingerprint: "fp", rows: [] }));
    return path;
  };
  it("reads version 1 (no plan) and the current version; refuses another and another build", () => {
    expect(PLAYING_TIME_RECORD_VERSION).toBe(2);
    expect(readPlayingTimeRecord(write("a.json", 1), "fp").version).toBe(1);
    expect(readPlayingTimeRecord(write("b.json", 2), "fp").version).toBe(2);
    expect(() => readPlayingTimeRecord(write("c.json", 3), "fp")).toThrow(/version 3/);
    expect(() => readPlayingTimeRecord(write("d.json", 2), "other")).toThrow(/build/);
  });
  it("keeps snap-sharing records under their own name", () => {
    expect(playingTimePath("/c", "both", "s", 6)).toBe("/c/both-s-6.json");
    expect(playingTimePath("/c", "both", "s", 6, true)).toBe("/c/both-share-s-6.json");
  });
});
