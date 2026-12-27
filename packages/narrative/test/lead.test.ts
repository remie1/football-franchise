/**
 * THE HOMETOWN LEAD (ADR-111): every flavor at its border, the deck's sentences, the field, what
 * the other headlines leave to the lead, and a desk without a hometown printing what it did.
 */
import { describe, expect, it } from "vitest";
import {
  conferenceId, createRng, divisionId, gameId, teamId,
  type FranchiseEventEnvelope, type GameKind, type GameResult, type LeagueStructure, type ScheduledGame,
} from "@ff/contracts";
import { createNewsDesk, writeNews, type Edition } from "../src/news/desk.js";
import { newsFile } from "../src/news/file.js";
import { formatEdition } from "../src/news/format.js";
import { DECKS, DECK_FACTS, leadStory, localFieldStory, toldByLead, type LeadPlan } from "../src/news/lead.js";
import { indexLeague } from "../src/news/league.js";
import { applyResults, type Records } from "../src/news/records.js";
import { seedsOf, type Seeds } from "../src/news/season.js";
import type { Candidate } from "../src/news/stories.js";
import { weeklyCandidates } from "../src/news/weekly.js";
import { WORDING, fill, linesFor, placeholders, writeHeadline, type Wording } from "../src/news/words.js";
import { EMPTY, LEAGUE, T, day, game, input, quarters, schedule, seasonEvents } from "./fixtures.js";

// The headline: A1 is the hometown, at home against A2.

/** A team's results in order, "WLW", against a team that is not in the story. */
const form = (team: string, results: string, rival = team === "A1" ? "B4" : "B3"): GameResult[] =>
  [...results].map((r, i) => game(team, r === "W" ? 30 : 10, rival, r === "W" ? 10 : 30, {}, `${team}-${i}`));
const recordsOf = (...lists: GameResult[][]): Records => applyResults(EMPTY, lists.flat());

const score = (mine: number, theirs: number, extra: Partial<GameResult> = {}) => game("A1", mine, "A2", theirs, extra, "now");
const overtime = { reason: "OVERTIME" } as const;
const periods = (home: number[], away: number[]) => ({ periods: quarters(home, away) });

interface Setup {
  week?: number;
  before?: Records;
  kind?: GameKind;
  seeds?: Seeds;
}

function plan(g: GameResult, s: Setup = {}): LeadPlan {
  const kind = s.kind ?? "REGULAR";
  const before = s.before ?? EMPTY;
  const out = leadStory({
    hometown: T.A1!, game: g, gameKind: kind, week: s.week ?? 5, before,
    after: kind === "REGULAR" ? applyResults(before, [g]) : before,
    league: LEAGUE, schedule: schedule(18), seeds: s.seeds ?? new Map(), playoffs: [g],
  });
  if (out === null) throw new Error("no lead");
  return out;
}

const flavor = (g: GameResult, s: Setup = {}) => plan(g, s).flavor;

describe("a win", () => {
  const comeback = (deficit: number) => score(24, 14, periods([0, 0, 21, 3], [deficit, 0, 0, 14 - deficit]));

  it("is plain when nothing else applies", () => {
    expect(plan(score(24, 14))).toMatchObject({ kind: "LOCAL_WIN", importance: 3, teams: ["A1", "A2"], games: ["now"] });
    expect(flavor(score(24, 14))).toBeUndefined();
  });

  it("fires each flavor at its number and not before", () => {
    expect(plan(comeback(14))).toMatchObject({ flavor: "comeback", importance: 4 });
    expect(flavor(comeback(13))).toBeUndefined();

    expect(plan(score(10, 0))).toMatchObject({ flavor: "shutout", importance: 4 });
    expect(flavor(score(10, 3))).toBeUndefined();

    expect(plan(score(20, 10), { before: recordsOf(form("A2", "WWWW")) })).toMatchObject({ flavor: "unbeaten", importance: 4 });
    expect(flavor(score(20, 10), { before: recordsOf(form("A2", "WWW")) })).toBeUndefined();
    expect(flavor(score(20, 10), { before: recordsOf(form("A2", "WWWWL")) })).toBeUndefined();

    expect(plan(score(20, 10), { before: recordsOf(form("A1", "LLWL"), form("A2", "WWLW")) })).toMatchObject({ flavor: "upset", importance: 4 });
    expect(flavor(score(20, 10), { before: recordsOf(form("A1", "LWLW"), form("A2", "WWLW")) })).toBeUndefined();
    expect(flavor(score(20, 10), { before: recordsOf(form("A1", "WLL"), form("A2", "WWW")) })).toBeUndefined();

    expect(plan(score(20, 10), { before: recordsOf(form("A1", "LL")) })).toMatchObject({ flavor: "firstWin", importance: 3 });
    expect(flavor(score(20, 10), { before: recordsOf(form("A1", "L")) })).toBeUndefined();

    expect(flavor(score(23, 17, overtime))).toBe("overtime");

    expect(flavor(score(20, 10), { before: recordsOf(form("A1", "WLLL")) })).toBe("skidEnds");
    expect(flavor(score(20, 10), { before: recordsOf(form("A1", "WLL")) })).toBeUndefined();

    expect(flavor(score(17, 10, periods([0, 7, 0, 10], [3, 0, 7, 0])))).toBe("late");
    expect(flavor(score(20, 10, periods([3, 7, 0, 10], [3, 0, 7, 0])))).toBeUndefined();

    expect(flavor(score(38, 10))).toBe("rout");
    expect(flavor(score(37, 10))).toBeUndefined();

    expect(flavor(score(20, 10), { before: recordsOf(form("A1", "WW")) })).toBe("streak");
    expect(flavor(score(20, 10), { before: recordsOf(form("A1", "LW")) })).toBeUndefined();

    expect(flavor(score(23, 20))).toBe("close");
    expect(flavor(score(24, 20))).toBeUndefined();

    expect(flavor(score(24, 14), { week: 1 })).toBe("opener");
    expect(flavor(score(24, 14), { week: 2 })).toBeUndefined();
  });

  it("takes the first flavor that applies", () => {
    const unbeatenFoe = recordsOf(form("A2", "WWWW"));
    expect(flavor(comeback(14), { before: unbeatenFoe })).toBe("comeback");
    expect(flavor(score(10, 0), { before: unbeatenFoe })).toBe("shutout");
    expect(flavor(score(20, 10), { before: recordsOf(form("A1", "LLLL"), form("A2", "WWWW")) })).toBe("unbeaten");
    expect(flavor(score(20, 10), { before: recordsOf(form("A1", "LLLL"), form("A2", "WWWL")) })).toBe("upset");
    expect(flavor(score(23, 20, overtime), { before: recordsOf(form("A1", "LL")) })).toBe("firstWin");
    expect(flavor(score(23, 20, overtime), { before: recordsOf(form("A1", "WLLL")) })).toBe("overtime");
    expect(flavor(score(17, 10, periods([0, 7, 0, 10], [3, 0, 7, 0])), { before: recordsOf(form("A1", "WLLL")) })).toBe("skidEnds");
    expect(flavor(score(38, 10, periods([0, 0, 0, 38], [3, 0, 0, 7])))).toBe("late");
    expect(flavor(score(38, 10), { before: recordsOf(form("A1", "WW")) })).toBe("rout");
    expect(flavor(score(23, 20), { before: recordsOf(form("A1", "WW")) })).toBe("streak");
    expect(flavor(score(23, 20), { week: 1 })).toBe("close");
  });

  it("carries only the facts its game has", () => {
    const facts = { team: "Anchors", teamCity: "Ashford", opponent: "Bison", score: "24-14", margin: 10, record: "1-0" };
    expect(plan(comeback(14)).facts).toEqual({ ...facts, deficit: 14 });
    expect(plan(score(24, 14)).facts).toEqual(facts);
    expect(plan(score(20, 10), { before: recordsOf(form("A1", "WW")) }).facts).toMatchObject({ record: "3-0", count: 3, countWord: "three", nth: "third" });
    expect(plan(score(20, 10), { before: recordsOf(form("A1", "WLLL")) }).facts).toMatchObject({ record: "2-3", count: 3, countWord: "three" });
  });
});

describe("a loss", () => {
  const blown = (lead: number) => score(14, 24, periods([lead, 0, 0, 14 - lead], [0, 0, 21, 3]));
  const led = score(14, 17, periods([7, 0, 7, 0], [0, 3, 0, 14]));

  it("is plain when nothing else applies", () => {
    expect(plan(score(14, 24))).toMatchObject({ kind: "LOCAL_LOSS", importance: 3, teams: ["A1", "A2"] });
    expect(flavor(score(14, 24))).toBeUndefined();
  });

  it("fires each flavor at its number and not before", () => {
    expect(plan(blown(14))).toMatchObject({ flavor: "blownLead", importance: 4 });
    expect(flavor(blown(13))).toBeUndefined();

    expect(plan(score(0, 10))).toMatchObject({ flavor: "shutout", importance: 4 });
    expect(flavor(score(3, 10))).toBeUndefined();

    expect(plan(score(14, 24), { before: recordsOf(form("A1", "WWLW"), form("A2", "LLWL")) })).toMatchObject({ flavor: "upset", importance: 4 });
    expect(flavor(score(14, 24), { before: recordsOf(form("A1", "WWLW"), form("A2", "LLWW")) })).toBeUndefined();

    expect(flavor(score(20, 23, overtime))).toBe("overtime");

    expect(flavor(score(14, 24), { before: recordsOf(form("A1", "WWW")) })).toBe("streakEnds");
    expect(flavor(score(14, 24), { before: recordsOf(form("A1", "LWW")) })).toBeUndefined();

    expect(flavor(led)).toBe("late");
    expect(flavor(score(7, 21, periods([0, 0, 7, 0], [0, 7, 0, 14])))).toBeUndefined();

    expect(flavor(score(10, 38))).toBe("rout");
    expect(flavor(score(10, 37))).toBeUndefined();

    expect(flavor(score(14, 24), { before: recordsOf(form("A1", "LL")) })).toBe("skid");
    expect(flavor(score(14, 24), { before: recordsOf(form("A1", "WL")) })).toBeUndefined();

    expect(flavor(score(20, 23))).toBe("close");
    expect(flavor(score(20, 24))).toBeUndefined();

    expect(flavor(score(14, 24), { week: 1 })).toBe("opener");
  });

  it("takes the first flavor that applies", () => {
    const better = recordsOf(form("A1", "WWWL"), form("A2", "LLLW"));
    expect(flavor(score(14, 24, { ...overtime, ...periods([14, 0, 0, 0], [0, 0, 21, 3]) }))).toBe("blownLead");
    expect(flavor(score(0, 10), { before: better })).toBe("shutout");
    expect(flavor(score(20, 23, overtime), { before: better })).toBe("upset");
    expect(flavor(score(20, 23, overtime), { before: recordsOf(form("A1", "WWW")) })).toBe("overtime");
    expect(flavor(led, { before: recordsOf(form("A1", "WWW")) })).toBe("streakEnds");
    expect(flavor(score(3, 31, periods([3, 0, 0, 0], [0, 0, 0, 31])))).toBe("late");
    expect(flavor(score(10, 38), { before: recordsOf(form("A1", "LL")) })).toBe("rout");
    expect(flavor(score(20, 23), { before: recordsOf(form("A1", "LL")) })).toBe("skid");
    expect(flavor(score(20, 23), { week: 1 })).toBe("close");
  });

  it("gives the lead it blew and the streak that ended", () => {
    expect(plan(blown(14)).facts).toMatchObject({ deficit: 14, margin: 10, score: "24-14", record: "0-1" });
    expect(plan(score(14, 24), { before: recordsOf(form("A1", "WWW")) }).facts).toMatchObject({ count: 3, nth: "third", record: "3-1" });
    expect(plan(score(14, 24), { before: recordsOf(form("A1", "LL")) }).facts).toMatchObject({ count: 3, countWord: "three" });
  });

  it("a tie says the score and the record, and no margin", () => {
    const tie = plan(score(20, 20), { before: recordsOf(form("A1", "WW")) });
    expect(tie).toMatchObject({ kind: "LOCAL_TIE", importance: 3 });
    expect(tie.facts).toEqual({ team: "Anchors", teamCity: "Ashford", opponent: "Bison", score: "20-20", record: "2-0-1" });
  });
});

const SEEDS: Seeds = new Map([["A1", 2], ["A2", 3]]);
const UPSET_SEEDS: Seeds = new Map([["A1", 3], ["A2", 2]]);
const wild = { kind: "WILD_CARD", seeds: SEEDS } as const;

describe("the playoffs", () => {
  const behind = periods([0, 0, 21, 3], [14, 0, 0, 0]);

  it("flavors a win before the conference final: comeback, overtime, upset by seed, rout", () => {
    expect(plan(score(24, 14), wild)).toMatchObject({ kind: "LOCAL_PLAYOFF_WIN", importance: 4, facts: { round: "wild-card", seed: 2 } });
    expect(flavor(score(24, 14), wild)).toBeUndefined();
    expect(flavor(score(24, 14, behind), wild)).toBe("comeback");
    expect(flavor(score(23, 20, overtime), wild)).toBe("overtime");
    expect(flavor(score(24, 14), { kind: "DIVISIONAL", seeds: UPSET_SEEDS })).toBe("upset");
    expect(flavor(score(38, 10), wild)).toBe("rout");
    expect(flavor(score(37, 10), wild)).toBeUndefined();
    expect(flavor(score(24, 14, { ...overtime, ...behind }), wild)).toBe("comeback");
    expect(flavor(score(23, 20, overtime), { kind: "WILD_CARD", seeds: UPSET_SEEDS })).toBe("overtime");
    expect(flavor(score(38, 10), { kind: "WILD_CARD", seeds: UPSET_SEEDS })).toBe("upset");
  });

  it("makes more of the conference final and the title", () => {
    expect(plan(score(24, 14), { kind: "CONFERENCE_FINAL" })).toMatchObject({ kind: "LOCAL_CONFERENCE_WIN", importance: 5, facts: { conference: "Atlantic" } });
    expect(plan(score(24, 14), { kind: "CHAMPIONSHIP" })).toMatchObject({ kind: "LOCAL_CHAMPIONS", importance: 5 });
    expect(plan(score(14, 24), { kind: "CHAMPIONSHIP" })).toMatchObject({ kind: "LOCAL_CHAMPIONSHIP_LOSS", importance: 5 });
  });

  it("flavors a loss before the championship: overtime, close, rout", () => {
    expect(plan(score(14, 24), wild)).toMatchObject({ kind: "LOCAL_PLAYOFF_LOSS", importance: 4 });
    expect(flavor(score(14, 24), wild)).toBeUndefined();
    expect(flavor(score(20, 23, overtime), wild)).toBe("overtime");
    expect(flavor(score(21, 24), { kind: "CONFERENCE_FINAL" })).toBe("close");
    expect(flavor(score(20, 24), wild)).toBeUndefined();
    expect(flavor(score(10, 38), wild)).toBe("rout");
    expect(flavor(score(10, 37), wild)).toBeUndefined();
  });
});

describe("the lines", () => {
  const plans: LeadPlan[] = [
    plan(score(24, 14)), plan(score(24, 14, periods([0, 0, 21, 3], [14, 0, 0, 0]))), plan(score(10, 0)),
    plan(score(20, 10), { before: recordsOf(form("A2", "WWWW")) }),
    plan(score(20, 10), { before: recordsOf(form("A1", "LLWL"), form("A2", "WWLW")) }),
    plan(score(20, 10), { before: recordsOf(form("A1", "LL")) }), plan(score(23, 17, overtime)),
    plan(score(20, 10), { before: recordsOf(form("A1", "WLLL")) }), plan(score(17, 10, periods([0, 7, 0, 10], [3, 0, 7, 0]))),
    plan(score(38, 10)), plan(score(20, 10), { before: recordsOf(form("A1", "WW")) }), plan(score(23, 20)), plan(score(24, 14), { week: 1 }),
    plan(score(14, 24)), plan(score(14, 24, periods([14, 0, 0, 0], [0, 0, 21, 3]))), plan(score(0, 10)),
    plan(score(14, 24), { before: recordsOf(form("A1", "WWLW"), form("A2", "LLWL")) }), plan(score(20, 23, overtime)),
    plan(score(14, 24), { before: recordsOf(form("A1", "WWW")) }), plan(score(14, 17, periods([7, 0, 7, 0], [0, 3, 0, 14]))),
    plan(score(10, 38)), plan(score(14, 24), { before: recordsOf(form("A1", "LL")) }), plan(score(20, 23)), plan(score(14, 24), { week: 1 }),
    plan(score(20, 20)),
    plan(score(24, 14), wild), plan(score(24, 14, periods([0, 0, 21, 3], [14, 0, 0, 0])), wild), plan(score(23, 20, overtime), wild),
    plan(score(24, 14), { kind: "WILD_CARD", seeds: UPSET_SEEDS }), plan(score(38, 10), wild),
    plan(score(24, 14), { kind: "CONFERENCE_FINAL", seeds: SEEDS }), plan(score(24, 14), { kind: "CHAMPIONSHIP", seeds: SEEDS }),
    plan(score(14, 24), wild), plan(score(20, 23, overtime), wild), plan(score(21, 24), wild), plan(score(10, 38), wild),
    plan(score(14, 24), { kind: "CHAMPIONSHIP", seeds: SEEDS }),
  ];
  const field = [{ conference: conferenceId("ATL"), teams: [T.A1!, T.A3!, T.A2!] }];
  const fieldPlans: Candidate[] = [T.A1!, T.A3!, T.A4!].map((t) => localFieldStory(field, EMPTY, LEAGUE, t));
  const keyOf = (c: Candidate) => (c.flavor === undefined ? c.kind : `${c.kind}.${c.flavor}`);
  const localKeys = Object.keys(WORDING.stories).filter((k) => k.startsWith("LOCAL_"));

  it("are written for every kind and flavor, and no others", () => {
    expect([...new Set([...plans, ...fieldPlans].map(keyOf))].sort()).toEqual([...localKeys].sort());
  });

  it("ask only for facts their flavor has", () => {
    for (const c of [...plans, ...fieldPlans]) {
      const lines = linesFor(c.kind, c.flavor);
      for (const line of [...lines.straight, ...lines.punchy]) expect(() => fill(line, c.facts), `${keyOf(c)}: ${line}`).not.toThrow();
    }
  });

  it("are many enough to be read every week", () => {
    const often = /^LOCAL_[A-Z_]+$|\.(rout|close|streak|skid)$/;
    for (const key of localKeys) {
      const least = often.test(key) ? 4 : 3;
      expect(WORDING.stories[key]!.straight.length, key).toBeGreaterThanOrEqual(least);
      expect(WORDING.stories[key]!.punchy.length, key).toBeGreaterThanOrEqual(least);
    }
  });

  it("have deck patterns that ask only for the facts they get", () => {
    expect(Object.keys(DECKS).sort()).toEqual(Object.keys(DECK_FACTS).sort());
    for (const [key, pattern] of Object.entries(DECKS)) {
      for (const p of placeholders(pattern)) expect(DECK_FACTS[key], `${key}: "${pattern}"`).toContain(p);
      expect(pattern).not.toMatch(/\ban? \{/i);
    }
  });
});

// The deck: a division of four, two of them in one city.

const P = ["P1", "P2", "P3", "P4"].map(teamId);
const P_STRUCTURE: LeagueStructure = {
  conferences: [{ id: conferenceId("AM"), name: "American Conference", divisions: [divisionId("AM-N")] }],
  divisions: [{ id: divisionId("AM-N"), name: "American North", conference: conferenceId("AM"), teams: P }],
};
const P_LEAGUE = indexLeague(P_STRUCTURE, [
  ["P1", "Portland", "Phantoms"], ["P2", "Dayton", "Foundry"], ["P3", "Metro City", "Empire"], ["P4", "Metro City", "Gargoyles"],
].map(([id, city, nick]) => ({ id: teamId(id!), city: city!, displayName: `${city} ${nick}` })));

const match = (home: string, homeScore: number, away: string, awayScore: number, extra: Partial<GameResult> = {}, id = "now"): GameResult => ({
  gameId: gameId(id), home: teamId(home), away: teamId(away), homeScore, awayScore,
  reason: homeScore === awayScore ? "TIE" : "REGULATION", seed: "test", ...extra,
});
/** A team's results against a team outside the division. */
const run = (team: string, results: string): GameResult[] =>
  [...results].map((r, i) => match(team, r === "W" ? 30 : 10, "X", r === "W" ? 10 : 30, {}, `${team}-${i}`));
const fixture = (week: number, home: string, away: string, neutralSite = false): ScheduledGame =>
  ({ gameId: gameId(`${week}-${away}@${home}`), season: 2027, kind: "REGULAR", at: day(week, 7), home: teamId(home), away: teamId(away), neutralSite });

interface DeckSetup {
  game?: GameResult;
  before?: GameResult[];
  ahead?: ScheduledGame[];
  kind?: GameKind;
  playoffs?: GameResult[];
}

/** P1's deck for a week 8 game, a 41-17 win over P2 unless given. */
function deck(s: DeckSetup = {}): string {
  const g = s.game ?? match("P1", 41, "P2", 17);
  const before = applyResults(new Map(), s.before ?? []);
  const kind = s.kind ?? "REGULAR";
  return leadStory({
    hometown: P[0]!, game: g, gameKind: kind, week: 8, before,
    after: kind === "REGULAR" ? applyResults(before, [g]) : before,
    league: P_LEAGUE, schedule: { season: 2027, games: s.ahead ?? [fixture(9, "P1", "P2")], byes: [] },
    seeds: new Map(), playoffs: s.playoffs ?? [g],
  })!.deck;
}

describe("the deck", () => {
  it("says the score, the standing and what comes next", () => {
    expect(deck({ before: run("P1", "WW") }))
      .toBe("Phantoms 41, Foundry 17. The Phantoms are 3-0, alone in first in the American North. Next: Dayton at home.");
    expect(deck({ before: [...run("P1", "WW"), ...run("P3", "WWW")] })).toContain("The Phantoms are 3-0, tied for first in the American North.");
  });

  it("counts the games behind one leader", () => {
    const cases: [string, string, string][] = [
      ["L", "W", "half a game"], ["WL", "WWW", "a game"], ["WL", "WWWW", "a game and a half"],
      ["LL", "WWW", "two games"], ["LL", "WWWW", "two and a half games"],
    ];
    for (const [mine, leader, games] of cases) {
      expect(deck({ before: [...run("P1", mine), ...run("P3", leader)] })).toContain(`, ${games} behind the Empire in the American North.`);
    }
  });

  it("says out of first behind several, and just behind when no games separate them", () => {
    expect(deck({ before: [...run("P1", "WL"), ...run("P3", "WWW"), ...run("P4", "WWW")] }))
      .toContain("The Phantoms are 2-1, a game out of first in the American North.");
    expect(deck({ before: [...run("P1", "LWWW"), ...run("P3", "W")] }))
      .toContain("The Phantoms are 4-1, just behind the Empire in the American North.");
    expect(deck({ before: [...run("P1", "LWWW"), ...run("P3", "W"), ...run("P4", "W")] }))
      .toContain("The Phantoms are 4-1, just out of first in the American North.");
  });

  it("names the next opponent by city, or by name when two teams share one", () => {
    const next = (...ahead: ScheduledGame[]) => deck({ ahead }).split("American North. ")[1];
    expect(next(fixture(9, "P2", "P1"))).toBe("Next: at Dayton.");
    expect(next(fixture(9, "P1", "P3"))).toBe("Next: the Empire at home.");
    expect(next(fixture(9, "P4", "P1"))).toBe("Next: at the Gargoyles.");
    expect(next(fixture(9, "P1", "P2", true))).toBe("Next: Dayton at a neutral site.");
    expect(next(fixture(10, "P2", "P1"))).toBe("Next: a week off, then at Dayton.");
    expect(next(fixture(10, "P1", "P2"))).toBe("Next: a week off, then Dayton at home.");
    expect(next(fixture(12, "P1", "P3"), fixture(9, "P2", "P1"))).toBe("Next: at Dayton.");
    expect(deck({ ahead: [fixture(11, "P1", "P2")] })).toMatch(/American North\.$/);
  });

  it("gives the finishing place once no game is left", () => {
    const finish = (...others: GameResult[]) => deck({ before: [...run("P1", "WL"), ...others], ahead: [fixture(7, "P1", "P2")] });
    expect(finish(...run("P3", "WWW"))).toBe("Phantoms 41, Foundry 17. The Phantoms finish 2-1, second in the American North.");
    expect(finish(...run("P3", "WWW"), ...run("P4", "WWL"))).toContain("finish 2-1, tied for second in the American North.");
    expect(finish()).toContain("finish 2-1, first in the American North.");
    expect(finish(...run("P3", "WWL"))).toContain("finish 2-1, tied for first in the American North.");
  });

  it("puts the winner first, the hometown first in a tie, and says overtime", () => {
    expect(deck({ game: match("P1", 27, "P2", 24, { reason: "OVERTIME" }) })).toMatch(/^Phantoms 27, Foundry 24 in overtime\. /);
    expect(deck({ game: match("P2", 27, "P1", 24, { reason: "OVERTIME" }) })).toMatch(/^Foundry 27, Phantoms 24 in overtime\. /);
    expect(deck({ game: match("P2", 20, "P1", 20) })).toMatch(/^Phantoms 20, Foundry 20\. /);
  });

  it("says what each playoff round means", () => {
    const before = run("P1", "WWWWWWWWWWWWLLLLL");
    const win = match("P1", 24, "P2", 14);
    const loss = match("P1", 14, "P2", 24);
    expect(deck({ game: win, before, kind: "WILD_CARD" })).toBe("Phantoms 24, Foundry 14. On to the divisional round.");
    expect(deck({ game: win, before, kind: "DIVISIONAL" })).toBe("Phantoms 24, Foundry 14. On to the conference final.");
    expect(deck({ game: win, before, kind: "CONFERENCE_FINAL" })).toBe("Phantoms 24, Foundry 14. The championship game is next.");
    expect(deck({ game: loss, before, kind: "WILD_CARD" })).toBe("Foundry 24, Phantoms 14. The season ends in the wild-card round. The Phantoms went 12-5.");
    expect(deck({ game: loss, before, kind: "DIVISIONAL" })).toContain("The season ends in the divisional round. The Phantoms went 12-5.");
    expect(deck({ game: loss, before, kind: "CONFERENCE_FINAL" })).toContain("The season ends in the conference final.");
    expect(deck({ game: loss, before, kind: "CHAMPIONSHIP" })).toContain("The season ends one win short. The Phantoms went 12-5.");
  });

  it("counts the champions' playoff wins, with or without a first round off", () => {
    const final = match("P1", 24, "P2", 14, {}, "final");
    const three = [match("P1", 20, "P3", 10, {}, "d"), match("P4", 10, "P1", 20, {}, "c"), final];
    expect(deck({ game: final, kind: "CHAMPIONSHIP", playoffs: [match("P2", 30, "P3", 10, {}, "x"), ...three] }))
      .toBe("Phantoms 24, Foundry 14. Champions after three playoff wins.");
    expect(deck({ game: final, kind: "CHAMPIONSHIP", playoffs: [match("P1", 20, "P2", 10, {}, "w"), ...three] }))
      .toContain("Champions after four playoff wins.");
  });
});

// The desk.

const ATL = conferenceId("ATL");
const PAC = conferenceId("PAC");
const FIELD = [{ conference: ATL, teams: [T.A1!, T.A3!, T.A2!] }, { conference: PAC, teams: [T.B1!, T.B3!, T.B2!] }];
const fieldSet: FranchiseEventEnvelope = {
  seq: 0, at: day(1, 1, "PLAYOFFS"),
  event: { type: "PLAYOFF_FIELD_SET", payload: { season: 2027, seeds: FIELD.map((c) => ({ conference: c.conference, teams: [...c.teams] })) } },
};
const completed = (g: GameResult, week: number, kind: GameKind = "REGULAR"): FranchiseEventEnvelope => ({
  seq: 0, at: day(week, 7, kind === "REGULAR" ? "REGULAR_SEASON" : "PLAYOFFS"),
  event: { type: "GAME_COMPLETED", payload: { result: g, kind } },
});
const sched = schedule(18);
const at = (hometown: string) => ({ ...input(sched), hometown: T[hometown]! });
const kinds = (e: Edition) => e.stories.map((s) => s.event.payload.kind);

describe("the field", () => {
  const records = recordsOf(form("A1", "WWL"));

  it("is a bye for the top seed, a seed for the rest and a miss for those left out", () => {
    expect(localFieldStory(FIELD, records, LEAGUE, T.A1!)).toMatchObject({
      kind: "LOCAL_FIELD", flavor: "bye", importance: 5, always: true, teams: ["A1"],
      facts: { seed: 1, record: "2-1", conference: "Atlantic" },
    });
    const second = localFieldStory(FIELD, records, LEAGUE, T.A3!);
    expect(second.facts.seed).toBe(2);
    expect(second.flavor).toBeUndefined();
    const out = localFieldStory(FIELD, records, LEAGUE, T.A4!);
    expect(out.flavor).toBe("missed");
    expect(out.facts.seed).toBeUndefined();
  });

  it("gives no bye in a field of two", () => {
    expect(localFieldStory([{ conference: ATL, teams: [T.A1!, T.A3!] }], records, LEAGUE, T.A1!).flavor).toBeUndefined();
  });

  it("stands first on the page, and leaves out the league's story that says the same", () => {
    const top = writeNews(at("A1"), [fieldSet])[0]!;
    expect(kinds(top)[0]).toBe("LOCAL_FIELD");
    expect(top.stories.filter((s) => s.event.payload.kind === "PLAYOFF_FIELD").map((s) => String(s.event.payload.teams[0]))).toEqual(["B1"]);
    const second = writeNews(at("A3"), [fieldSet])[0]!;
    expect(kinds(second)[0]).toBe("LOCAL_FIELD");
    expect(kinds(second).filter((k) => k === "PLAYOFF_FIELD")).toHaveLength(2);
    expect(second.lead).toBeUndefined();
  });
});

describe("the desk with a hometown", () => {
  const shutouts = [completed(game("A1", 42, "A2", 0, {}, "ours"), 1), completed(game("A3", 42, "A4", 0, {}, "theirs"), 1)];

  it("doesn't tell the hometown's game twice, from either side", () => {
    expect(kinds(writeNews(input(sched), shutouts)[0]!)).toEqual(["SHUTOUT", "SHUTOUT"]);
    for (const [home, kind] of [["A1", "LOCAL_WIN"], ["A2", "LOCAL_LOSS"]] as const) {
      const edition = writeNews(at(home), shutouts)[0]!;
      expect(edition.lead!.story.event.payload).toMatchObject({ kind, teams: [home, home === "A1" ? "A2" : "A1"], games: ["ours"], subjects: [] });
      expect(edition.stories.map((s) => s.event.payload.games.map(String))).toEqual([["theirs"]]);
      expect(edition.lead!.story.seq).toBe(0);
      expect(edition.stories[0]!.seq).toBe(1);
    }
  });

  it("leaves out the game's story and the hometown's own team stories, and keeps the other team's", () => {
    const story = (kind: string, teams: string[], id = "ours"): Candidate =>
      ({ kind, importance: 3, teams: teams.map(teamId), games: [gameId(id)], facts: {} });
    const told = (c: Candidate) => toldByLead(c, gameId("ours"), teamId("A1"));
    expect(told(story("ROUT", ["A2", "A1"]))).toBe(true);
    expect(told(story("CHAMPIONSHIP", ["A2", "A1"]))).toBe(true);
    expect(told(story("WIN_STREAK", ["A1"]))).toBe(true);
    expect(told(story("STREAK_SNAPPED", ["A2", "A1"]))).toBe(false);
    expect(told(story("LOSING_STREAK", ["A2"]))).toBe(false);
    expect(told(story("NEW_LEADER", ["A1"]))).toBe(false);
    expect(told(story("ROUT", ["A3", "A4"], "other"))).toBe(false);
  });

  it("prints an edition with a lead alone", () => {
    const events = [completed(game("A1", 24, "A2", 14, {}, "only"), 1)];
    expect(writeNews(input(sched), events)).toEqual([]);
    const editions = writeNews(at("A1"), events);
    expect(editions).toHaveLength(1);
    expect(editions[0]!.stories).toEqual([]);
    const lead = editions[0]!.lead!;
    expect(formatEdition(editions[0]!, () => "not asked for")).toBe(`Week 1\n  ${lead.story.event.payload.headline}\n    ${lead.deck}`);
    const file = newsFile({ seed: "news-test", season: 2027, league: LEAGUE, events, editions });
    expect(file.results.map((r) => String(r.gameId))).toEqual(["only"]);
  });

  it("opens a week again with other dice and repeats no story", () => {
    const desk = createNewsDesk(at("A3"));
    desk.take(fieldSet);
    const first = desk.finish();
    const g = game("A3", 24, "A2", 20, {}, "wc");
    desk.take(completed(g, 1, "WILD_CARD"));
    const second = desk.finish();
    expect(first.map((e) => e.label)).toEqual(["Playoff field"]);
    expect(second.map((e) => e.label)).toEqual(["Wild-card round"]);
    expect(kinds(second[0]!).filter((k) => k.endsWith("FIELD"))).toEqual([]);

    const expected = leadStory({
      hometown: T.A3!, game: g, gameKind: "WILD_CARD", week: 1, before: EMPTY, after: EMPTY,
      league: LEAGUE, schedule: sched, seeds: seedsOf(FIELD), playoffs: [g],
    })!;
    const dice = createRng("news-test", "narrative:news").fork("2027/PLAYOFFS/1/2/lead");
    const lead = second[0]!.lead!;
    expect(lead.story.event.payload.headline).toBe(writeHeadline(expected.kind, expected.facts, dice, new Set(), expected.flavor));
    expect(lead.deck).toBe("Comets 24, Bison 20. On to the divisional round.");
    expect(lead.story.seq).toBe(first[0]!.stories.length);
  });
});

describe("a whole season", () => {
  const seeds = ["lead-a", "lead-b", "lead-c"];
  const payloads = (e: Edition | undefined) => (e?.stories ?? []).map((s) => s.event.payload);
  const untitled = (e: Edition | undefined) => payloads(e).map(({ headline: _, ...story }) => story);

  it("is the same without a hometown, and elsewhere in the weeks its game had no story of its own", () => {
    let compared = 0, stories = 0;
    for (const seed of seeds) {
      const events = seasonEvents(sched, seed);
      const plain = writeNews(input(sched), events);
      const local = writeNews(at("A1"), events);
      expect(plain.every((e) => e.lead === undefined)).toBe(true);

      let before = EMPTY;
      // Word for word until the lead first tells a game the league's paper has a story on. From then on the two have
      // printed other lines, and a paper does not print a line again so soon (ADR-100 step 3): the stories stay the same.
      let parted = false;
      for (let week = 1; week <= 18; week++) {
        const results = events.flatMap((e) => (e.at.week === week && e.event.type === "GAME_COMPLETED" ? [e.event.payload.result] : []));
        const after = applyResults(before, results);
        const mine = results.find((g) => g.home === T.A1 || g.away === T.A1)!;
        const told = weeklyCandidates({ week, results, before, after, league: LEAGUE, schedule: sched })
          .some((c) => toldByLead(c, mine.gameId, T.A1!));
        before = after;
        const printed = local.find((e) => e.label === `Week ${week}`);
        expect(printed?.lead?.story.event.payload.games).toEqual([mine.gameId]);
        parted ||= told;
        if (told) continue;
        const theirs = plain.find((e) => e.label === `Week ${week}`);
        expect(untitled(printed), `${seed} week ${week}`).toEqual(untitled(theirs));
        stories++;
        if (parted) continue;
        expect(payloads(printed), `${seed} week ${week}`).toEqual(payloads(theirs));
        compared++;
      }
    }
    expect(compared).toBeGreaterThan(0);
    expect(stories).toBeGreaterThan(compared);
  });

  it("is the same twice, word for word", () => {
    const events = seasonEvents(sched, "lead-a");
    expect(writeNews(at("A1"), events)).toEqual(writeNews(at("A1"), events));
  });

  it("uses no lead line twice while the flavor has a fresh one", () => {
    // Every hometown line says which it is.
    const wording: Wording = {
      punchyShare: 0,
      stories: Object.fromEntries(Object.entries(WORDING.stories).map(([key, lines]) => [
        key, key.startsWith("LOCAL_") ? { straight: [1, 2, 3, 4].map((n) => `${key} ${n}`), punchy: [] } : lines,
      ])),
    };
    let repeatedKinds = 0;
    for (const seed of seeds) {
      const byKey = new Map<string, string[]>();
      for (const e of writeNews({ ...at("A1"), wording }, seasonEvents(sched, seed))) {
        if (e.lead === undefined) continue;
        const headline = e.lead.story.event.payload.headline;
        const key = headline.replace(/ \d$/, "");
        byKey.set(key, [...(byKey.get(key) ?? []), headline]);
      }
      for (const [key, used] of byKey) {
        expect(new Set(used.slice(0, 4)).size, key).toBe(Math.min(used.length, 4));
        if (used.length > 1) repeatedKinds++;
      }
    }
    expect(repeatedKinds).toBeGreaterThan(0);
  });
});
