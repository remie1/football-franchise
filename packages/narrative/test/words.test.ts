/**
 * THE WORDING FILE (ADR-082). Content can be edited without touching a rule, so these tests are
 * what catches a typo in it: every story has both tones, and every placeholder is a fact its
 * story actually provides.
 */
import { describe, expect, it } from "vitest";
import { createRng } from "@ff/contracts";
import { STORY_FACTS } from "../src/news/stories.js";
import { SAID_LATELY, WORDING, fill, linesFor, numberWord, ordinalWord, placeholders, writeHeadline, type Wording } from "../src/news/words.js";

describe("the wording file", () => {
  it("writes straight and punchy lines for every story kind", () => {
    for (const kind of Object.keys(STORY_FACTS)) {
      const lines = linesFor(kind);
      expect(lines.straight.length, kind).toBeGreaterThan(0);
      expect(lines.punchy.length, kind).toBeGreaterThan(0);
    }
  });

  it("uses only placeholders the story provides, and names only known kinds", () => {
    for (const [key, lines] of Object.entries(WORDING.stories)) {
      const kind = key.split(".")[0]!;
      const facts = STORY_FACTS[kind];
      expect(facts, `${key} is not a story kind`).toBeDefined();
      for (const line of [...lines.straight, ...lines.punchy]) {
        for (const p of placeholders(line)) expect(facts, `${key}: "${line}"`).toContain(p);
      }
    }
  });

  it("puts no \"a\" or \"an\" right before a placeholder, since the right one depends on the value", () => {
    for (const lines of Object.values(WORDING.stories)) {
      for (const line of [...lines.straight, ...lines.punchy]) expect(line).not.toMatch(/\ban? \{/i);
    }
  });

  it("has no line twice within a story", () => {
    for (const [key, lines] of Object.entries(WORDING.stories)) {
      const all = [...lines.straight, ...lines.punchy];
      expect(new Set(all).size, key).toBe(all.length);
    }
  });

  it("gives every story that names two teams by city a line that doesn't, for two teams of one city", () => {
    const CITIES = ["teamCity", "newCity", "formerCity", "opponentCity", "winnerCity", "loserCity", "homeCity", "awayCity"];
    const two = (line: string) => new Set(placeholders(line).filter((p) => CITIES.includes(p))).size > 1;
    for (const [key, { straight, punchy }] of Object.entries(WORDING.stories)) {
      const lines = [...straight, ...punchy];
      if (lines.some(two)) expect(lines.some((l) => !two(l)), key).toBe(true);
    }
  });

  it("mixes the tones (owner's Q6)", () => {
    expect(WORDING.punchyShare).toBeGreaterThan(0);
    expect(WORDING.punchyShare).toBeLessThan(1);
  });
});

describe("filling a line", () => {
  it("fills placeholders and refuses a missing fact", () => {
    expect(fill("{team} win {nth} straight", { team: "Bison", nth: "sixth" })).toBe("Bison win sixth straight");
    expect(() => fill("{team} win", {})).toThrow(/needs \{team\}/);
  });

  it("writes numbers the way a paper does", () => {
    expect([1, 4, 12, 20].map(numberWord)).toEqual(["one", "four", "twelve", "twenty"]);
    expect(numberWord(21)).toBe("21");
    expect([1, 2, 3, 6, 20].map(ordinalWord)).toEqual(["first", "second", "third", "sixth", "twentieth"]);
    expect([21, 22, 23, 24, 111, 112].map(ordinalWord)).toEqual(["21st", "22nd", "23rd", "24th", "111th", "112th"]);
  });

  it("prefers a flavor's own lines, and falls back to the kind's", () => {
    expect(linesFor("SHOWDOWN", "tied")).toBe(WORDING.stories["SHOWDOWN.tied"]);
    expect(linesFor("SHOWDOWN", "no-such-flavor")).toBe(WORDING.stories.SHOWDOWN);
    expect(() => linesFor("NO_SUCH_STORY")).toThrow(/no headlines/);
  });

  it("doesn't repeat a line within an edition while another is left", () => {
    const wording: Wording = { punchyShare: 0, stories: { X: { straight: ["a {t}", "b {t}"], punchy: ["c {t}"] } } };
    const used = new Set<string>();
    const rng = createRng("s", "words");
    const two = [writeHeadline("X", { t: 1 }, rng, used, undefined, wording), writeHeadline("X", { t: 2 }, rng, used, undefined, wording)];
    expect(two.map((h) => h[0]).sort()).toEqual(["a", "b"]);
    // Both straight lines used: a third takes the other tone's, and only a fourth repeats one rather than fail.
    expect(writeHeadline("X", { t: 3 }, rng, used, undefined, wording)).toBe("c 3");
    expect(["a 4", "b 4"]).toContain(writeHeadline("X", { t: 4 }, rng, used, undefined, wording));
  });

  it("lets a line printed lately wait for the kind's others, the other tone's too, and runs the oldest when all were", () => {
    const wording: Wording = { punchyShare: 0, stories: { X: { straight: ["a {t}", "b {t}"], punchy: ["c {t}"] } } };
    const rng = createRng("s", "lately");
    /** How many editions ago each line was printed, by its first letter. */
    const write = (ago: Record<string, number> = {}) => writeHeadline("X", { t: 1 }, rng, new Set(), undefined, wording, (line) => ago[line[0]!] ?? Number.POSITIVE_INFINITY)[0]!;
    for (let i = 0; i < 20; i++) {
      expect(["a", "b"]).toContain(write());
      expect(write({ a: 1 })).toBe("b");
      expect(write({ a: SAID_LATELY, b: 1 })).toBe("c");
      expect(write({ a: SAID_LATELY + 1, b: 1 })).toBe("a"); // printed long enough ago
      expect(write({ a: 2, b: 1, c: 5 })).toBe("c");
      expect(write({ a: 4, b: 2, c: 3 })).toBe("a");
    }
  });

  it("says nothing of a team's record before its first game while the kind has another line", () => {
    const wording: Wording = { punchyShare: 0.5, stories: { X: { straight: ["at {record}"], punchy: ["no record", "still at {record}"] }, Y: { straight: ["at {record}"], punchy: [] } } };
    const rng = createRng("s", "record");
    const write = (kind: string, record: string) => writeHeadline(kind, { record }, rng, new Set(), undefined, wording);
    for (let i = 0; i < 20; i++) expect(write("X", "0-0")).toBe("no record");
    expect(new Set(Array.from({ length: 40 }, () => write("X", "0-1")))).toEqual(new Set(["at 0-1", "no record", "still at 0-1"]));
    expect(write("Y", "0-0")).toBe("at 0-0"); // nothing else to say
  });

  it("never tells two teams apart by a city they share (New York, Los Angeles) while the kind has another line", () => {
    const wording: Wording = { punchyShare: 0.5, stories: {
      X: { straight: ["{winnerCity} upsets {loserCity}"], punchy: ["{winner} beat {loser}", "{winnerCity}, {winnerCity}!"] }, Y: { straight: ["{teamCity} loses him to {newCity}"], punchy: [] },
    } };
    const rng = createRng("s", "city");
    const game = (winnerCity: string) => writeHeadline("X", { winnerCity, loserCity: "New York", winner: "Empire", loser: "Corsairs" }, rng, new Set(), undefined, wording);
    expect(new Set(Array.from({ length: 40 }, () => game("New York")))).toEqual(new Set(["Empire beat Corsairs", "New York, New York!"]));
    expect(new Set(Array.from({ length: 60 }, () => game("Miami")))).toEqual(new Set(["Miami upsets New York", "Empire beat Corsairs", "Miami, Miami!"]));
    expect(writeHeadline("Y", { teamCity: "New York", newCity: "New York" }, rng, new Set(), undefined, wording)).toBe("New York loses him to New York"); // nothing else to say
  });

  it("writes punchy at punchyShare 1 and straight at 0", () => {
    const lines = { straight: ["s"], punchy: ["p"] };
    const rng = createRng("s", "tone");
    expect(writeHeadline("X", {}, rng, new Set(), undefined, { punchyShare: 1, stories: { X: lines } })).toBe("p");
    expect(writeHeadline("X", {}, rng, new Set(), undefined, { punchyShare: 0, stories: { X: lines } })).toBe("s");
  });
});
