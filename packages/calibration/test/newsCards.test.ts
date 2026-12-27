/**
 * THE NEWS DESK'S CARDS (ADR-100 step 3): what the paper is told of each man, all of it public.
 */
import { describe, expect, it } from "vitest";
import { teamId, type CalendarStamp, type PlayerContract, type PlayerState, type Team } from "@ff/contracts";
import { newsCards } from "../src/season/newsCards.js";
import { DEFAULT_SEASON, runRealSeason } from "../src/season/realSeason.js";

const man = (id: string, bio: object = {}): PlayerState => ({
  bio: { id, displayName: `Dale ${id}`, position: "QB", age: 30, creditedSeasons: 8, draft: { round: 1, pick: 12, year: 2018 }, ...bio },
  attributes: { values: { armStrength: 88 }, traits: new Set<string>() },
}) as unknown as PlayerState;
const deal = (player: string, kind: string, ...hits: number[]): PlayerContract => ({ player, team: "T1", kind, years: hits.map((capHit, i) => ({ season: 2026 + i, capHit })) }) as unknown as PlayerContract;
/** The season's first days, before any game. */
const CAMP: CalendarStamp = { season: DEFAULT_SEASON, phase: "TRAINING_CAMP", week: 1, day: 2 };
/** One team whose chart fills a side of the ball at every other position, so its lineup can be fielded. */
const others = Object.entries({ RB: 1, WR: 3, TE: 1, LT: 1, LG: 1, C: 1, RG: 1, RT: 1, DE: 2, DT: 1, NT: 1, OLB: 2, MLB: 1, CB: 3, FS: 1, SS: 1, K: 1, P: 1, LS: 1 })
  .map(([position, n]) => [position, Array.from({ length: n }, (_, i) => `${position}${i + 1}`)]);
const team = { id: teamId("T1"), roster: ["Ames", "Bell"], reserve: ["Cole"], depthChart: { ...Object.fromEntries(others), QB: ["Ames", "Bell"] } } as unknown as Team;

describe("the news desk's cards", () => {
  it("tell his name, age, seasons, draft, team, whether he starts and what he is paid", () => {
    const cards = newsCards({ teams: [team], players: [man("Ames"), man("Bell"), man("Cole"), man("Dorn", { draft: "UDFA", creditedSeasons: undefined })] },
      { contracts: [deal("Ames", "VETERAN", 20_000_000, 40_000_000), deal("Bell", "PRACTICE_SQUAD", 300_000)], cap: 300_000_000 });
    expect(cards).toEqual([
      { id: "Ames", name: "Dale Ames", position: "QB", age: 30, seasons: 8, draft: { round: 1, pick: 12, year: 2018 }, team: "T1", starter: true, pay: 0.1 },
      { id: "Bell", name: "Dale Bell", position: "QB", age: 30, seasons: 8, draft: { round: 1, pick: 12, year: 2018 }, team: "T1" },
      { id: "Cole", name: "Dale Cole", position: "QB", age: 30, seasons: 8, draft: { round: 1, pick: 12, year: 2018 }, team: "T1" },
      { id: "Dorn", name: "Dale Dorn", position: "QB", age: 30, seasons: 0, draft: "UDFA" },
    ]);
  });

  it("carry no rating, and leave out the college prospects and, without contracts, what anyone is paid", () => {
    const cards = newsCards({ teams: [team], players: [man("Ames"), man("Hall", { draft: "PROSPECT" })] });
    expect(cards.map((c) => c.id)).toEqual(["Ames"]);
    expect(Object.keys(cards[0]!).sort()).toEqual(["age", "draft", "id", "name", "position", "seasons", "starter", "team"]);
  });

  it("are made from the squads the season starts with, before any event", () => {
    const order: string[] = [];
    let men = 0, starters = 0;
    runRealSeason({
      seed: "news-cards", stopAfter: CAMP,
      onStart: (squads) => { order.push("start"); const cards = newsCards(squads); men = cards.length; starters = cards.filter((c) => c.starter).length; },
      onEvent: () => { if (order.at(-1) !== "event") order.push("event"); },
    });
    expect(order).toEqual(["start", "event"]);
    expect(men).toBeGreaterThan(32 * 50);
    expect(starters).toBe(32 * 26);
  });

  it("are not asked for where there are no squads", () => {
    let asked = false;
    runRealSeason({ seed: "news-cards", rosters: "flat", stopAfter: CAMP, onStart: () => { asked = true; } });
    expect(asked).toBe(false);
  });
});
