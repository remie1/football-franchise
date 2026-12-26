/**
 * ADR-089 P19, A2 (card 1 "From talent"): the committed stand-in league file carries Pocket Feel for every man,
 * the value a full re-import would give: `pocketFeelRating` on his own `attributes:real:rate/<id>` stream of the
 * file's seed, from his stored talent. The key is just after `discipline`, as the importer writes it: last in
 * the file A2 wrote, and before ADR-102's three personality ratings since `standin-personality` (step 2).
 * `standin-pocket-feel` (`src/importer/real/pocketFeelCommand.ts`) writes it, and its `--check` guards it.
 */
import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { ATTRIBUTE_REGISTRY_V1, createRng } from "@ff/contracts";
import { committedBeforeSkills } from "./helpers.js";
import { pocketFeelRating } from "../src/fictional/generate.js";
import { serializeLeagueFile, withTeamNamesBefore_2026_10_31, type LeagueFileLike } from "../src/importer/real/index.js";
import { pocketFeelText, runStandinPocketFeel, withoutPocketFeelText } from "../src/importer/real/pocketFeelCommand.js";
import { withoutPersonalityFile } from "./personalityStrip.js";
import { withoutPocketFeelFile } from "./pocketFeelStrip.js";

const FILE = join(__dirname, "..", "leagues", "standin-2026-10-23.json");
// The 2026-10-31 team names (`withTeamNames`) came after A2: read the file with them undone, so A2's pins hold.
const file = withTeamNamesBefore_2026_10_31(JSON.parse(committedBeforeSkills(FILE)) as LeagueFileLike);
/** 2026-12-17: moved by the practice-squad deal refresh (ADR-088 R4, `standin-contracts`). */
/** The committed file before A2 (ADR-089 P19): sha256 of `git show d72eea4:packages/attributes/leagues/standin-2026-10-23.json` (a pushed commit). */
const PRE_A2_SHA256 = "5f3da43b0650dc83aaf2dc240952b99fbbe9124eb89f6db78abe956734e8e084";
const sha256 = (t: string) => createHash("sha256").update(t).digest("hex");
const players = file.league.players;
const prov = file.league.provenance as unknown as { seed: string; ratings: Record<string, { talent: number }> };
/** Every active rating but ADR-105 §11's hidden off-field risk: no file holds one, so no real man's record can have given it. */
const ACTIVE = Object.values(ATTRIBUTE_REGISTRY_V1.attributes).filter((a) => a.status === "active").map((a) => String(a.id)).filter((id) => id !== "offFieldRisk");

describe("the committed league file's Pocket Feel (ADR-089 P19, A2)", () => {
  it("is on all 2528 men, an integer 0 to 99, just after discipline (then ADR-102's three), and every man carries every active rating", () => {
    expect(players).toHaveLength(2528);
    for (const p of players) {
      const keys = Object.keys(p.attributes.values);
      expect(keys.slice(-5), String(p.bio.id)).toEqual(["discipline", "pocketFeel", "footballIdentity", "bodyControl", "leadership"]);
      expect(Object.keys(p.attributes.values).sort(), String(p.bio.id)).toEqual([...ACTIVE].sort());
      const v = p.attributes.values["pocketFeel"]!;
      expect(Number.isInteger(v) && v >= 0 && v <= 99, String(p.bio.id)).toBe(true);
    }
  });

  it("is the value a full re-import gives: his stored talent on his own rate stream of the file's seed", () => {
    expect(prov.seed).toBe("standin-2026");
    for (const p of players) {
      const id = String(p.bio.id);
      expect(p.attributes.values["pocketFeel"], id).toBe(pocketFeelRating(createRng(prov.seed, `attributes:real:rate/${id}`), prov.ratings[id]!.talent));
    }
  });

  it("is one rule at every position: about 50 with an sd near 12 in the whole file and in the quarterbacks", () => {
    const stat = (xs: number[]) => {
      const m = xs.reduce((a, b) => a + b, 0) / xs.length;
      return { m, sd: Math.sqrt(xs.reduce((a, b) => a + (b - m) ** 2, 0) / xs.length) };
    };
    const all = stat(players.map((p) => p.attributes.values["pocketFeel"]!));
    const qb = stat(players.filter((p) => p.bio.position === "QB").map((p) => p.attributes.values["pocketFeel"]!));
    expect(Math.abs(all.m - 50)).toBeLessThan(1.5);
    expect(Math.abs(all.sd - 12)).toBeLessThan(1.5);
    expect(Math.abs(qb.m - 50)).toBeLessThan(5);
  });

  it("is the only change: taking the key off every man (after ADR-102 step 2's) leaves 57 ratings and the pre-A2 file, to the byte", () => {
    const stripped = withoutPocketFeelFile(withoutPersonalityFile(file));
    for (const p of stripped.league.players) expect(Object.keys(p.attributes.values), String(p.bio.id)).toHaveLength(57);
    // Any other moved byte (a rating, the pastInjuries block, a man's injuryHistory, a key's order) changes this hash.
    expect(sha256(JSON.stringify(stripped) + "\n")).toBe(PRE_A2_SHA256);
  });
});

describe("standin-pocket-feel (ADR-089 P19, A2)", () => {
  // The committed file with the 2026-10-31 team names undone: A2 wrote the file before the rename.
  const text = serializeLeagueFile(withTeamNamesBefore_2026_10_31(JSON.parse(committedBeforeSkills(FILE)) as LeagueFileLike));
  // One folder for this describe, removed after its tests (the copies are about 54 MB a run).
  const dir = mkdtempSync(join(tmpdir(), "ff-pocket-feel-"));
  afterAll(() => rmSync(dir, { recursive: true, force: true }));
  let n = 0;
  const tmpCopy = (body: string) => {
    const path = join(dir, `copy-${n++}-standin-2026-10-23.json`);
    writeFileSync(path, body);
    return path;
  };
  const run = (args: string[]) => { const lines: string[] = []; runStandinPocketFeel(args, { log: (l) => lines.push(l) }); return lines; };

  it("--check passes on the committed file and writes nothing", () => {
    const copy = tmpCopy(text);
    expect(run(["--league", copy, "--check"])[0]).toMatch(/^checked 2528 men/);
    expect(readFileSync(copy, "utf8")).toBe(text);
    expect(run(["--check", "--league", FILE])[0]).toMatch(/^checked 2528 men/);
  });

  it("writes, from the file with the key taken off, the committed file's bytes: the key just after discipline, before ADR-102's three", () => {
    const stripped = withoutPocketFeelText(text, FILE);
    expect(sha256(serializeLeagueFile(withoutPersonalityFile(JSON.parse(stripped) as LeagueFileLike)))).toBe(PRE_A2_SHA256);
    const copy = tmpCopy(stripped);
    expect(run(["--league", copy])[0]).toMatch(/^wrote 2528 men's pocketFeel/);
    expect(readFileSync(copy, "utf8")).toBe(text);
  });

  it("writes, from the pre-A2 file (before ADR-102 step 2 too), A2's file: the key last", () => {
    const p19 = serializeLeagueFile(withoutPersonalityFile(JSON.parse(text) as LeagueFileLike));
    const pre = withoutPocketFeelText(p19, FILE);
    expect(sha256(pre)).toBe(PRE_A2_SHA256);
    const copy = tmpCopy(pre);
    run(["--league", copy]);
    expect(readFileSync(copy, "utf8")).toBe(p19);
    for (const p of (JSON.parse(p19) as LeagueFileLike).league.players) expect(Object.keys(p.attributes.values).at(-1)).toBe("pocketFeel");
  });

  it("refuses a file where a man already has the key, and writes nothing", () => {
    const copy = tmpCopy(text);
    expect(() => run(["--league", copy])).toThrow(/already has pocketFeel/);
    expect(readFileSync(copy, "utf8")).toBe(text);
    expect(() => pocketFeelText(text, "x")).toThrow(/already has pocketFeel/);
  });

  it("--check fails on a moved pocketFeel value", () => {
    const moved = JSON.parse(text) as LeagueFileLike;
    const m = moved.league.players[0]!.attributes.values as Record<string, number>;
    m["pocketFeel"] = m["pocketFeel"]! === 7 ? 8 : 7;
    const copy = tmpCopy(JSON.stringify(moved) + "\n");
    expect(() => run(["--league", copy, "--check"])).toThrow(/not what standin-pocket-feel writes/);
  });

  it("refuses an unknown flag, a missing value and a file that is not the serializer's bytes", () => {
    expect(() => run(["--bogus"])).toThrow(/unknown argument --bogus/);
    expect(() => run(["--league"])).toThrow(/requires a value/);
    expect(() => run(["--league", tmpCopy(JSON.stringify(JSON.parse(text), null, 1)), "--check"])).toThrow(/serializer/);
  });
});
