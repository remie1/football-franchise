/**
 * ADR-111: what the City has to say and how you look: the season's papers (H14), what the fans and the writers think (H15),
 * and your face and outfit (H16).
 */
import { describe, expect, it } from "vitest";
import { compareStamps, type HostCommand, type NewsEdition, type NewsStory, type PublicMood, type SaveFile, type TeamId } from "@ff/contracts";
import { moodWord } from "../src/public.js";
import { expectNoRatings, franchise, loadedWith, look, ok, play, saveOf, team, textOf } from "./play.js";

// Played once and shared: a week costs about four seconds.
const host = play(0);
const opening = { news: look(host, "NEWS"), public: look(host, "PUBLIC") };
const papers: NewsEdition[][] = [];
for (let week = 1; week <= 3; week++) {
  ok(host.handle({ kind: "ADVANCE" }));
  papers.push(look(host, "NEWS").editions);
}
const save = saveOf(host);
const other = save.world.teams.find((t) => t.id !== team)!.id;
const storiesOf = (e: NewsEdition): NewsStory[] => [...(e.lead ? [e.lead] : []), ...e.pages.flatMap((p) => p.stories)];

/** A franchise begun before the fans and the writers were heard. */
function before(): SaveFile {
  const old = structuredClone(save);
  delete (old.world.development!.depthMemory as { mood?: unknown }).mood;
  for (const t of old.world.teams) delete t.mood;
  return old;
}

describe("the season's papers (H14)", () => {
  it("are out after every week of games, the newest first; before the first there are none", () => {
    expect(opening.news).toEqual({ editions: [] });
    expect(papers.at(-1)!.map((e) => e.label)).toEqual(["Week 3", "Week 2", "Week 1"]);
    expect(papers.at(-1)!.map((e) => e.at)).toEqual([3, 2, 1].map((week) => ({ season: save.calendar.season, phase: "REGULAR_SEASON", week, day: 7 })));
  });

  it("lead with your own game, by its score", () => {
    const games = look(host, "SCHEDULE").games;
    for (const { lead, at } of papers.at(-1)!) {
      const row = games.find((g) => compareStamps(g.at, at) === 0)!;
      expect(lead).toMatchObject({ yours: true, headline: expect.stringMatching(/\S/), deck: expect.stringMatching(/\S/) });
      const [game] = lead!.games;
      expect(game!.game).toBe(row.game);
      const { home, away } = game!.result!;
      expect(row.home ? [home, away] : [away, home]).toEqual([row.result!.for, row.result!.against]);
    }
  });

  it("follow the players: the first has a page for what was in the news before the season, each man in it once (amendment 1)", () => {
    const [week, before, ...more] = papers.at(-1)!.at(-1)!.pages;
    expect([week!.label, before!.label, more]).toEqual(["Week 1", "Before the season", []]);
    expect(before!.stories.length).toBeGreaterThan(0);
    expect(before!.stories.length).toBeLessThanOrEqual(6);
    for (const later of papers.at(-1)!.slice(0, -1)) expect(later.pages.map((p) => p.label)).not.toContain("Before the season");
    const words = [...week!.stories, ...before!.stories].map((s) => new Set(s.headline.replace(/'s\b/g, "").split(/[^\p{L}'-]+/u)));
    const men = new Set(save.world.players.map((p) => p.bio.displayName.split(" ").at(-1)!));
    const named = words.flatMap((w) => [...w].filter((x) => men.has(x)));
    expect(named.length).toBeGreaterThan(0);
    expect(new Set(named).size).toBe(named.length);
    // A headline with only a last name has a line under it that says who he is.
    for (const { headline, deck = "" } of before!.stories) {
      expect(save.world.players.some((p) => headline.includes(p.bio.displayName) || deck.includes(p.bio.displayName)), headline).toBe(true);
    }
  });

  it("stay as they were printed while the season goes on", () => {
    expect(papers[1]!.slice(1)).toEqual(papers[0]);
    expect(papers[2]!.slice(1)).toEqual(papers[1]);
  });

  it("are the same after a save and a load, which keeps none of them", () => {
    expect(textOf(host)).not.toContain(papers[0]![0]!.lead!.headline);
    expect(look(loadedWith(save), "NEWS").editions).toEqual(papers.at(-1));
  });

  it("say which stories are about your team, and hold no player's rating", () => {
    const stories = papers.at(-1)!.flatMap(storiesOf);
    expect(stories.some((s) => s.yours)).toBe(true);
    expect(stories.some((s) => !s.yours)).toBe(true);
    for (const s of stories) expect(`${s.headline} ${s.deck ?? ""}`).not.toMatch(/undefined|NaN|\{|\[/);
    expectNoRatings(host, [{ kind: "VIEW", window: "NEWS" }]);
  });
});

describe("what the fans and the writers think (H15)", () => {
  const view = look(host, "PUBLIC");

  it("is nothing yet before the first game", () => {
    expect(opening.public).toMatchObject({ heard: true, opinions: [] });
  });

  it("comes in words, never as the league's own numbers", () => {
    const words: PublicMood[] = ["FURIOUS", "ANGRY", "UNHAPPY", "SPLIT", "PLEASED", "HAPPY", "THRILLED"];
    expect(view.opinions.length).toBeGreaterThan(4);
    for (const o of view.opinions) {
      expect(Object.keys(o).sort()).toEqual(["about", "audience", "causes", "mood", "moved"]);
      expect(words).toContain(o.mood);
      expect(["UP", "DOWN", "STEADY"]).toContain(o.moved);
    }
    expect(new Set(view.opinions.map((o) => o.audience))).toEqual(new Set(["FANS", "MEDIA"]));
    expectNoRatings(host, [{ kind: "VIEW", window: "PUBLIC" }]);
  });

  it("takes a writer at his word sooner than a fan", () => {
    expect([10, 20, 45, 60].map((v) => moodWord("FANS", v))).toEqual(["SPLIT", "PLEASED", "HAPPY", "THRILLED"]);
    expect([-10, -20, -45, -60].map((v) => moodWord("FANS", v))).toEqual(["SPLIT", "UNHAPPY", "ANGRY", "FURIOUS"]);
    expect([5, 10, 20, 30].map((v) => moodWord("MEDIA", v))).toEqual(["SPLIT", "PLEASED", "HAPPY", "THRILLED"]);
  });

  it("is about the team, the men who run it and the men who play for it; your own seats are yours, and nobody else's are", () => {
    const seats = view.opinions.flatMap((o) => (o.about.kind === "SEAT" ? [o.about] : []));
    expect(view.opinions.some((o) => o.about.kind === "TEAM")).toBe(true);
    expect(view.opinions.some((o) => o.about.kind === "MAN")).toBe(true);
    for (const s of seats) expect(s.you).toBe(s.seat === "HEAD_COACH" || s.seat === "GM");
    expect(seats.filter((s) => s.you).map((s) => s.name)).toEqual(seats.filter((s) => s.you).map(() => franchise.coachName));
    const theirs = look(host, "PUBLIC", { team: other });
    expect(theirs.team.team).toBe(other);
    for (const o of theirs.opinions) if (o.about.kind === "SEAT") expect(o.about.you).toBe(false);
    expect(host.handle({ kind: "VIEW", window: "PUBLIC", team: "T99" as TeamId })).toEqual({ kind: "ERROR", message: "There is no team T99 in this league." });
  });
});

describe("how you look (H16)", () => {
  const LOOK = { face: "ponytail", outfit: "suit" };
  const wear = (look: { face: string; outfit: string }): HostCommand => ({ kind: "SET", choice: { kind: "LOOK", look } });

  it("is kept with the franchise and changes nothing else in it", () => {
    const h = loadedWith(save);
    expect(look(h, "HUB").you).not.toHaveProperty("look");
    expect(ok(h.handle(wear(LOOK))).hub.you).toMatchObject({ look: LOOK });
    expect(saveOf(h)).toEqual({ ...save, campaign: { ...save.campaign, look: LOOK } });
    expect(look(h, "NEWS").editions).toEqual(papers.at(-1));
  });

  it("can be picked with a new franchise", () => {
    const h = play(0, undefined, { look: LOOK });
    expect(look(h, "HUB").you).toMatchObject({ look: LOOK });
    expect(saveOf(h).campaign).toMatchObject({ look: LOOK });
  });

  it("is a face and an outfit, not less", () => {
    const h = loadedWith(save);
    expect(h.handle(wear({ face: "", outfit: "suit" }))).toEqual({ kind: "ERROR", message: "A look is a face and an outfit." });
    expect(saveOf(h)).toEqual(save);
  });
});

describe("a franchise begun before there was a paper or anybody was heard", () => {
  it("has its papers all the same, says that nobody keeps track, and goes on so, look and all", () => {
    const h = loadedWith(before());
    expect(look(h, "NEWS").editions).toHaveLength(3);
    expect(look(h, "PUBLIC")).toMatchObject({ heard: false, opinions: [] });
    ok(h.handle({ kind: "SET", choice: { kind: "LOOK", look: { face: "beard", outfit: "leather" } } }));
    ok(h.handle({ kind: "ADVANCE" }));
    expect(look(h, "PUBLIC")).toMatchObject({ heard: false, opinions: [] });
    expect(look(h, "NEWS").editions.map((e) => e.label)).toEqual(["Week 4", "Week 3", "Week 2", "Week 1"]);
    expect(saveOf(h).campaign).toMatchObject({ look: { face: "beard", outfit: "leather" } });
  }, 60_000);
});
