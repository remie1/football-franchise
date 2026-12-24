/**
 * ADR-088 R7: the stand-ins' measured skills (`importer/real/skillsRecord.ts`, `skillsCommand.ts`).
 *
 *  1. The readings on made-up rows in the real tables' shapes: the longest throws, pressures per snap and per
 *     blitz, passes defended and interceptions per target, flags per snap (temper flags left out), field goals
 *     over the league's rate, kickoffs and punts; only the regular seasons read.
 *  2. The re-sort: the group's own values handed out in the measure's order, each man pulled part of the way,
 *     men under the sample floor untouched.
 *  3. The committed league file: taking the step off gives back the file before it (main's, pinned), and the
 *     record names every value the step changed.
 *  4. The command on a made-up package: it writes once (a second run, `--check`, a dry run), applies the override
 *     list, prints counts only, and refuses what it must.
 */
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { PlayerState } from "@ff/contracts";
import {
  LEAGUE_FILE_FORMAT, parseSkillOverrides, readLeagueText, resortSkills, runStandinSkills, serializeLeagueFile, skillReadings, skillsFiles,
  SKILL_MEASURES, SKILL_OVERRIDES_FILE, SKILLS_RECORD_VERSION, withoutStandinSkills, withStandinSkills,
  type SkillMan, type SkillMeasureId, type SkillPlayRow, type SkillReading, type StandinSkillsRecord,
} from "../src/importer/real/index.js";
import { committedBeforeSkills, LEAK_PATTERNS, leakCount } from "./helpers.js";

const sha256 = (s: string | Uint8Array) => createHash("sha256").update(s).digest("hex");

/** A play with every column blank, then the given ones. */
const play = (over: Partial<SkillPlayRow>): SkillPlayRow => ({
  season: 2030, season_type: "REG", interception: 0, interception_player_id: null, pass_defense_1_player_id: null, pass_defense_2_player_id: null,
  penalty: 0, penalty_player_id: null, penalty_type: null, field_goal_attempt: 0, field_goal_result: null, kickoff_attempt: 0, punt_attempt: 0,
  punt_blocked: 0, kick_distance: null, kicker_player_id: null, punter_player_id: null, ...over,
});

describe("the skill readings (ADR-088 R7)", () => {
  const base = { seasons: [2029, 2030], plays: [] as SkillPlayRow[], ngsPass: [], def: [], snaps: [], players: [] };

  it("reads the longest throws as the mean of the three longest weekly maxima, regular-season weeks only", () => {
    const week = (w: number, max: number, type = "REG") => ({ season: 2030, season_type: type, week: w, player_gsis_id: "g1", attempts: 30, max_air_distance: max });
    const r = skillReadings({ ...base, ngsPass: [week(1, 50), week(2, 60), week(3, 55), week(4, 58), week(0, 99), week(5, 70, "POST")], standIns: new Map([["r:1", "g1"]]) });
    expect(r.get("r:1")!.get("armStrength")).toEqual({ score: (60 + 58 + 55) / 3, volume: 120 });
  });

  it("reads pressures per defensive snap and per blitz, and passes defended with interceptions per target", () => {
    const players = [{ gsis_id: "g1", pfr_id: "p1" }];
    const def = [{ season: 2029, pfr_id: "p1", tgt: 30, bltz: 20, prss: 30 }, { season: 2028, pfr_id: "p1", tgt: 99, bltz: 99, prss: 99 }];
    const snaps = [{ season: 2030, game_type: "REG", pfr_player_id: "p1", offense_snaps: 0, defense_snaps: 600 }, { season: 2030, game_type: "POST", pfr_player_id: "p1", offense_snaps: 0, defense_snaps: 60 }];
    const plays = [play({ pass_defense_1_player_id: "g1" }), play({ pass_defense_2_player_id: "g1" }), play({ interception: 1, interception_player_id: "g1" }), play({ season_type: "POST", pass_defense_1_player_id: "g1" })];
    const r = skillReadings({ ...base, plays, def, snaps, players, standIns: new Map([["r:1", "g1"]]) }).get("r:1")!;
    expect(r.get("rushRate")).toEqual({ score: 30 / 600, volume: 600 });
    expect(r.get("blitzRate")).toEqual({ score: 30 / 20, volume: 20 });
    expect(r.get("ballSkills")).toEqual({ score: 3 / 30, volume: 30 });
    expect(r.get("discipline")).toEqual({ score: -0, volume: 600 });
  });

  it("counts flags per snap with the temper flags left out (they lean volatility, ADR-102)", () => {
    const players = [{ gsis_id: "g1", pfr_id: "p1" }];
    const snaps = [{ season: 2030, game_type: "REG", pfr_player_id: "p1", offense_snaps: 500, defense_snaps: 0 }];
    const plays = [
      play({ penalty: 1, penalty_player_id: "g1", penalty_type: "Offensive Holding" }), play({ penalty: 1, penalty_player_id: "g1", penalty_type: "False Start" }),
      play({ penalty: 1, penalty_player_id: "g1", penalty_type: "Taunting" }), play({ penalty: 1, penalty_player_id: "g1", penalty_type: "Unnecessary Roughness" }),
    ];
    expect(skillReadings({ ...base, plays, snaps, players, standIns: new Map([["r:1", "g1"]]) }).get("r:1")!.get("discipline")).toEqual({ score: -2 / 500, volume: 500 });
  });

  it("reads field goals against the league's make rate at each distance, kickoffs, and punts with blocked ones left out", () => {
    // Two kickers: k1 makes all four (two at 30, two at 50), k2 makes the 30s and misses the 50s. Rates: 30s 1.0, 50s 0.5.
    const fg = (k: string, d: number, made: boolean) => play({ field_goal_attempt: 1, kicker_player_id: k, kick_distance: d, field_goal_result: made ? "made" : "missed" });
    const plays = [
      fg("k1", 32, true), fg("k1", 33, true), fg("k1", 52, true), fg("k1", 51, true), fg("k2", 31, true), fg("k2", 34, true), fg("k2", 50, false), fg("k2", 53, false),
      play({ kickoff_attempt: 1, kicker_player_id: "k1", kick_distance: 60 }), play({ kickoff_attempt: 1, kicker_player_id: "k1", kick_distance: 64 }),
      play({ punt_attempt: 1, punter_player_id: "k3", kick_distance: 50 }), play({ punt_attempt: 1, punter_player_id: "k3", kick_distance: 40 }),
      play({ punt_attempt: 1, punt_blocked: 1, punter_player_id: "k3", kick_distance: 5 }),
    ];
    const r = skillReadings({ ...base, plays, standIns: new Map([["r:1", "k1"], ["r:2", "k2"], ["r:3", "k3"]]) });
    expect(r.get("r:1")!.get("fieldGoals")).toEqual({ score: 0.25, volume: 4 });
    expect(r.get("r:2")!.get("fieldGoals")).toEqual({ score: -0.25, volume: 4 });
    expect(r.get("r:1")!.get("kickoffs")).toEqual({ score: 62, volume: 2 });
    expect(r.get("r:3")!.get("punts")).toEqual({ score: 45, volume: 2 });
  });

  it("reads only the file's men, and only the seasons named", () => {
    const plays = [play({ season: 2028, interception: 1, interception_player_id: "g1" }), play({ interception: 1, interception_player_id: "g2" })];
    const r = skillReadings({ ...base, plays, standIns: new Map([["r:1", "g1"]]) });
    expect(r.size).toBe(0);
  });
});

describe("the re-sort (ADR-088 R7)", () => {
  const man = (id: string, ballSkills: number, position: "CB" | "QB" = "CB"): SkillMan => ({ id, position, values: { ballSkills } });
  const readings = (rows: [string, number, number][]) =>
    new Map(rows.map(([id, score, volume]) => [id, new Map<SkillMeasureId, SkillReading>([["ballSkills", { score, volume }]])]));

  it("each rating group's ratings carry at most one measure, and every measure's trust is in (0, 1]", () => {
    const seen = new Set<string>();
    for (const m of Object.values(SKILL_MEASURES)) {
      expect(m.trust).toBeGreaterThan(0);
      expect(m.trust).toBeLessThanOrEqual(1);
      for (const g of m.groups) for (const a of m.attrs) {
        expect(seen.has(`${g}/${a}`), `${g}/${a}`).toBe(false);
        seen.add(`${g}/${a}`);
      }
    }
  });

  it("hands the group's own values out in the measure's order, pulled by trust x n / (n + k)", () => {
    const { k, trust } = SKILL_MEASURES.ballSkills;
    const n = 1_000_000; // a sample so large the weight is 1 to the rounding
    const men = [man("r:1", 80), man("r:2", 60), man("r:3", 40)];
    const { changed, counts } = resortSkills(men, readings([["r:1", 0.05, n], ["r:2", 0.10, n], ["r:3", 0.15, n]]));
    const w = trust * (n / (n + k));
    // r:3 has the best rate, so earns 80; r:1 the worst, so earns 40; r:2 stays at 60.
    expect(changed.get("r:3")).toEqual({ ballSkills: Math.round(40 + w * 40) });
    expect(changed.get("r:1")).toEqual({ ballSkills: Math.round(80 - w * 40) });
    expect(changed.has("r:2")).toBe(false);
    expect(counts.find((c) => c.group === "CB" && c.attr === "ballSkills")).toMatchObject({ ordered: 3, moved: 2 });
  });

  it("leaves men under the sample floor, men with no reading and other groups untouched", () => {
    const min = SKILL_MEASURES.ballSkills.minVolume;
    const men = [man("r:1", 90), man("r:2", 50), man("r:3", 10), man("r:4", 70), man("r:5", 30, "QB")];
    const rows: [string, number, number][] = [["r:1", 0.1, 500], ["r:2", 0.2, 500], ["r:3", 0.9, min - 1], ["r:5", 0.9, 500]];
    const { changed } = resortSkills(men, readings(rows));
    expect([...changed.keys()].sort()).toEqual(["r:1", "r:2"]);
    expect(changed.get("r:2")!.ballSkills).toBeGreaterThan(50);
    expect(changed.get("r:1")!.ballSkills).toBeLessThan(90);
    // The same with the men in the other order.
    expect(resortSkills([...men].reverse(), readings(rows)).changed).toEqual(changed);
  });

  it("orders ties by stand-in id, whatever order the men come in", () => {
    const men = [man("r:2", 90), man("r:1", 50)];
    const rows: [string, number, number][] = [["r:1", 0.1, 500], ["r:2", 0.1, 500]];
    const { changed } = resortSkills(men, readings(rows));
    // r:1 comes first, so earns the 90; r:2 the 50.
    expect(changed.get("r:1")!.ballSkills).toBeGreaterThan(50);
    expect(changed.get("r:2")!.ballSkills).toBeLessThan(90);
    expect(resortSkills([...men].reverse(), readings(rows)).changed).toEqual(changed);
  });
});

describe("the committed league file's measured skills (ADR-088 R7)", () => {
  const FILE = join(__dirname, "..", "leagues", "standin-2026-10-23.json");
  const text = readFileSync(FILE, "utf8");
  const file = readLeagueText(text, FILE);
  const record = (file.league.provenance as unknown as { skills: StandinSkillsRecord }).skills;
  /** The committed file before R7 (main 3d8455b2), MEASURED: the other steps' pinned checks read this file. */
  const FILE_BEFORE_SKILLS_SHA256 = "d23f279ca18ffc13aa00cd5efee2da04cc2506fc2e5b98caee0a8de831fb500b";

  it("taken off, gives back the file before it, to the byte", () => {
    expect(sha256(committedBeforeSkills(FILE))).toBe(FILE_BEFORE_SKILLS_SHA256);
  });

  it("keeps, for every changed value, the value before; nothing else moved", () => {
    expect(record.version).toBe(SKILLS_RECORD_VERSION);
    const before = readLeagueText(committedBeforeSkills(FILE), FILE);
    const old = new Map((before.league.players as PlayerState[]).map((p) => [String(p.bio.id), p.attributes.values]));
    let changed = 0;
    for (const p of file.league.players as PlayerState[]) {
      const id = String(p.bio.id);
      const was = old.get(id)!;
      for (const [k, v] of Object.entries(p.attributes.values)) {
        if (v === was[k]) continue;
        changed++;
        expect(record.before[id]?.[k], `${id} ${k}`).toBe(was[k]);
        expect(v).toBeGreaterThanOrEqual(1);
        expect(v).toBeLessThanOrEqual(99);
      }
    }
    expect(changed).toBe(Object.values(record.before).reduce((a, r) => a + Object.keys(r).length, 0));
    expect(changed).toBeGreaterThan(2000);
  });

  it("holds no real id in the record", () => {
    const json = JSON.stringify(record);
    for (const p of Object.values(LEAK_PATTERNS)) expect(leakCount(json, p)).toBe(0);
  });
});

describe("standin-skills (ADR-088 R7)", () => {
  const SEASON = 2030;
  const today = new Date("2030-12-01T12:00:00Z");
  const gsis = (i: number) => `00-900000${i}`;
  const pfr = (i: number) => `MadeUp0${i}`;
  /** Five made-up cornerbacks r:1..r:5 with ball skills 90, 70, 50, 30, 10. */
  const man = (i: number) => ({
    bio: { id: `r:${i}`, displayName: `Made Up ${i}`, position: "CB", age: 27, heightIn: 72, weightLb: 195, draft: "UDFA", creditedSeasons: 4 },
    attributes: { kind: "true", values: { speed: 80, ballSkills: 110 - 20 * i, discipline: 50, tackling: 60 }, traits: [] },
    condition: { stamina: 100, morale: 0 },
    personality: { needs: {}, type: "quiet", patience: 1 },
    teamId: "T01",
  });

  async function setUp(overrides?: unknown) {
    const pkg = await mkdtemp(join(tmpdir(), "ff-skills-"));
    await mkdir(join(pkg, "leagues"), { recursive: true });
    await mkdir(join(pkg, "data-cache", "real"), { recursive: true });
    const league = join(pkg, "leagues", "standin-2030-01-01.json");
    const text = serializeLeagueFile({
      format: LEAGUE_FILE_FORMAT, season: SEASON, snapshotDate: "2030-01-01",
      league: { teams: [], players: [1, 2, 3, 4, 5].map(man), provenance: { seed: "made-up-seed" } },
    });
    await writeFile(league, text);
    await writeFile(join(pkg, "data-cache", "real", "sealed.json"), JSON.stringify(Object.fromEntries(
      [1, 2, 3, 4, 5].map((i) => [gsis(i), { id: `r:${i}`, name: `Real Person${i} Madeup` }]),
    )));
    if (overrides !== undefined) await writeFile(join(pkg, "data-cache", "real", SKILL_OVERRIDES_FILE), JSON.stringify(overrides));
    // Ball skills run the other way from the file: man 5 defends the most passes, man 1 the fewest.
    const rows: Record<string, unknown[]> = {
      players: [1, 2, 3, 4, 5].map((i) => ({ gsis_id: gsis(i), pfr_id: pfr(i) })),
      ngsPass: [],
      pfrDef: [1, 2, 3, 4, 5].map((i) => ({ season: SEASON, pfr_id: pfr(i), tgt: 1000, bltz: 0, prss: 0 })),
    };
    for (const y of [SEASON - 1, SEASON]) {
      rows[`pbp${y}`] = y === SEASON ? [1, 2, 3, 4, 5].flatMap((i) => Array.from({ length: 20 * i }, () => play({ season: y, pass_defense_1_player_id: gsis(i) }))) : [];
      rows[`snaps${y}`] = [];
    }
    const lines: string[] = [];
    const deps = {
      now: today, pkg, cwd: pkg, log: (l: string) => lines.push(l),
      read: (async <T>(_dir: string, key: string) => {
        if (!(key in rows)) throw new Error(`no made-up rows for ${key}`);
        return rows[key] as T[];
      }),
      download: async (url: string) => new TextEncoder().encode(`made-up bytes of ${url.split("/").at(-1)}`),
    };
    return { pkg, league, text, lines, deps };
  }

  it("names the files a skills snapshot holds", () => {
    expect(Object.keys(skillsFiles(SEASON)).sort()).toEqual(["ngsPass", "pbp2029", "pbp2030", "pfrDef", "players", "snaps2029", "snaps2030"]);
  });

  it("re-sorts by the measure, writes once, takes off to the byte, and prints counts only", async () => {
    const s = await setUp();
    await runStandinSkills(["--fetch"], s.deps);
    const after = readFileSync(s.league, "utf8");
    const file = readLeagueText(after, s.league);
    const values = (file.league.players as PlayerState[]).map((p) => p.attributes.values["ballSkills"]);
    expect(values[4]).toBeGreaterThan(values[0]!);
    expect(serializeLeagueFile(withoutStandinSkills(file))).toBe(s.text);
    const printed = s.lines.join("\n");
    for (const p of Object.values(LEAK_PATTERNS)) expect(leakCount(printed, p)).toBe(0);
    expect(printed).toContain("wrote leagues/standin-2030-01-01.json");
    // A second run, a check and a dry run change nothing.
    await runStandinSkills([], s.deps);
    expect(readFileSync(s.league, "utf8")).toBe(after);
    await runStandinSkills(["--check"], s.deps);
    await runStandinSkills(["--dry-run"], s.deps);
    expect(readFileSync(s.league, "utf8")).toBe(after);
  });

  it("applies the override list after the measures, and keeps the values before", async () => {
    const s = await setUp({ [gsis(3)]: { tackling: 95 } });
    await runStandinSkills(["--fetch"], s.deps);
    const file = readLeagueText(readFileSync(s.league, "utf8"), s.league);
    const three = (file.league.players as PlayerState[])[2]!;
    expect(three.attributes.values["tackling"]).toBe(95);
    const record = (file.league.provenance as unknown as { skills: StandinSkillsRecord }).skills;
    expect(record.before["r:3"]!["tackling"]).toBe(60);
    expect(record.source.overrides).toMatch(/^[0-9a-f]{64}$/);
    expect(serializeLeagueFile(withoutStandinSkills(file))).toBe(s.text);
  });

  it("refuses an override for a man not in the file, a bad value, and a check on a file it would change", async () => {
    await expect(runStandinSkills(["--fetch"], (await setUp({ "00-9999999": { tackling: 90 } })).deps)).rejects.toThrow(/not in the league file/);
    expect(() => parseSkillOverrides(JSON.stringify({ g: { tackling: 120 } }), "x")).toThrow(/1 to 99/);
    expect(() => parseSkillOverrides("[]", "x")).toThrow(/map of men/);
    const s = await setUp();
    await expect(runStandinSkills(["--fetch", "--check"], s.deps)).rejects.toThrow(/is not what standin-skills writes/);
    expect(readFileSync(s.league, "utf8")).toBe(s.text);
    await expect(runStandinSkills(["--fetch", "--bogus"], s.deps)).rejects.toThrow(/unknown argument/);
    await expect(runStandinSkills(["--cache", "../elsewhere"], s.deps)).rejects.toThrow(/inside/);
  });

  it("starts from the values before it, so a file it wrote gives the same file again", () => {
    const f = readLeagueText(serializeLeagueFile({
      format: LEAGUE_FILE_FORMAT, season: SEASON, snapshotDate: "2030-01-01",
      league: { teams: [], players: [1, 2, 3, 4, 5].map(man), provenance: { seed: "x" } },
    }), "made-up");
    const readings = new Map([1, 2, 3, 4, 5].map((i) => [`r:${i}`, new Map<SkillMeasureId, SkillReading>([["ballSkills", { score: i, volume: 500 }]])]));
    const once = withStandinSkills(f, { source: { snapshot: "s", overrides: null }, readings, overrides: new Map() }).file;
    const twice = withStandinSkills(once, { source: { snapshot: "s", overrides: null }, readings, overrides: new Map() }).file;
    expect(serializeLeagueFile(twice)).toBe(serializeLeagueFile(once));
  });
});
