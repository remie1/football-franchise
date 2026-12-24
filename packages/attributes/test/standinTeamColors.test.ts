/**
 * ADR-099: the committed stand-in league file carries each team's colors and mark (by slot, from
 * assets/teams/manifest.json); undoing the step gives back the file before it to the byte.
 */
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { serializeLeagueFile, TEAM_LOOKS, withoutTeamColors, withTeamColors, type LeagueFileLike } from "../src/importer/real/index.js";

const FILE = join(__dirname, "..", "leagues", "standin-2026-10-23.json");
const TEAMS = join(__dirname, "..", "..", "..", "assets", "teams");
const text = readFileSync(FILE, "utf8");
const file = JSON.parse(text) as LeagueFileLike;
const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");

/** The committed file before ADR-099's colors and marks (main 4d24fb38, after ADR-088 R7's measured skills), MEASURED. */
const FILE_BEFORE_COLORS_SHA256 = "e6afb895b326e96bc046115e479280e30491b63a93b6fbc2694bd78acc206b31";
/** The committed file with colors and marks, MEASURED. */
const FILE_WITH_COLORS_SHA256 = "61f9a0258d08097d8a9028cce914c1e3300a01beebda1eee4d34de0b2f365b10";

type Entry = { id: string; file: string; colors: { primary: { hex: string }; secondary: { hex: string } } };
const manifest = (JSON.parse(readFileSync(join(TEAMS, "manifest.json"), "utf8")) as { teams: Entry[] }).teams;

describe("the committed league file's team colors and marks (ADR-099)", () => {
  it("is written as serializeLeagueFile writes it, and pinned before and after", () => {
    expect(serializeLeagueFile(file)).toBe(text);
    expect(sha256(text)).toBe(FILE_WITH_COLORS_SHA256);
    expect(sha256(serializeLeagueFile(withoutTeamColors(file)))).toBe(FILE_BEFORE_COLORS_SHA256);
  });

  it("matches the manifest, team by team, and every mark file exists", () => {
    expect(manifest).toHaveLength(32);
    expect(TEAM_LOOKS).toHaveLength(32);
    for (const m of manifest) {
      const t = file.league.teams.find((x) => x.id === m.id)!;
      expect(t.colors, m.id).toEqual({ primary: m.colors.primary.hex, secondary: m.colors.secondary.hex });
      expect(t.colors!.primary).toMatch(/^#[0-9a-f]{6}$/);
      expect(t.colors!.secondary).toMatch(/^#[0-9a-f]{6}$/);
      expect(`logos/${t.mark}`, m.id).toBe(m.file);
      expect(existsSync(join(TEAMS, "logos", t.mark!)), m.id).toBe(true);
    }
  });

  it("is reversible, idempotent, and puts the keys right after displayName", () => {
    expect(serializeLeagueFile(withTeamColors(file))).toBe(text);
    const before = withoutTeamColors(file);
    expect(serializeLeagueFile(withoutTeamColors(before))).toBe(serializeLeagueFile(before));
    expect(serializeLeagueFile(withTeamColors(before))).toBe(text);
    expect(Object.keys(file.league.teams[0]!).slice(0, 5)).toEqual(["id", "city", "displayName", "colors", "mark"]);
    expect(before.league.teams.every((t) => !("colors" in t) && !("mark" in t))).toBe(true);
  });

  it("throws on a wrong slot or team count", () => {
    const teams = [...file.league.teams];
    [teams[0], teams[1]] = [teams[1]!, teams[0]!];
    expect(() => withTeamColors({ ...file, league: { ...file.league, teams } })).toThrow(/slot 1/);
    expect(() => withTeamColors({ ...file, league: { ...file.league, teams: teams.slice(1) } })).toThrow(/32/);
  });
});
