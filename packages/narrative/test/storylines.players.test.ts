/**
 * THE PLAYERS' STORYLINES (ADR-100 step 3).
 *
 *  1. The book of players follows the wire: who a man plays for, whether he starts, how his deal runs,
 *     whether he is hurt, and how well he is known. It never reads his position.
 *  2. Each storyline opens, moves and ends on real events, and its headlines have every fact they need.
 *  3. How much: one of each kind a team at a time, the best-known man's; the user's team tells more men's.
 *  4. Without cards the desk is what it was before step 3.
 */
import { describe, expect, it } from "vitest";
import {
  createRng, isTruthLayerEvent, storylineId,
  type CalendarStamp, type FranchiseEvent, type GameResult, type StorylineState, type TeamId, type TradePiece,
} from "@ff/contracts";
import { createNewsDesk } from "../src/news/desk.js";
import { FAME, createPlayerBook, lastNameOf, positionWord, seasonAhead, whoTheyAre, type PlayerCard } from "../src/news/players.js";
import type { Candidate } from "../src/news/stories.js";
import { WORDING, linesFor, writeHeadline } from "../src/news/words.js";
import { BUST_OR_STEAL, COMEBACK_WEEKS, HIS_GUYS, KNOWN, LAST_RIDE_AGE, PLAYER_TEMPLATES, REVENGE, STAR } from "../src/stories/players.js";
import type { WeekContext } from "../src/stories/room.js";
import { ALL, LEAGUE, NAMES, STRUCTURE, day, game, schedule, seasonEvents } from "./fixtures.js";
import {
  A1, A2, A3, B1, SEATS, battle, cap, chart, enter, expired, fired, hired, hurt, man, named, on, paper, pid, released, retired, sid, signed, traded, without,
} from "./players.fixtures.js";

describe("the book of players", () => {
  it("follows a man's team, place and deal on the wire", () => {
    const b = createPlayerBook([man("Ames", { through: 2027 })], 2027);
    const m = b.man(pid("Ames"))!;
    b.take(cap(2028, 200_000_000), on("OFF_RESET_FA"));
    b.take(expired("Ames", A1), on("OFF_RESET_FA"));
    expect([m.team, m.starter, m.through]).toEqual([undefined, false, undefined]);
    b.take(signed("Ames", B1, { years: 3, value: 60_000_000 }), on("OFF_RESET_FA"));
    // Signed in the offseason after 2027: his deal starts in 2028; a new man is no starter until the chart says so.
    expect([m.team, m.starter, m.through]).toEqual([B1, false, 2030]);
    expect(m.pay).toBeCloseTo(0.1, 10);
    b.take(chart(B1, "OPEN_COMPETITION", "Ames"), on("TRAINING_CAMP", 1, 7, 2028));
    expect(m.starter).toBe(true);
    b.take(traded(B1, A2, "Ames"), on("REGULAR_SEASON", 3, 2, 2028));
    expect([m.team, m.starter]).toEqual([A2, false]);
    b.take(retired("Ames", A2), on("OFF_EVAL", 1, 1, 2028));
    expect([m.team, m.retired]).toEqual([undefined, true]);
  });

  it("keeps a hurt starter's place while he is covered for, and takes it when the coach does", () => {
    const b = createPlayerBook([man("Ames"), man("Bell", { starter: false })], 2027);
    const [ames, bell] = [b.man(pid("Ames"))!, b.man(pid("Bell"))!];
    b.take(hurt("Ames", 8), day(3, 7));
    b.take(chart(A1, "INJURY_COVER", "Bell", "Ames"), day(3, 7));
    expect([ames.starter, bell.starter, ames.hurt?.weeks]).toEqual([true, false, 8]);
    b.take(chart(A1, "KEPT_AFTER_INJURY", "Bell", "Ames"), day(12, 2));
    expect([ames.starter, bell.starter, ames.hurt]).toEqual([false, true, undefined]);
  });

  it("knows who stands in for a hurt starter, until he is hurt himself, sits again, has the job or leaves", () => {
    const after = (...moves: FranchiseEvent[]) => {
      const b = createPlayerBook([man("Ames"), man("Bell", { starter: false }), man("Cole", { starter: false })], 2027);
      for (const e of [hurt("Ames", 8), chart(A1, "INJURY_COVER", "Bell", "Ames"), ...moves]) b.take(e, day(3, 7));
      return ["Ames", "Bell", "Cole"].filter((id) => b.man(pid(id))!.standsIn === true);
    };
    expect(after()).toEqual(["Bell"]);
    expect(after(hurt("Bell", 3), chart(A1, "INJURY_COVER", "Cole", "Bell"))).toEqual(["Cole"]);
    expect(after(chart(A1, "STARTER_RETURNS", "Ames", "Bell"))).toEqual([]);
    expect(after(chart(A1, "KEPT_AFTER_INJURY", "Bell", "Ames"))).toEqual([]);
    expect(after(released("Bell", A1))).toEqual([]);
  });

  it("reads what a new deal pays against that season's cap, and never keeps the old one's pay", () => {
    const sign = (e: FranchiseEvent, size?: number) => { const b = createPlayerBook([man("Ames")], 2027, size); b.take(e, day(3, 2)); return b.man(pid("Ames"))!.pay; };
    expect(sign(signed("Ames", B1, { years: 2, value: 30_000_000 }), 300_000_000)).toBeCloseTo(0.05, 10);
    expect(sign(signed("Ames", B1, { years: 2, value: 30_000_000 }))).toBeUndefined();
    const minimum: FranchiseEvent = { type: "CONTRACT_SIGNED", payload: { player: pid("Ames"), team: B1, kind: "MINIMUM", years: 1 } };
    expect(sign(minimum, 300_000_000)).toBeUndefined();
  });

  it("counts his age and his years from the season his card is for", () => {
    const b = createPlayerBook([man("Ames", { age: 24, seasons: 1, draft: { round: 1, pick: 3, year: 2026 } }), man("Hall", { age: 25, seasons: 2, draft: "UDFA" })], 2027);
    const [ames, hall] = [b.man(pid("Ames"))!, b.man(pid("Hall"))!];
    expect([b.ageIn(ames, 2027), b.ageIn(ames, 2030), b.yearsIn(ames, 2027), b.yearsIn(hall, 2027), b.yearsIn(hall, 2028)]).toEqual([24, 27, 1, 2, 3]);
    expect(seasonAhead(on("REGULAR_SEASON"))).toBe(2027);
    expect(seasonAhead(on("OFF_RESET_FA"))).toBe(2028);
  });

  it("knows a man by his pay, a fresh high pick, his years and his place, never by his position", () => {
    const b = createPlayerBook([], 2027);
    const fame = (c: PlayerCard, season = 2027) => { b.meet([c], 2027); return b.fame(b.man(c.id)!, season); };
    const plain = without(man("Ames", { draft: "UDFA", seasons: 0, starter: false }), "pay");
    expect(fame(plain)).toBe(0);
    expect(fame({ ...plain, pay: 0.1 })).toBeCloseTo(FAME.pay * 10, 10);
    expect(fame({ ...plain, starter: true })).toBe(FAME.starts);
    expect(fame({ ...plain, seasons: 20 })).toBe(FAME.perSeason * FAME.seasonsMost);
    const pick = { ...plain, draft: { round: 1, pick: 1, year: 2027 } };
    expect(fame(pick)).toBe(FAME.firstPick);
    expect(fame({ ...pick, draft: { round: 1, pick: 11, year: 2027 } })).toBeCloseTo(FAME.firstPick - 10 * FAME.perPick, 10);
    // Four seasons on, where he was drafted is old news.
    expect(fame({ ...pick, seasons: 0 }, 2027 + FAME.fresh)).toBe(FAME.perSeason * FAME.fresh);
    expect(fame({ ...plain, pay: 1 })).toBe(100);
    const known = new Set((["QB", "WR", "LG", "K", "LS"] as const).map((position) => fame({ ...man("Ames"), position })));
    expect(known.size).toBe(1);
  });

  it("writes names and positions the way a paper does", () => {
    expect([lastNameOf("Marcus Hale"), lastNameOf("Devon St. Clair Jr."), lastNameOf("Pele")]).toEqual(["Hale", "St. Clair Jr.", "Pele"]);
    expect([positionWord("QB"), positionWord("LS")]).toEqual(["quarterback", "long snapper"]);
  });
});

describe("the line that says who a headline's men are (ADR-111, amendment 1)", () => {
  const book = createPlayerBook([man("Ames"), man("Bell"), man("Cole", { position: "CB" }), man("Dunn", { team: B1 }), man("Eads", { team: undefined as never })], 2027);
  const who = (headline: string, ids: string[], team?: TeamId, league = LEAGUE) => whoTheyAre(ids.map((id) => book.man(pid(id))!), headline, league, team);

  it("gives his name, his position and his team when the headline leaves one out, and nothing when it has them all", () => {
    expect(who("Season over for Ames", ["Ames"])).toBe("Wide receiver Dale Ames, Ashford Anchors");
    expect(who("The road back ends for Dale Ames", ["Ames"])).toBe("Wide receiver Dale Ames, Ashford Anchors");
    expect(who("Big loss for the Anchors: Ames is out", ["Ames"])).toBe("Wide receiver Dale Ames, Ashford Anchors");
    expect(who("Dale Ames is back on the bench in Ashford", ["Ames"])).toBe("Wide receiver Dale Ames, Ashford Anchors");
    expect(who("Ashford loses wide receiver Dale Ames for the season", ["Ames"])).toBeUndefined();
    expect(who("Wide receiver Dale Ames sits for the Anchors", ["Ames"])).toBeUndefined();
    expect(who("Fired, hired, and a winner over the Bison", [])).toBeUndefined();
  });

  it("names two men or more together, by position, by team", () => {
    expect(who("Changing of the guard: Ames over Bell", ["Ames", "Bell"])).toBe("Wide receivers Dale Ames and Dale Bell, Ashford Anchors");
    expect(who("Ames goes down, and Cole gets his shot", ["Ames", "Cole"])).toBe("Wide receiver Dale Ames and cornerback Dale Cole, Ashford Anchors");
    expect(who("Ames is gone, and the job is Dunn's", ["Ames", "Dunn"])).toBe("Wide receiver Dale Ames, Ashford Anchors; wide receiver Dale Dunn, Easton Hawks");
    expect(who("The Anchors lose Ames, Bell and Cole", ["Ames", "Bell", "Cole"])).toBe("Wide receiver Dale Ames, wide receiver Dale Bell and cornerback Dale Cole, Ashford Anchors");
  });

  it("takes the story's team for a man who is on none, and does without where there is none", () => {
    expect(who("Eads hangs it up", ["Eads"], A2)).toBe("Wide receiver Dale Eads, Bayport Bison");
    expect(who("Eads hangs it up", ["Eads"])).toBe("Wide receiver Dale Eads");
  });

  it("doesn't take a city two teams share for a team's name", () => {
    const twins = { ...LEAGUE, team: LEAGUE.team, teams: new Map([...LEAGUE.teams].map(([id, t]) => [id, id === String(A2) ? { ...t, city: "Ashford" } : t])) };
    expect(who("Ashford loses wide receiver Dale Ames", ["Ames"], undefined, twins)).toBe("Wide receiver Dale Ames, Ashford Anchors");
    expect(who("Wide receiver Dale Ames sits for the Anchors", ["Ames"], undefined, twins)).toBeUndefined();
  });

  it("stands under the players' stories of a hometown's paper, and in no other", () => {
    const cards = ALL.flatMap((team) => [man(`Late${String(team)}`, { team, seasons: 1, draft: "UDFA" }), man(`Hurt${String(team)}`, { team, position: "RT" })]);
    const write = (hometown?: TeamId) => {
      const desk = createNewsDesk({ seed: "who", structure: STRUCTURE, teams: NAMES, schedule: schedule(18), staff: SEATS, players: cards, ...(hometown === undefined ? {} : { hometown, focus: hometown }) });
      const said = ALL.flatMap((team, i) => desk.take({ seq: i, at: on("PRESEASON", 1, 2), event: hurt(`Hurt${String(team)}`, 20) }));
      return [...said, ...desk.finish()];
    };
    const [home, league] = [write(A1), write()];
    const stories = home.flatMap((e) => e.stories.map((s) => ({ headline: s.event.payload.headline, men: s.event.payload.subjects.length, who: e.who?.[s.seq] })));
    expect(stories.filter((s) => s.men > 0).length).toBeGreaterThan(1);
    for (const s of stories) {
      if (s.who === undefined) expect(s.men === 0 || (/Dale \w+/.test(s.headline) && NAMES.some((n) => s.headline.includes(n.city) || s.headline.includes(n.displayName.slice(n.city.length + 1)))), s.headline).toBe(true);
      else expect(s.who).toMatch(/^(Right tackle|Wide receiver) Dale \w+, [A-Z]/);
    }
    expect(stories.some((s) => s.who !== undefined)).toBe(true);
    expect(league.length).toBeGreaterThan(0);
    for (const e of league) expect(e).not.toHaveProperty("who");
  });
});

describe("a revenge game", () => {
  const next = [{ home: A1, away: B1 }];
  it("waits for the man a team cut, is news the week before, and ends with the game", () => {
    for (const [score, ending, straight] of [[[27, 20], "lost", "Ames"], [[20, 27], "won", "Ames"], [[20, 20], "tied", "Ames"]] as const) {
      const p = paper([man("Ames")]);
      p.week(on("PRESEASON", 3), [released("Ames", A1)]);
      p.week(day(2, 7), [signed("Ames", B1), chart(B1, "FORM", "Ames")]);
      expect(p.story("REVENGE_GAME")).toEqual(["waiting"]);
      expect(p.told).toEqual([]);
      p.week(day(6, 7), [], { next: [{ home: A2, away: A3 }] });
      expect(p.story("REVENGE_GAME")).toEqual(["waiting"]);
      p.week(day(7, 7), [], { next });
      p.week(day(8, 7), [], {}, [game("A1", score[0], "B1", score[1])]);
      expect(p.story("REVENGE_GAME")).toEqual(["waiting", "gameWeek", ending]);
      expect(p.told[0]!.facts).toMatchObject({ lastName: straight, opponent: "Anchors", team: "Hawks" });
    }
  });

  it("is told of a starter his team traded, not of a backup or a man whose deal ran out", () => {
    const p = paper([man("Ames"), man("Bell", { starter: false }), man("Cole")]);
    p.week(on("OFF_RESET_FA"), [traded(A1, B1, "Ames", "Bell"), expired("Cole", A1), signed("Cole", B1)]);
    expect(p.story("REVENGE_GAME", "Ames")).toEqual(["waiting"]);
    expect(p.story("REVENGE_GAME", "Bell")).toEqual([]);
    expect(p.story("REVENGE_GAME", "Cole")).toEqual([]);
  });

  it("is told of a starter claimed off waivers, and says nothing when he does not play for his new team", () => {
    const p = paper([man("Ames")]);
    p.week(on("PRESEASON", 3), [{ type: "WAIVER_CLAIMED", payload: { player: pid("Ames"), from: A1, to: B1 } }]);
    expect(p.story("REVENGE_GAME")).toEqual(["waiting"]);
    p.week(day(7, 7), [], { next });
    p.week(day(8, 7), [], {}, [game("A1", 20, "B1", 27)]);
    expect(p.story("REVENGE_GAME")).toEqual(["waiting", "won"]);
    expect(p.told).toEqual([]);
  });

  it("is told of a head coach his team fired, whatever his new seat", () => {
    const p = paper([]);
    p.week(on("OFF_EVAL", 2), [fired("H-A1", A1), hired("H-A1", B1, "DC")]);
    p.week(day(7, 7), [], { next });
    p.week(day(8, 7), [], {}, [game("A1", 20, "B1", 27)]);
    expect(p.story("REVENGE_GAME")).toEqual(["waiting", "coachGameWeek", "coachWon"]);
    expect(p.lines()).toEqual(["REVENGE_GAME.coachGameWeek", "REVENGE_GAME.coachWon"]);
    // A star's story, so its news is one step bigger (game week 2, a win 3).
    expect(p.told.map((c) => c.importance)).toEqual([3, 4]);
    expect(REVENGE.coachHeat).toBeGreaterThanOrEqual(STAR);
  });

  it("tells one man's story a game, the best known, and holds three men a team", () => {
    const names = ["Ames", "Bell", "Cole", "Dorn"];
    const p = paper(names.map((id, i) => man(id, { pay: 0.1 + 0.01 * i })));
    p.week(on("OFF_RESET_FA"), [traded(A1, B1, ...names)]);
    expect(p.story("REVENGE_GAME")).toHaveLength(REVENGE.waiting);
    p.week(day(7, 7), names.map((id) => chart(B1, "FORM", id)), { next });
    expect(p.lines()).toEqual(["REVENGE_GAME.gameWeek"]);
    expect(p.told[0]!.facts.lastName).toBe("Cole");
  });

  it("is forgotten after two seasons, and is off when he moves again", () => {
    const p = paper([man("Ames"), man("Bell")]);
    p.week(on("OFF_RESET_FA"), [traded(A1, B1, "Ames", "Bell")]);
    p.week(on("REGULAR_SEASON", 4, 7, 2028), [traded(B1, A3, "Bell")]);
    p.week(on("OFF_EVAL", 1, 1, 2028), [enter("OFF_EVAL")]);
    expect(p.story("REVENGE_GAME", "Ames")).toEqual(["waiting"]);
    p.week(on("OFF_EVAL", 1, 1, 2029), [enter("OFF_EVAL")]);
    expect(p.story("REVENGE_GAME", "Ames")).toEqual(["waiting", "forgotten"]);
    expect(p.story("REVENGE_GAME", "Bell")).toEqual(["waiting", "movedAgain"]);
  });
});

describe("a comeback", () => {
  it("runs from a long injury to the day he has his place back, and ends with the season", () => {
    const p = paper([man("Ames")]);
    p.week(day(3, 7), [hurt("Ames", COMEBACK_WEEKS)], { weeksLeft: 14 });
    p.week(day(10, 2), [chart(A1, "STARTER_RETURNS", "Ames", "Bell")]);
    p.week(on("OFF_EVAL", 1, 1), [enter("OFF_EVAL")]);
    expect(p.story("COMEBACK_TRAIL")).toEqual(["out", "back", "finished"]);
    expect(p.lines()).toEqual(["COMEBACK_TRAIL.out", "COMEBACK_TRAIL.back"]);
    expect(p.told[0]!.facts).toMatchObject({ countWord: "six", player: "Dale Ames" });
  });

  it("is not told of a shorter injury, a backup, or a man few know", () => {
    const p = paper([man("Ames"), man("Bell", { starter: false }), man("Cole", { pay: 0.01, seasons: 2 })]);
    p.week(day(3, 7), [hurt("Ames", COMEBACK_WEEKS - 1), hurt("Bell", 12), hurt("Cole", 12)]);
    expect(p.story("COMEBACK_TRAIL")).toEqual([]);
  });

  it("is told in the spring only when it costs him games: one that heals by opening day is no news", () => {
    const p = paper([man("Ames"), man("Bell", { team: A2 })]);
    p.week(on("OFF_ROOKIES_OTAS", 3), [hurt("Ames", 13), hurt("Bell", 14)], { weeksLeft: 31, weeksToOpening: 13 });
    expect(p.story("COMEBACK_TRAIL", "Ames")).toEqual([]);
    expect(p.story("COMEBACK_TRAIL", "Bell")).toEqual(["out"]);
  });

  it("says his season is over when it is, and picks him up again at next year's opening week", () => {
    const p = paper([man("Ames"), man("Bell", { team: A2 })]);
    p.week(day(12, 7), [hurt("Ames", 30), hurt("Bell", 30)], { weeksLeft: 5 });
    p.week(on("OFF_EVAL", 1, 1), [enter("OFF_EVAL")]);
    // Ames heals in the summer, when there is no lineup to be back in. Bell's place went to another man.
    p.week(on("OFF_SUMMER", 2, 7), [chart(A1, "STARTER_RETURNS", "Ames")]);
    expect(p.lines()).toEqual(["COMEBACK_TRAIL.lostSeason"]);
    p.week(on("TRAINING_CAMP", 1, 7, 2028), [chart(A2, "OPEN_COMPETITION", "Cole", "Bell")]);
    p.week(on("REGULAR_SEASON", 1, 7, 2028), [enter("REGULAR_SEASON")]);
    expect(p.story("COMEBACK_TRAIL", "Ames")).toEqual(["lostSeason", "back"]);
    expect(p.story("COMEBACK_TRAIL", "Bell")).toEqual(["lostSeason", "faded"]);
  });

  it("costs him the season only when his team can't play on without him, and he is back only while it does", () => {
    const field = (...teams: TeamId[]): FranchiseEvent => ({ type: "PLAYOFF_FIELD_SET", payload: { season: 2027, seeds: [{ conference: "ATL" as never, teams }] } });
    const january = (result: GameResult): FranchiseEvent => ({ type: "GAME_COMPLETED", payload: { result, kind: "WILD_CARD" } });
    const healed = [chart(A1, "STARTER_RETURNS", "Ames"), chart(A2, "STARTER_RETURNS", "Cole")];
    const winter = (score: number) => {
      const p = paper([man("Ames"), man("Cole", { team: A2 })]);
      // Out eight weeks with five to play: the winners may need him in January, the losers won't.
      p.week(day(13, 7), [hurt("Ames", 8), hurt("Cole", 8)], { weeksLeft: 5 }, [game("A1", 20, "A2", 10)]);
      p.week(day(18, 7), [field(A1, B1)]);
      p.week(on("PLAYOFFS", 1), [january(game("A1", score, "B1", 17))]);
      p.week(on("PLAYOFFS", 2), healed);
      p.week(on("OFF_EVAL", 1, 1), [enter("OFF_EVAL")]);
      p.week(on("REGULAR_SEASON", 1, 7, 2028), [enter("REGULAR_SEASON")]);
      return ["Ames", "Cole"].map((id) => p.story("COMEBACK_TRAIL", id));
    };
    expect(winter(24)).toEqual([["out", "back", "finished"], ["lostSeason", "back"]]); // Cole when the games are again
    expect(winter(3)).toEqual([["out", "back"], ["lostSeason", "back"]]); // and Ames too, knocked out before he healed
  });

  it("ends when his cover keeps the job, when his team cuts him, or when he retires", () => {
    const start = () => { const p = paper([man("Ames"), man("Bell", { starter: false })]); p.week(day(3, 7), [hurt("Ames", 8)]); return p; };
    const kept = start();
    kept.week(day(12, 2), [chart(A1, "KEPT_AFTER_INJURY", "Bell", "Ames")]);
    expect(kept.lines()).toEqual(["COMEBACK_TRAIL.out", "COMEBACK_TRAIL.lostJob"]);
    expect(kept.told[1]!.facts).toMatchObject({ lastName: "Ames", otherLast: "Bell" });
    const cut = start();
    cut.week(day(8, 2), [released("Ames", A1)]);
    expect(cut.lines()).toEqual(["COMEBACK_TRAIL.out", "COMEBACK_TRAIL.cut"]);
    const over = start();
    over.week(on("OFF_EVAL", 1, 1), [retired("Ames", A1)]);
    expect(over.lines()).toEqual(["COMEBACK_TRAIL.out", "COMEBACK_TRAIL.neverBack"]);
  });
});

describe("a contract year", () => {
  const start = (over: Partial<PlayerCard> = {}) => {
    const p = paper([man("Ames", { through: 2027, ...over }), man("Bell", { starter: false })]);
    p.week(day(1, 7), [enter("REGULAR_SEASON")]);
    return p;
  };
  it("opens on opening week for the best-known starter in the last season of his deal", () => {
    const p = paper([man("Ames", { through: 2027 }), man("Bell", { through: 2027, pay: 0.12 }), man("Cole", { through: 2028, pay: 0.2 }), man("Dorn", { through: 2027, pay: 0.2, starter: false })]);
    p.week(day(1, 7), [enter("REGULAR_SEASON")]);
    expect(p.changes.map((c) => c.payload.storyline.cast.players[0])).toEqual([pid("Bell")]);
    expect(p.lines()).toEqual(["CONTRACT_YEAR.lastYear"]);
    // No deals played (no `through`): no contract years.
    const none = paper([man("Ames")]);
    none.week(day(1, 7), [enter("REGULAR_SEASON")]);
    expect(none.story("CONTRACT_YEAR")).toEqual([]);
  });

  it("turns on an injury or the bench, once each", () => {
    const p = start();
    p.week(day(5, 7), [hurt("Ames", 4)]);
    expect(p.told[1]).toMatchObject({ kind: "CONTRACT_YEAR", flavor: "hurt" });
    p.week(day(11, 2), [chart(A1, "FORM", "Bell", "Ames")]);
    expect(p.story("CONTRACT_YEAR")).toEqual(["lastYear", "hurt", "benched"]);
    expect(p.told[2]!.facts).toMatchObject({ otherLast: "Bell" });
  });

  it("tells a long injury once: as the contract year's news, with the comeback behind it", () => {
    const p = start();
    p.week(day(5, 7), [hurt("Ames", 9)]);
    expect(p.lines()).toEqual(["CONTRACT_YEAR.lastYear", "CONTRACT_YEAR.hurt"]);
    expect(p.story("COMEBACK_TRAIL")).toEqual(["out"]);
  });

  it("ends paid, tagged, gone, traded or cut", () => {
    const spring = on("OFF_RESET_FA");
    const end = (...events: FranchiseEvent[]) => { const p = start(); p.week(spring, events); return p.told.at(-1)!; };
    expect(end(signed("Ames", A1, { kind: "EXTENSION" })).flavor).toBe("paid");
    expect(end(signed("Ames", A1, { kind: "FRANCHISE_TAG", years: 1 })).flavor).toBe("tagged");
    const walks = end(expired("Ames", A1), signed("Ames", B1));
    expect([walks.flavor, walks.facts.newTeam, walks.facts.team]).toEqual(["walks", "Hawks", "Anchors"]);
    expect(end(traded(A1, B1, "Ames")).flavor).toBe("traded");
    expect(end(released("Ames", A1)).flavor).toBe("cut");
  });

  it("waits while he looks for a deal, and is quietly over by the next opening week", () => {
    const p = start();
    p.week(on("OFF_RESET_FA"), [expired("Ames", A1)]);
    p.week(on("OFF_RESET_FA", 3), [signed("Ames", B1)]);
    expect(p.story("CONTRACT_YEAR")).toEqual(["lastYear", "unsigned", "walks"]);
    const late = start();
    late.week(on("OFF_RESET_FA"), [expired("Ames", A1)]);
    late.week(on("REGULAR_SEASON", 1, 7, 2028), [enter("REGULAR_SEASON")]);
    expect(late.story("CONTRACT_YEAR")).toEqual(["lastYear", "unsigned", "over"]);
  });
});

describe("a last ride", () => {
  const old = (id = "Ames", over: Partial<PlayerCard> = {}) => man(id, { age: LAST_RIDE_AGE, seasons: 11, ...over });
  const start = () => { const p = paper([old(), man("Bell", { starter: false })]); p.week(on("TRAINING_CAMP"), [enter("TRAINING_CAMP")]); return p; };
  it("opens at camp for the best-known old starter, and rides again at the next", () => {
    const p = paper([old(), old("Hall", { pay: 0.12, age: LAST_RIDE_AGE + 2 }), old("Cole", { age: LAST_RIDE_AGE - 2, pay: 0.2 })]);
    p.week(on("TRAINING_CAMP"), [enter("TRAINING_CAMP")]);
    expect(p.told[0]!.facts).toMatchObject({ lastName: "Hall", age: 35 });
    p.week(on("TRAINING_CAMP", 1, 7, 2028), [enter("TRAINING_CAMP")]);
    expect(p.story("LAST_RIDE", "Hall")).toEqual(["camp", "oneMore", "camp"]);
    expect(p.told[1]!.facts.age).toBe(36);
  });

  it("turns on an injury or the bench, and ends retired, cut, traded or with a new team", () => {
    const p = start();
    p.week(day(3, 7), [hurt("Ames", 5)]);
    p.week(day(9, 2), [chart(A1, "YOUTH_LOOK", "Bell", "Ames")]);
    p.week(on("OFF_EVAL", 1, 1), [retired("Ames", A1)]);
    expect(p.lines()).toEqual(["LAST_RIDE.camp", "LAST_RIDE.hurt", "LAST_RIDE.benched", "LAST_RIDE.hungItUp"]);
    const end = (...events: FranchiseEvent[]) => { const q = start(); q.week(on("OFF_RESET_FA"), events); return q.told.at(-1)!.flavor; };
    expect(end(released("Ames", A1))).toBe("cut");
    expect(end(traded(A1, B1, "Ames"))).toBe("traded");
    expect(end(expired("Ames", A1), signed("Ames", B1))).toBe("newTeam");
  });
});

describe("a position battle", () => {
  const start = () => { const p = paper([man("Ames"), man("Bell", { starter: false })]); p.week(on("TRAINING_CAMP"), [battle(A1, "Ames", "Bell")]); return p; };
  it("opens on the coach's word and ends when he names his man", () => {
    const held = start();
    held.week(on("PRESEASON", 3), [named(A1, "Ames")]);
    expect(held.lines()).toEqual(["POSITION_BATTLE.open", "POSITION_BATTLE.held"]);
    expect(held.told[1]!.facts).toMatchObject({ lastName: "Ames", otherLast: "Bell" });
    const taken = start();
    taken.week(on("PRESEASON", 3), [chart(A1, "OPEN_COMPETITION", "Bell", "Ames"), named(A1, "Bell")]);
    expect(taken.lines()).toEqual(["POSITION_BATTLE.open", "POSITION_BATTLE.taken"]);
    expect(taken.told[1]!.facts).toMatchObject({ lastName: "Bell", otherLast: "Ames" });
  });

  it("is off when one of the two leaves, and tells the best-known battle of a team's", () => {
    const p = start();
    p.week(on("PRESEASON", 2), [released("Bell", A1)]);
    expect(p.story("POSITION_BATTLE")).toEqual(["open", "off"]);
    const two = paper([man("Ames"), man("Bell", { starter: false }), man("Cole", { position: "CB", pay: 0.15 }), man("Dorn", { position: "CB", starter: false })]);
    two.week(on("TRAINING_CAMP"), [battle(A1, "Ames", "Bell"), battle(A1, "Cole", "Dorn", "CB")]);
    expect(two.told.map((c) => c.facts.lastName)).toEqual(["Cole"]);
    // Another position's answer is not this battle's.
    two.week(on("PRESEASON", 3), [named(A1, "Bell")]);
    expect(two.story("POSITION_BATTLE")).toEqual(["open"]);
  });
});

describe("a bust or a steal", () => {
  const steal = (over: Partial<PlayerCard> = {}) => without(man("Ames", { age: 23, seasons: 1, draft: { round: 6, pick: 190, year: 2026 }, ...over }), "pay");
  const bust = (over: Partial<PlayerCard> = {}) => man("Hall", { age: 23, seasons: 2, draft: { round: 1, pick: 4, year: 2025 }, pay: 0.03, starter: false, ...over });
  const open = (card: PlayerCard, ...more: PlayerCard[]) => { const p = paper([card, ...more]); p.week(day(1, 7), [enter("REGULAR_SEASON")]); return p; };

  it("calls a late pick or an undrafted man who starts early a steal, the less likely the louder", () => {
    expect(open(steal()).lines()).toEqual(["BUST_OR_STEAL.steal"]);
    expect(open(steal({ draft: "UDFA" })).lines()).toEqual(["BUST_OR_STEAL.undrafted"]);
    expect(open(steal({ draft: { round: 4, pick: 120, year: 2026 } })).lines()).toEqual([]);
    expect(open(steal({ draft: { round: 6, pick: 190, year: 2027 - BUST_OR_STEAL.stealSeasons } })).lines()).toEqual([]);
    expect(open(steal({ starter: false })).lines()).toEqual([]);
    const both = open(steal(), without(man("Bell", { draft: "UDFA", seasons: 0 }), "pay"));
    expect(both.told.map((c) => c.facts.lastName)).toEqual(["Bell"]);
  });

  it("calls a top pick who does not start in his third season a bust, unless he is hurt", () => {
    expect(open(bust()).lines()).toEqual(["BUST_OR_STEAL.bust"]);
    expect(open(bust({ draft: { round: 1, pick: BUST_OR_STEAL.topPick + 1, year: 2025 } })).lines()).toEqual([]);
    expect(open(bust({ draft: { round: 1, pick: 4, year: 2026 } })).lines()).toEqual([]);
    const p = paper([bust({ starter: true })]);
    p.week(on("PRESEASON", 3), [hurt("Hall", 20), chart(A1, "FORM", "Bell", "Hall")]);
    p.week(day(1, 7), [enter("REGULAR_SEASON")]);
    expect(p.story("BUST_OR_STEAL")).toEqual([]);
  });

  it("follows a bust to a job at last, his release, or a fresh start", () => {
    const end = (...events: FranchiseEvent[]) => { const p = open(bust()); p.week(day(5, 2), events); return p.told.at(-1)!.flavor; };
    expect(end(chart(A1, "FORM", "Hall", "Bell"))).toBe("turnsItAround");
    expect(end(released("Hall", A1))).toBe("cutLoose");
    expect(end(traded(A1, B1, "Hall"))).toBe("freshStart");
  });

  it("follows a steal to his money or the bench, and lets him be once he has proved it", () => {
    const end = (...events: FranchiseEvent[]) => { const p = open(steal()); p.week(day(5, 2), events); return p.told.at(-1)!.flavor; };
    expect(end(signed("Ames", A1, { kind: "EXTENSION" }))).toBe("paid");
    expect(end(chart(A1, "FORM", "Bell", "Ames"))).toBe("storyOver");
    const p = open(steal());
    p.week(on("REGULAR_SEASON", 1, 7, 2029), [enter("REGULAR_SEASON")]);
    expect(p.story("BUST_OR_STEAL")).toEqual(["steal", "proven"]);
  });

  it("finds a steal who wins his job in the season", () => {
    const p = open(steal({ starter: false }), man("Bell"));
    expect(p.told).toEqual([]);
    p.week(day(6, 2), [chart(A1, "FORM", "Ames", "Bell")]);
    expect(p.lines()).toEqual(["BUST_OR_STEAL.steal"]);
    // A man who only covers for a hurt starter has not won it.
    const q = open(steal({ starter: false }), man("Bell"));
    q.week(day(6, 2), [hurt("Bell", 3), chart(A1, "INJURY_COVER", "Ames", "Bell")]);
    expect(q.story("BUST_OR_STEAL")).toEqual([]);
  });
});

describe("a general manager's guy", () => {
  const spring = on("OFF_RESET_FA");
  const start = () => {
    const p = paper([man("Ames", { team: A2 }), man("Bell")]);
    p.week(spring, [cap(2028), expired("Ames", A2), signed("Ames", A1, { years: 3, value: 90_000_000 })]);
    return p;
  };
  it("is the new man a GM paid the most for", () => {
    const p = start();
    expect(p.lines()).toEqual(["HIS_GUYS.arrival"]);
    expect(p.changes[0]!.payload.storyline.cast).toEqual({ teams: [A1], staff: [sid("G-A1")], players: [pid("Ames")] });
    // His own man kept, or a cheap one, is no bet.
    const q = paper([man("Ames"), man("Cole", { team: A2 })]);
    q.week(spring, [cap(2028), signed("Ames", A1, { years: 3, value: 90_000_000 }), expired("Cole", A2), signed("Cole", A1, { years: 2, value: 2 * (HIS_GUYS.pay - 0.001) * 300_000_000 })]);
    expect(q.story("HIS_GUYS")).toEqual([]);
  });

  it("is the man he traded up for in the draft", () => {
    const up: FranchiseEvent = { type: "TRADE_EXECUTED", payload: { teams: [A1, B1], pieces: [
      { kind: "PICK", from: B1, to: A1, round: 1, season: 2028, original: B1 }, { kind: "PICK", from: A1, to: B1, round: 1, season: 2028, original: A1 }, { kind: "PICK", from: A1, to: B1, round: 3, season: 2028, original: A1 },
    ] as unknown as TradePiece[] } };
    const pick = (team: TeamId, id: string): FranchiseEvent => ({ type: "DRAFT_PICK_MADE", payload: { team, player: pid(id), round: 1, pick: 8, overall: 8 } });
    const rookie = (id: string) => without(man(id, { age: 21, seasons: 0, draft: { round: 1, pick: 8, year: 2028 }, starter: false }), "team", "pay");
    const p = paper([rookie("Ames"), rookie("Bell")]);
    p.week(on("OFF_DRAFT", 1, 7), [enter("OFF_DRAFT"), up, pick(A1, "Ames"), pick(B1, "Bell")]);
    expect(p.lines()).toEqual(["HIS_GUYS.tradedUp"]);
    expect(p.told[0]!.facts).toMatchObject({ lastName: "Ames", teamCity: "Ashford" });
  });

  it("is a hit, a miss, traded away, or nobody's once the GM is gone", () => {
    const opening = on("REGULAR_SEASON", 1, 7, 2028 + HIS_GUYS.seasons);
    const hit = start();
    hit.week(day(1, 7), [chart(A1, "OPEN_COMPETITION", "Ames", "Bell")]);
    hit.week(opening, [enter("REGULAR_SEASON")]);
    expect(hit.story("HIS_GUYS")).toEqual(["arrival", "hit"]);
    const quiet = start();
    quiet.week(opening, [enter("REGULAR_SEASON")]);
    expect(quiet.story("HIS_GUYS")).toEqual(["arrival", "quietMiss"]);
    const end = (...events: FranchiseEvent[]) => { const p = start(); p.week(day(5, 7), events); return p.story("HIS_GUYS").at(-1); };
    expect(end(hurt("Ames", 5))).toBe("arrival"); // no starter yet: nothing is lost
    expect(end(released("Ames", A1))).toBe("miss");
    expect(end(traded(A1, B1, "Ames"))).toBe("movedOn");
    expect(end(fired("G-A1", A1))).toBe("gone");
    const sat = start();
    sat.week(on("TRAINING_CAMP", 1, 7, 2028), [chart(A1, "OPEN_COMPETITION", "Ames", "Bell")]);
    sat.week(on("REGULAR_SEASON", 4, 7, 2028), [hurt("Ames", 5)]);
    sat.week(on("REGULAR_SEASON", 11, 2, 2028), [chart(A1, "FORM", "Bell", "Ames")]);
    expect(sat.story("HIS_GUYS")).toEqual(["arrival", "hurt", "benched"]);
  });
});

describe("how much of it", () => {
  it("tells the user's team's lesser men, and only well-known men elsewhere", () => {
    const lesser = (id: string, team: TeamId) => man(id, { team, pay: 0.02, seasons: 2, through: 2027 });
    const p = paper([lesser("Ames", A1), lesser("Bell", A2)], { focus: A1 });
    const fame = p.book.fame(p.book.man(pid("Ames"))!, 2027);
    expect(fame).toBeGreaterThanOrEqual(KNOWN.focus);
    expect(fame).toBeLessThan(KNOWN.other);
    p.week(day(1, 7), [enter("REGULAR_SEASON")]);
    expect(p.story("CONTRACT_YEAR", "Ames")).toEqual(["lastYear"]);
    expect(p.story("CONTRACT_YEAR", "Bell")).toEqual([]);
  });

  it("holds one of each kind a team, the first come", () => {
    const p = paper([man("Ames"), man("Bell", { pay: 0.2 })]);
    p.week(day(2, 7), [hurt("Ames", 9)]);
    p.week(day(3, 7), [hurt("Bell", 9)]);
    expect(p.story("COMEBACK_TRAIL")).toEqual(["out"]);
  });

  it("but every long injury of the user's own team, each man's once, and of any starter there", () => {
    const nobody = { seasons: 0, draft: { round: 6, pick: 190, year: 2027 } } as const;
    const p = paper([man("Ames"), without(man("Bell", nobody), "pay"), man("Cole", { team: B1 }), man("Dunn", { team: B1 })], { focus: A1 });
    expect(p.book.fame(p.book.man(pid("Bell"))!, 2027)).toBeLessThan(KNOWN.focus);
    p.week(day(2, 7), [hurt("Ames", 9), hurt("Cole", 9)]);
    p.week(day(3, 7), [hurt("Bell", 9), hurt("Dunn", 9), hurt("Ames", 12)]);
    expect(["Ames", "Bell", "Cole", "Dunn"].map((id) => p.story("COMEBACK_TRAIL", id))).toEqual([["out"], ["out"], ["out"], []]);
    p.week(day(12, 7), [chart(A1, "STARTER_RETURNS", "Bell")]);
    expect([p.story("COMEBACK_TRAIL", "Ames"), p.story("COMEBACK_TRAIL", "Bell")]).toEqual([["out"], ["out", "back"]]);
  });

  it("knows every starter of the user's team: a battle for his place is told, whoever he is", () => {
    const nobody = { seasons: 0, draft: { round: 6, pick: 190, year: 2027 } } as const;
    const battles = (focus: TeamId) => {
      const p = paper([without(man("Ames", nobody), "pay"), without(man("Bell", { ...nobody, starter: false }), "pay")], { focus });
      p.week(on("TRAINING_CAMP"), [battle(A1, "Ames", "Bell")]);
      return p.story("POSITION_BATTLE");
    };
    expect([battles(A1), battles(B1)]).toEqual([["open"], []]);
  });

  it("gives the men the user's team loses a place of their own in the paper, one headline for all of a week's", () => {
    const steal = without(man("Dunn", { seasons: 0, draft: "UDFA" }), "pay");
    const losses = (focus?: TeamId) => {
      const p = paper([man("Ames"), man("Bell", { pay: 0.05 }), man("Cole", { age: 35, pay: 0.2 }), steal], focus === undefined ? {} : { focus });
      p.week(on("TRAINING_CAMP"), [enter("TRAINING_CAMP")]);
      return [
        p.week(day(1, 7), [enter("REGULAR_SEASON"), hurt("Bell", 9)]), // beside a storyline of the same team's
        p.week(day(3, 7), [hurt("Ames", 8), hurt("Cole", 30)]),
        p.week(day(4, 7), []),
      ].map((w) => ({ arcs: w.headlines.map((c) => `${c.kind}.${c.flavor}`), own: w.stories.map((c) => [`${c.kind}.${c.flavor}`, c.always, c.players, c.facts["names"]]) }));
    };
    expect(losses(A1)).toEqual([
      { arcs: ["BUST_OR_STEAL.undrafted"], own: [["COMEBACK_TRAIL.out", true, [pid("Bell")], undefined]] },
      { arcs: [], own: [["COMEBACK_TRAIL.several", true, [pid("Cole"), pid("Ames")], "Cole and Ames"]] },
      { arcs: [], own: [] },
    ]);
    // For everybody else's paper a loss is a storyline like any other, one a week.
    expect(losses(B1).map((w) => [w.arcs.length, w.own])).toEqual([[1, []], [1, []], [0, []]]);
  });

  it("writes two of one name out in full", () => {
    const p = paper([man("Ames"), man("Bell", { name: "Troy Ames", pay: 0.05 })], { focus: A1 });
    expect(p.week(day(3, 7), [hurt("Ames", 8), hurt("Bell", 8)]).stories[0]!.facts).toMatchObject({ names: "Dale Ames and Troy Ames", count: 2, countWord: "two" });
  });

  it("counts a man who stands in for a starter among the user's team's, and nobody else's", () => {
    const second = (focus: TeamId) => {
      const p = paper([man("Ames"), man("Bell", { starter: false })], { focus });
      p.week(day(2, 7), [hurt("Ames", 5), chart(A1, "INJURY_COVER", "Bell", "Ames")]);
      p.week(day(4, 7), [hurt("Bell", 9)]);
      return p.story("COMEBACK_TRAIL");
    };
    expect([second(A1), second(B1)]).toEqual([["out"], []]);
  });

  it("puts a man in one headline a week, told from the user's team's side when it is one of his", () => {
    /** Ames leaves A2 at the end of his deal for A1's big offer: one team's arrival, the other's loss. */
    const kinds = (focus?: TeamId) => {
      const p = paper([man("Ames", { team: A2, through: 2027 }), man("Bell", { team: B1, through: 2027 })], focus === undefined ? {} : { focus });
      p.week(day(1, 7), [enter("REGULAR_SEASON")]);
      const out = p.week(on("OFF_RESET_FA"), [cap(2028), expired("Ames", A2), signed("Ames", A1, { years: 3, value: 90_000_000 }), signed("Bell", B1, { years: 3, value: 60_000_000 })]);
      expect(p.story("HIS_GUYS")).toEqual(["arrival"]);
      expect(p.story("CONTRACT_YEAR", "Ames").at(-1)).toBe("walks");
      return [...out.headlines, ...out.more].map((c) => [c.kind, String(c.players![0])]).sort();
    };
    expect(kinds()).toEqual([["CONTRACT_YEAR", "Bell"], ["HIS_GUYS", "Ames"]]);
    expect(kinds(A1)).toEqual([["CONTRACT_YEAR", "Bell"], ["HIS_GUYS", "Ames"]]);
    expect(kinds(A2)).toEqual([["CONTRACT_YEAR", "Ames"], ["CONTRACT_YEAR", "Bell"]]);
  });

  it("makes a revenge game a big one, which counts double", () => {
    const p = paper([]);
    p.week(on("OFF_EVAL", 2, 7, 2025), [fired("H-A1", A1), hired("H-A1", B1), hired("H-new", A1)]);
    p.week(day(7, 7), [], { next: [{ home: A1, away: B1 }] });
    // One loss in his second season is 10 heat, a big one 20; by a rout it is the last straw too (35: whispers).
    p.week(day(8, 7), [], {}, [game("A1", 3, "B1", 38)]);
    expect(p.changes.filter((c) => c.payload.storyline.template === "COACH_HOT_SEAT").map((c) => c.payload.storyline.stage)).toEqual(["whispers"]);
  });
});

describe("the headlines", () => {
  /** Every flavor of every kind, told by the tests above, with the facts its story gives it. */
  it("has lines for each stage and ending that is news, and only for those", () => {
    for (const template of PLAYER_TEMPLATES) {
      expect(linesFor(template).straight.length, template).toBeGreaterThan(0);
    }
    const flavors = Object.keys(WORDING.stories).filter((k) => (PLAYER_TEMPLATES as readonly string[]).includes(k.split(".")[0]!) && k.includes("."));
    expect(flavors).toHaveLength(51);
  });

  it("can be written from the facts the story sends, whichever line is drawn", () => {
    const seen = new Set<string>();
    const rng = createRng("lines", "test:lines");
    const write = (list: readonly Candidate[]) => {
      for (const c of list) {
        const key = `${c.kind}.${c.flavor ?? ""}`;
        const lines = linesFor(c.kind, c.flavor);
        for (let i = 0; i < 12 * (lines.straight.length + lines.punchy.length); i++) expect(writeHeadline(c.kind, c.facts, rng, new Set(), c.flavor), key).not.toMatch(/undefined|\{/);
        seen.add(key);
      }
    };
    for (const p of everyStory()) write(p.told);
    const flavors = Object.keys(WORDING.stories).filter((k) => (PLAYER_TEMPLATES as readonly string[]).includes(k.split(".")[0]!) && k.includes("."));
    expect(flavors.filter((k) => !seen.has(k))).toEqual([]);
  });
});

/** Every storyline taken to each stage and ending that is news, once. */
function everyStory() {
  const out: ReturnType<typeof paper>[] = [];
  const play = (cards: PlayerCard[], ...weeks: [CalendarStamp, FranchiseEvent[], WeekContext?, GameResult[]?][]) => {
    const p = paper(cards);
    for (const [at, events, context, results] of weeks) p.week(at, events, context, results);
    out.push(p);
  };
  const spring = on("OFF_RESET_FA"), opening: [CalendarStamp, FranchiseEvent[]] = [day(1, 7), [enter("REGULAR_SEASON")]];
  const next = { next: [{ home: A1, away: B1 }] };
  const two = [man("Ames"), man("Bell", { starter: false })];
  for (const [a, b] of [[27, 20], [20, 27], [20, 20]] as const) {
    play([man("Ames")], [spring, [traded(A1, B1, "Ames")]], [day(7, 7), [chart(B1, "FORM", "Ames")], next], [day(8, 7), [], {}, [game("A1", a, "B1", b)]]);
    play([], [on("OFF_EVAL", 2), [fired("H-A1", A1), hired("H-A1", B1)]], [day(7, 7), [], next], [day(8, 7), [], {}, [game("A1", a, "B1", b)]]);
  }
  const out8: [CalendarStamp, FranchiseEvent[]] = [day(3, 7), [hurt("Ames", 8)]];
  play(two, out8, [day(12, 2), [chart(A1, "STARTER_RETURNS", "Ames", "Bell")]]);
  play(two, out8, [day(12, 2), [chart(A1, "KEPT_AFTER_INJURY", "Bell", "Ames")]]);
  play(two, out8, [day(12, 2), [released("Ames", A1)]]);
  play(two, [day(12, 7), [hurt("Ames", 30)], { weeksLeft: 5 }], [on("OFF_EVAL"), [retired("Ames", A1)]]);
  const due = [man("Ames", { through: 2027 }), man("Bell", { starter: false })];
  play(due, opening, [day(5, 7), [hurt("Ames", 5)]], [day(9, 7), [chart(A1, "FORM", "Bell", "Ames")]], [spring, [signed("Ames", A1, { kind: "EXTENSION" })]]);
  play(due, opening, [day(9, 7), [chart(A1, "FORM", "Bell", "Ames")]], [spring, [signed("Ames", A1, { kind: "FRANCHISE_TAG" })]]);
  play(due, opening, [spring, [expired("Ames", A1), signed("Ames", B1)]]);
  play(due, opening, [day(12, 7), [hurt("Ames", 30)], { weeksLeft: 5 }]);
  play(due, opening, [spring, [traded(A1, B1, "Ames")]]);
  play(due, opening, [spring, [released("Ames", A1)]]);
  const old = [man("Ames", { age: 35 }), man("Bell", { starter: false })];
  const camp: [CalendarStamp, FranchiseEvent[]] = [on("TRAINING_CAMP"), [enter("TRAINING_CAMP")]];
  play(old, camp, [day(5, 7), [hurt("Ames", 5)]], [day(9, 7), [chart(A1, "FORM", "Bell", "Ames")]], [on("OFF_EVAL"), [retired("Ames", A1)]]);
  play(old, camp, [spring, [released("Ames", A1)]]);
  play(old, camp, [day(12, 7), [hurt("Ames", 30)], { weeksLeft: 5 }]);
  play(old, camp, [spring, [traded(A1, B1, "Ames")]]);
  play(old, camp, [spring, [expired("Ames", A1), signed("Ames", B1)]]);
  for (const id of ["Ames", "Bell"]) play(two, [on("TRAINING_CAMP"), [battle(A1, "Ames", "Bell")]], [on("PRESEASON", 3), [named(A1, id)]]);
  const late = without(man("Ames", { seasons: 1, draft: { round: 6, pick: 190, year: 2026 } }), "pay"), none = { ...late, draft: "UDFA" as const };
  play([late], opening, [day(5, 7), [signed("Ames", A1, { kind: "EXTENSION" })]]);
  play([none, man("Bell", { starter: false })], opening, [day(5, 7), [chart(A1, "FORM", "Bell", "Ames")]]);
  const top = [man("Ames", { seasons: 2, draft: { round: 1, pick: 4, year: 2025 }, starter: false, pay: 0.03 })];
  play(top, opening, [day(5, 7), [chart(A1, "FORM", "Ames")]]);
  play(top, opening, [day(5, 7), [released("Ames", A1)]]);
  play(top, opening, [day(5, 7), [traded(A1, B1, "Ames")]]);
  const bet: [CalendarStamp, FranchiseEvent[]] = [spring, [cap(2028), expired("Ames", A2), signed("Ames", A1, { years: 3, value: 90_000_000 })]];
  const his = [man("Ames", { team: A2 }), man("Bell", { starter: false })];
  play(his, bet, [on("TRAINING_CAMP", 1, 7, 2028), [chart(A1, "OPEN_COMPETITION", "Ames", "Bell")]], [on("REGULAR_SEASON", 4, 7, 2028), [hurt("Ames", 5)]], [on("REGULAR_SEASON", 11, 7, 2028), [chart(A1, "FORM", "Bell", "Ames")]], [on("OFF_RESET_FA", 1, 7, 2028), [released("Ames", A1)]]);
  play(his, bet, [day(5, 7), [signed("Ames", A1, { kind: "EXTENSION" })]]);
  play(his, bet, [on("REGULAR_SEASON", 12, 7, 2028), [chart(A1, "FORM", "Ames", "Bell"), hurt("Ames", 30)], { weeksLeft: 5 }]);
  play(his, bet, [day(5, 7), [traded(A1, B1, "Ames")]]);
  const pieces = [{ kind: "PICK", from: B1, to: A1, round: 1 }, { kind: "PICK", from: A1, to: B1, round: 1 }, { kind: "PICK", from: A1, to: B1, round: 3 }] as unknown as TradePiece[];
  const both = paper([man("Ames"), man("Bell")], { focus: A1 });
  both.told.push(...both.week(day(3, 7), [hurt("Ames", 9), hurt("Bell", 9)]).stories);
  out.push(both);
  play([without(man("Ames", { starter: false }), "team")], [on("OFF_DRAFT"), [enter("OFF_DRAFT"), { type: "TRADE_EXECUTED", payload: { teams: [A1, B1], pieces } }, { type: "DRAFT_PICK_MADE", payload: { team: A1, player: pid("Ames"), round: 1, pick: 8 } }]]);
  return out;
}

describe("the desk", () => {
  const sched = schedule(6);
  const cards = ALL.flatMap((team) => ["x", "y"].map((k, i) => man(`${String(team)}${k}`, { team, through: 2027 + i, pay: 0.08 })));
  const stream = seasonEvents(sched, "s");
  const at = (e: { at: CalendarStamp }, week: number) => e.at.week === week;
  const read = (players?: PlayerCard[], extra: FranchiseEvent[] = []) => {
    const desk = createNewsDesk({ seed: "s", structure: STRUCTURE, teams: NAMES, schedule: sched, staff: SEATS, ...(players === undefined ? {} : { players }) });
    let seq = 10_000, sent = false;
    const editions = stream.flatMap((e) => {
      const out = desk.take(e);
      if (!sent && at(e, 1)) { sent = true; for (const event of extra) out.push(...desk.take({ seq: seq++, at: e.at, event })); }
      return out;
    });
    editions.push(...desk.finish());
    return { editions, changes: desk.storylineChanges() };
  };

  it("names the man in the story's subjects, and makes no player news without cards", () => {
    const opening = [enter("REGULAR_SEASON")];
    const stories = read(cards, opening).editions.flatMap((e) => e.stories.map((s) => s.event.payload));
    const about = stories.filter((s) => s.kind === "CONTRACT_YEAR");
    expect(about.length).toBeGreaterThan(0);
    for (const s of about) expect(s.subjects).toHaveLength(1);
    const plain = read(undefined, opening);
    expect(plain.changes.filter((c) => (PLAYER_TEMPLATES as readonly string[]).includes(c.event.payload.storyline.template))).toEqual([]);
    expect(plain.editions.flatMap((e) => e.stories.map((s) => s.event.payload.subjects)).flat()).toEqual([]);
  });

  it("prints a paper for a week without games when the followed team loses a man, by its own name", () => {
    const paperOf = (focus?: TeamId) => {
      const desk = createNewsDesk({ seed: "s", structure: STRUCTURE, teams: NAMES, schedule: sched, staff: SEATS, players: cards, ...(focus === undefined ? {} : { focus }) });
      desk.take({ seq: 1, at: on("TRAINING_CAMP", 2, 3), event: hurt("A1x", 20) });
      return desk.finish().map((e) => [e.label, e.stories.map((x) => [x.event.payload.kind, x.event.payload.subjects])]);
    };
    expect(paperOf(A1)).toEqual([["Around the league", [["COMEBACK_TRAIL", [pid("A1x")]]]]]);
    expect(paperOf()).toEqual(paperOf(A1));
  });

  it("writes the same news from the same input, word for word, and never reads the truth layer", () => {
    const opening = [enter("REGULAR_SEASON"), hurt("A1x", 9)];
    expect(read(cards, opening)).toEqual(read(cards, opening));
    expect(opening.some(isTruthLayerEvent)).toBe(false);
  });
});

it("a storyline kept in a save carries on", () => {
  const kept: StorylineState = {
    id: storylineId("LAST_RIDE/A1/Ames/2027-TRAINING_CAMP-1"), template: "LAST_RIDE", cast: { teams: [A1], staff: [], players: [pid("Ames")] },
    stage: "camp", heat: 80, opened: on("TRAINING_CAMP"), changed: on("TRAINING_CAMP"),
  };
  const p = paper([man("Ames", { age: 35 })], { storylines: [kept] });
  p.week(on("OFF_EVAL"), [retired("Ames", A1)]);
  expect(p.told[0]).toMatchObject({ kind: "LAST_RIDE", flavor: "hungItUp", importance: 4 });
});
