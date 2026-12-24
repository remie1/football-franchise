/**
 * The owner's rename of the 32 teams (2026-10-31): the committed stand-in league file carries the new
 * names, undoing the step gives back the file before it to the byte, and the names agree with the
 * team marks' manifest.
 */
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  REAL_CITY, serializeLeagueFile, STANDIN_NICKNAME, withTeamNames, withTeamNamesBefore_2026_10_31, type LeagueFileLike,
} from "../src/importer/real/index.js";
import { committedBeforeSkills } from "./helpers.js";
import { PERSONALITY_PINS, pinPersonalityFile } from "./personalityStrip.js";

const FILE = join(__dirname, "..", "leagues", "standin-2026-10-23.json");
const MANIFEST = join(__dirname, "..", "..", "..", "assets", "teams", "manifest.json");
const text = committedBeforeSkills(FILE);
const file = JSON.parse(text) as LeagueFileLike;
const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");

/** The committed file before the rename (main 9ef9e7d, after ADR-089 P19 A2 added Pocket Feel, with 2026-12-17's practice-squad deal refresh, ADR-088 R4), MEASURED. */
const FILE_BEFORE_NAMES_SHA256 = "1c5931070ab09f7c13bedd21be9617c30a03fd51551c6d5e8379108dd4eeea5a";
/** The committed file with the new names, MEASURED. */
const FILE_WITH_NAMES_SHA256 = "6748b6bcbec3724ce14830e98846cc0ecc4ed1eeef3d42c9911748f0fc0a881f";
/*
 * ADR-102 step 2 (`standin-personality`, a later step than the rename) moved both: the file's hash today and the
 * file's before the rename are `PERSONALITY_PINS["FILE.committed"]` and `["FILE.beforeNames"]`, and taking the
 * step off gives the two values above back (`pinPersonalityFile`).
 */

const NEW_NAMES = [
  "Baltimore Phantoms", "Cincinnati Comets", "Cleveland Foundry", "Pittsburgh Gargoyles", "Houston Firebirds", "Indianapolis Racers",
  "Jacksonville Tarpons", "Tennessee Sound", "Buffalo Rangers", "Miami Surf", "Boston Blizzard", "New York Corsairs", "Denver Rush",
  "Kansas City Marshals", "Los Angeles Barons", "Las Vegas High Rollers", "Chicago Hellhounds", "Detroit Motors", "Milwaukee Stars",
  "Minnesota Centurions", "Atlanta Wolves", "Carolina Rapids", "New Orleans Krewe", "Tampa Bay Breakers", "Dallas Wranglers",
  "New York Empire", "Philadelphia Founders", "Washington Sentinels", "Arizona Scorpions", "Los Angeles Outlaws", "Seattle Squall",
  "San Francisco Tremors",
];

describe("the committed league file's team names (owner's rename, 2026-10-31)", () => {
  it("is written as serializeLeagueFile writes it", () => {
    expect(serializeLeagueFile(file)).toBe(text);
  });

  it("carries the 32 new names in slot order", () => {
    const teams = file.league.teams;
    expect(teams.map((t) => t.id)).toEqual(Array.from({ length: 32 }, (_, i) => `T${String(i + 1).padStart(2, "0")}`));
    expect(teams.map((t) => t.displayName)).toEqual(NEW_NAMES);
    expect(teams.map((t) => t.city)).toEqual([...REAL_CITY]);
    expect(teams.map((t) => `${t.city} ${STANDIN_NICKNAME[teams.indexOf(t)]}`)).toEqual(NEW_NAMES);
    pinPersonalityFile(file, FILE_WITH_NAMES_SHA256, "FILE.committed");
    expect(sha256(text)).toBe(PERSONALITY_PINS["FILE.committed"]);
  });

  it("undone, gives back the file before the rename, to the byte", () => {
    pinPersonalityFile(withTeamNamesBefore_2026_10_31(file), FILE_BEFORE_NAMES_SHA256, "FILE.beforeNames");
  });

  it("does the step again, or undoes it again, with nothing changed; and does it back and forth", () => {
    expect(serializeLeagueFile(withTeamNames(file))).toBe(text);
    const before = withTeamNamesBefore_2026_10_31(file);
    expect(serializeLeagueFile(withTeamNamesBefore_2026_10_31(before))).toBe(serializeLeagueFile(before));
    expect(serializeLeagueFile(withTeamNames(before))).toBe(text);
  });

  it("changes only each team's city and displayName", () => {
    const before = withTeamNamesBefore_2026_10_31(file);
    const strip = (f: LeagueFileLike) => ({
      ...f, league: { ...f.league, teams: f.league.teams.map(({ city: _c, displayName: _d, ...rest }) => rest) },
    });
    expect(JSON.stringify(strip(before))).toBe(JSON.stringify(strip(file)));
  });

  it("agrees with assets/teams/manifest.json: id, city and name", () => {
    const manifest = JSON.parse(readFileSync(MANIFEST, "utf8")) as { teams: { id: string; city: string; name: string }[] };
    expect(manifest.teams).toHaveLength(32);
    for (const m of manifest.teams) {
      const t = file.league.teams.find((x) => x.id === m.id);
      expect(t, m.id).toBeDefined();
      expect(t!.city, m.id).toBe(m.city);
      expect(t!.displayName, m.id).toBe(`${m.city} ${m.name}`);
    }
  });
});
