import { readFileSync } from "node:fs";
import { describe, it, expect } from "vitest";
import { DEFAULT_LEAGUE_RULES } from "@ff/contracts";
import { buildLeague, type League } from "../src/index.js";

const manifest = JSON.parse(readFileSync(new URL("../../../assets/teams/manifest.json", import.meta.url), "utf8")) as {
  teams: { id: string; city: string; name: string; file: string; colors: { primary: { hex: string }; secondary: { hex: string } } }[];
};
const REAL_NICKNAMES = [
  "Ravens", "Bengals", "Browns", "Steelers", "Texans", "Colts", "Jaguars", "Titans", "Bills", "Dolphins", "Patriots", "Jets",
  "Broncos", "Chiefs", "Chargers", "Raiders", "Bears", "Lions", "Packers", "Vikings", "Falcons", "Panthers", "Saints",
  "Buccaneers", "Cowboys", "Giants", "Eagles", "Commanders", "Cardinals", "Rams", "49ers", "Seahawks",
];

describe("buildLeague (season shell S2)", () => {
  const league = buildLeague("world-1");

  it("is 2 conferences of 4 divisions of 4 teams under the default rules", () => {
    expect(league.structure.conferences).toHaveLength(2);
    expect(league.structure.divisions).toHaveLength(8);
    for (const d of league.structure.divisions) expect(d.teams).toHaveLength(4);
    expect(league.teams).toHaveLength(DEFAULT_LEAGUE_RULES.teamCount);
  });

  it("links every team to exactly one division and every division to its conference", () => {
    const placed = league.structure.divisions.flatMap((d) => d.teams);
    expect(new Set(placed).size).toBe(32);
    expect(new Set(placed)).toEqual(new Set(league.teams.map((t) => t.id)));
    for (const c of league.structure.conferences) {
      for (const did of c.divisions) {
        expect(league.structure.divisions.find((d) => d.id === did)!.conference).toBe(c.id);
      }
    }
  });

  it("gives every team the owner's name, colors and mark by slot, matching the manifest", () => {
    expect(manifest.teams).toHaveLength(32);
    for (const m of manifest.teams) {
      const t = league.teams.find((x) => x.id === m.id)!;
      expect(t.city).toBe(m.city);
      expect(t.displayName).toBe(`${m.city} ${m.name}`);
      expect(t.colors).toEqual({ primary: m.colors.primary.hex, secondary: m.colors.secondary.hex });
      expect(t.mark).toBe(m.file.replace("logos/", ""));
    }
    expect(league.teams[0]!.displayName).toBe("Baltimore Phantoms");
    expect(league.teams[31]!.displayName).toBe("San Francisco Tremors");
    expect(new Set(league.teams.map((t) => t.displayName)).size).toBe(32);
  });

  it("names the conferences and divisions American and National", () => {
    expect(league.structure.conferences.map((c) => c.name)).toEqual(["American Conference", "National Conference"]);
    expect(league.structure.divisions.map((d) => d.name)).toEqual([
      "American North", "American South", "American East", "American West",
      "National North", "National South", "National East", "National West",
    ]);
  });

  it("uses no real NFL nickname", () => {
    for (const t of league.teams) for (const n of REAL_NICKNAMES) expect(t.displayName.endsWith(` ${n}`)).toBe(false);
  });

  it("takes the first teams of each division's block when the league is smaller", () => {
    const small = buildLeague("w", { ...DEFAULT_LEAGUE_RULES, teamCount: 16 });
    expect(small.teams).toHaveLength(16);
    expect(small.teams.map((t) => t.displayName)).toEqual([
      "Baltimore Phantoms", "Cincinnati Comets", "Houston Firebirds", "Indianapolis Racers",
      "Buffalo Rangers", "Miami Surf", "Denver Rush", "Kansas City Marshals",
      "Chicago Hellhounds", "Detroit Motors", "Atlanta Wolves", "Carolina Rapids",
      "Dallas Wranglers", "New York Empire", "Arizona Scorpions", "Los Angeles Outlaws",
    ]);
  });

  it("is deterministic: the seed does not change the teams, only the seed field", () => {
    const again: League = buildLeague("world-1");
    expect(again).toEqual(league);
    const other = buildLeague("world-2");
    expect(other.teams).toEqual(league.teams);
    expect(other.structure).toEqual(league.structure);
  });

  it("survives a JSON round-trip (it goes into the save file)", () => {
    expect(JSON.parse(JSON.stringify(league))).toEqual(league);
  });

  it("refuses a team count that does not fill the eight divisions", () => {
    expect(() => buildLeague("w", { ...DEFAULT_LEAGUE_RULES, teamCount: 30 })).toThrow(/multiple of 8/);
  });
});
