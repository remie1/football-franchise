/**
 * ADR-105 §4.1 (build step 2's second half; contracts B6): a holdout who goes on into the season, with
 * `personality: { holdouts: true }` (camp's own stances: `personality.stances.test.ts`):
 *  1. the real rules' sizes: the bonus a team may take back as the season's weeks pass, his price coming down;
 *  2. the chances move as §4.1 says: going on less likely the more the season costs him and the less he is needed,
 *     and for a tagged man; giving in more likely as the pay adds up and the season's middle nears;
 *  3. the step on its days: camp's last day (off the 53, on the reserve list as a man who did not report, his costs
 *     read off his deal), each week's end (his team extends him, shops him until the trade deadline or waits; he may
 *     give in, with the fines, the bonus and the pay he gave up), a trade, the tag's deadline, the season's last
 *     week, the season's end (his deal's year served, everyone back on the roster), and quiet days;
 *  4. the list: who is on it and who has reported, his weeks (away while he holds out, practicing once he has
 *     reported), and his credited season, earned from the games he was back for;
 *  5. the room hears him as a man out hurt a long time, and the fans' and media's watch list each week;
 *  6. in the season's walk: a week's practice, then back on the 53, whose weakest spare man makes room when it is
 *     full; stopped with a man away and carried on through a save gives the straight walk; and the step needs the
 *     players' week, which brings him back.
 */
import { describe, expect, it } from "vitest";
import {
  compareStamps, gameId, playerId,
  type CalendarStamp, type FranchiseEvent, type FranchiseEventEnvelope, type GameResult, type PlayerContract, type ScheduledGame, type SeasonState, type Team,
} from "@ff/contracts";
import {
  CAMP_STANCE, PERSONALITY_STEP_PREFIX, PLAYER_STEP_PREFIX, SEASON_HOLDOUT, didNotReport, gamesNotReported, goOnChance, hasNotReported, makeSave,
  minimumSalary, moodSteps, personalitySteps, placeDidNotReport, readSave, reportedMen, returnDidNotReport, runSeason, seasonAsk, seasonBonusBackShare,
  seasonGiveInChance, veteranContract, yearBonus,
  type LeaguePeople, type StanceMemory,
} from "../src/index.js";
import { creditSeason } from "../src/draft/steps.js";
import { apyOf } from "../src/cap/value.js";
import { playerWeeks } from "../src/players/steps.js";
import { league } from "./playersWorld.js";
import {
  LAST_DAY, RULES, SEASON, STAR, TA, TB, TAGGED, WALK_SEASON, at, calm, camp, cap, ctxAt, day, dealOf, of, stance, walk, walkPeople, withStances, type Man,
} from "./stanceWorld.js";

type Ended = Extract<FranchiseEvent, { type: "PLAYER_STANCE_ENDED" }>;
type Answered = Extract<FranchiseEvent, { type: "STANCE_ANSWERED" }>;

const week = (w: number) => at("REGULAR_SEASON", w, 7);
const SEASON_OVER = at("OFF_EVAL", 1, 1);
const CAMP_FINES = 42 * 60_000;
const SEEDS = Array.from({ length: 60 }, (_, i) => `season-${i}`);
/** What the season costs a man, read off his deal: a week's base, the year's bonus money, his pay a year. */
const costsOf = (m: Man) => {
  const deal = dealOf(m);
  return { weekPay: Math.round(deal.years.find((y) => y.season === SEASON)!.baseSalary / 18), bonus: yearBonus(deal, SEASON), pay: apyOf(deal) };
};
/** The star (or `m`) away since camp's last day, `missed` weeks of the season gone, everyone's mood level. */
function away(missed: number, extra: Partial<StanceMemory> = {}, m: Man = STAR): LeaguePeople {
  const s = stance({ stance: "HOLDOUT", weeks: 6 + missed, fines: m === TAGGED ? 0 : CAMP_FINES, leverage: 1, season: { ...costsOf(m), missed }, ...extra });
  const people = calm(camp([], withStances({ [m.id]: s })));
  return { ...people, teams: people.teams.map((t) => (t.id === TA.id ? placeDidNotReport(t, playerId(m.id), LAST_DAY) : t)) };
}
const teamA = (people: LeaguePeople) => people.teams.find((t) => t.id === TA.id)!;
const memoryOf = (people: LeaguePeople) => people.playerMemory!.personality!;
const answersOf = (r: ReturnType<typeof day>) => of(r?.events ?? [], "STANCE_ANSWERED").map((e) => e.payload.answer);
const endsOf = (r: ReturnType<typeof day>) => of(r?.events ?? [], "PLAYER_STANCE_ENDED").map((e) => e.payload);

// ─── 1. The real rules' sizes ─────────────────────────────────────────────────────────────────────

describe("the real rules' sizes (Article 4 §9, Article 10 §15)", () => {
  it("adds to camp's share a quarter of what it left at the first game missed, a seventeenth a week past the fourth, never past all of it", () => {
    expect(seasonBonusBackShare(42, 0)).toBeCloseTo(0.25, 10);
    for (const missed of [1, 2, 3, 4]) expect(seasonBonusBackShare(42, missed)).toBeCloseTo(0.25 + 0.25 * 0.75, 10);
    expect(seasonBonusBackShare(42, 5)).toBeCloseTo(0.4375 + 1 / 17, 10);
    expect(seasonBonusBackShare(42, 8)).toBeCloseTo(0.4375 + 4 / 17, 10);
    expect(seasonBonusBackShare(42, 18)).toBe(1);
    expect(seasonBonusBackShare(0, 1)).toBeCloseTo(0.25, 10); // nothing back from camp: a quarter of all of it
    expect(SEASON_HOLDOUT.tagWeek).toBe(10);
  });

  it("brings his price down a little for each week he has missed, to a floor", () => {
    expect(seasonAsk(20_000_000, 0)).toBe(20_000_000);
    expect(seasonAsk(20_000_000, 2)).toBeCloseTo(20_000_000 * (1 - 2 * SEASON_HOLDOUT.ask.perWeek), 4);
    expect(seasonAsk(20_000_000, 17)).toBeCloseTo(20_000_000 * (1 - SEASON_HOLDOUT.ask.most), 4);
  });
});

// ─── 2. The chances ───────────────────────────────────────────────────────────────────────────────

describe("the chances (§4.1)", () => {
  it("going on: less likely the more the season costs him over his pay and the less his team needs him; more the more volatile and aggrieved he is", () => {
    const x = { volatility: 50, grievance: 1, costShare: 0.2, leverage: 0.8, tagged: false };
    const p = goOnChance(x);
    expect(goOnChance({ ...x, costShare: 0.5 })).toBeLessThan(p);
    expect(goOnChance({ ...x, leverage: 0.3 })).toBeLessThan(p);
    expect(goOnChance({ ...x, volatility: 90 })).toBeGreaterThan(p);
    expect(goOnChance({ ...x, grievance: 2 })).toBeGreaterThan(p);
  });

  it("a tagged man weighs no pay, but goes on less often: no deal can come before the season is over", () => {
    const x = { volatility: 50, grievance: 1, leverage: 0.8 };
    expect(goOnChance({ ...x, tagged: true, costShare: 5 })).toBe(goOnChance({ ...x, tagged: true, costShare: 0 }));
    expect(goOnChance({ ...x, tagged: true, costShare: 0 })).toBeLessThan(goOnChance({ ...x, tagged: false, costShare: 0.2 }));
  });

  it("giving in: more likely as the pay he gives up adds up and as the season's middle nears, and no more past it", () => {
    const p = seasonGiveInChance({ costShare: 0.1, missed: 2 });
    expect(seasonGiveInChance({ costShare: 0.4, missed: 2 })).toBeGreaterThan(p);
    expect(seasonGiveInChance({ costShare: 0.1, missed: 8 })).toBeGreaterThan(p);
    expect(seasonGiveInChance({ costShare: 0.1, missed: 15 })).toBe(seasonGiveInChance({ costShare: 0.1, missed: SEASON_HOLDOUT.tagWeek }));
  });
});

// ─── 3. The step on its days ──────────────────────────────────────────────────────────────────────

describe("camp's last day: going on into the season", () => {
  it("puts him on his team's reserve list as a man who did not report, off its 53 and charts, with what each week will cost him", () => {
    const people = calm(camp([], withStances({ star: stance({ stance: "HOLDOUT", weeks: 5, fines: 35 * 60_000, leverage: 1 }) })));
    const on = SEEDS.map((seed) => day(structuredClone(people), LAST_DAY, seed)!).filter((r) => endsOf(r).length === 0);
    expect(on.length).toBeGreaterThan(0);
    expect(on.length).toBeLessThan(SEEDS.length);
    for (const r of on) {
      const t = teamA(r.people);
      expect(t.roster.map(String)).not.toContain("star");
      expect(Object.values(t.depthChart).flat().map(String)).not.toContain("star");
      expect(t.reserve!.map(String)).toEqual(["star"]);
      expect(t.reserveLog).toEqual([{ player: playerId("star"), placed: LAST_DAY, kind: "DID_NOT_REPORT" }]);
      // Still his team's man, his holdout standing, camp's six weeks of fines whole.
      expect(r.people.players.find((p) => String(p.bio.id) === "star")!.teamId).toBe(TA.id);
      expect(memoryOf(r.people).stances!.star).toMatchObject({ stance: "HOLDOUT", weeks: 6, fines: CAMP_FINES, season: { ...costsOf(STAR), missed: 0 } });
      expect(of(r.events, "MORALE_CHANGED")).toEqual([]);
    }
  });

  it("a tagged man may go on too, less often than a man with pay to win back", () => {
    const count = (m: Man, tagged: boolean) => SEEDS.filter((seed) => {
      const people = camp([], withStances({ [m.id]: stance({ stance: "HOLDOUT", weeks: 5, leverage: 1, ...(tagged ? { tagged: true as const } : {}) }) }));
      return hasNotReported(teamA(day(people, LAST_DAY, seed)!.people), m.id);
    }).length;
    const tagged = count(TAGGED, true);
    expect(tagged).toBeGreaterThan(0);
    expect(tagged).toBeLessThan(count(STAR, false));
  });
});

describe("each week's end of the season", () => {
  it("another week missed, his team's answer, and while it waits he may give in: the fines, the bonus and the pay he gave up go on the end", () => {
    const outcomes = SEEDS.map((seed) => day(structuredClone(away(5)), week(6), seed)!);
    for (const r of outcomes) expect(answersOf(r)).toEqual(["WAIT"]);
    const stayed = outcomes.filter((r) => endsOf(r).length === 0);
    const gave = outcomes.filter((r) => endsOf(r).length > 0);
    expect(stayed.length).toBeGreaterThan(0);
    expect(gave.length).toBeGreaterThan(0);
    for (const r of stayed) expect(memoryOf(r.people).stances!.star).toMatchObject({ weeks: 12, fines: CAMP_FINES, season: { missed: 6 } }); // camp's fines stopped with it
    const { weekPay, bonus } = costsOf(STAR);
    for (const r of gave) {
      expect(endsOf(r)).toEqual([{
        player: playerId("star"), team: TA.id, stance: "HOLDOUT", how: "GAVE_IN", fines: CAMP_FINES,
        bonusTaken: Math.round(seasonBonusBackShare(42, 6) * bonus), payLost: 6 * weekPay,
      }]);
      expect(of(r.events, "MORALE_CHANGED")).toEqual([{ type: "MORALE_CHANGED", payload: { player: playerId("star"), delta: -CAMP_STANCE.mood.lost, reason: "STANCE_LOST" } }]);
      // He has reported, and stays on the list until he has practiced a week (the players' week).
      expect(hasNotReported(teamA(r.people), "star")).toBe(true);
      expect(reportedMen(teamA(r.people), memoryOf(r.people)).map(String)).toEqual(["star"]);
    }
  });

  it("a man extended today is settled by the deal: the pay he gave up stays given up, no bonus taken back, his mood up", () => {
    const people = away(3);
    const extension: PlayerContract = {
      ...veteranContract({ player: playerId("star"), team: TA.id, season: SEASON, signedAt: week(4), apy: 30_000_000, years: 4, bonusShare: 0.3, guaranteedYears: 2, minimum: () => 1_000_000 }),
      kind: "EXTENSION",
    };
    const r = day({ ...people, contracts: [...people.contracts!, extension] }, week(4))!;
    expect(answersOf(r)).toEqual(["EXTEND"]);
    expect(endsOf(r)).toEqual([{ player: playerId("star"), team: TA.id, stance: "HOLDOUT", how: "DEAL", fines: CAMP_FINES, payLost: 4 * costsOf(STAR).weekPay }]);
    expect(of(r.events, "MORALE_CHANGED")[0]!.payload).toMatchObject({ delta: CAMP_STANCE.mood.settled, reason: "STANCE_SETTLED" });
  });

  it("his team shops him while the trade window is open, and only waits once it has shut", () => {
    const shopped = away(8, { answer: "SHOP" });
    for (const seed of SEEDS.slice(0, 10)) {
      expect(answersOf(day(structuredClone(shopped), week(9), seed, true))).toEqual(["SHOP"]);
      expect(answersOf(day(structuredClone(shopped), week(10), seed, true))).toEqual(["WAIT"]); // past the deadline, week 10's day 2
    }
    // A team selling this season shops him more.
    const shops = (team: Partial<Team>) => {
      const people = away(3);
      const sided = { ...people, teams: people.teams.map((t) => (t.id === TA.id ? { ...t, ...team } : t)) };
      return SEEDS.filter((seed) => answersOf(day(structuredClone(sided), week(4), seed, true))[0] === "SHOP").length;
    };
    expect(shops({ stance: "SELL" })).toBeGreaterThan(shops({}));
  });

  it("a trade ends it that day, his mood untouched, with the pay he gave up", () => {
    const people = away(4);
    const moved = { ...people, players: people.players.map((p) => (String(p.bio.id) === "star" ? { ...p, teamId: TB.id } : p)) };
    const r = day(moved, at("REGULAR_SEASON", 5, 2))!;
    expect(endsOf(r)).toEqual([{ player: playerId("star"), team: TA.id, stance: "HOLDOUT", how: "TRADED", fines: CAMP_FINES, payLost: 4 * costsOf(STAR).weekPay }]);
    expect(of(r.events, "MORALE_CHANGED")).toEqual([]);
  });

  it("a tagged man may give in through the tenth week's end; after it he sits out the year, unanswered", () => {
    const tagged = (missed: number) => away(missed, { tagged: true }, TAGGED);
    const last = SEEDS.map((seed) => day(structuredClone(tagged(9)), week(10), seed)!);
    const gave = last.filter((r) => endsOf(r).length > 0);
    expect(gave.length).toBeGreaterThan(0);
    // No fines and no bonus: he had signed nothing. The tag's weeks he did not play are the pay he gave up.
    for (const r of gave) expect(endsOf(r)).toEqual([{ player: playerId("tagged"), team: TA.id, stance: "HOLDOUT", how: "GAVE_IN", payLost: 10 * costsOf(TAGGED).weekPay }]);
    for (const seed of SEEDS) {
      const r = day(structuredClone(tagged(10)), week(11), seed)!;
      expect(r.events).toEqual([]);
      expect(memoryOf(r.people).stances!.tagged!.season!.missed).toBe(11);
    }
  });

  it("nothing is left to settle at the season's last week's end, and the days between are quiet", () => {
    for (const seed of SEEDS.slice(0, 20)) {
      const r = day(structuredClone(away(17)), week(18), seed)!;
      expect(r.events).toEqual([]);
      expect(memoryOf(r.people).stances!.star!.season!.missed).toBe(18);
    }
    expect(day(away(5), at("REGULAR_SEASON", 6, 3))).toBeUndefined();
    expect(day(away(18), at("PLAYOFFS", 1, 7))).toBeUndefined();
  });
});

describe("the season's end", () => {
  it("ends the holdout of a man still away, his deal's year served, and brings everyone on the list back to the roster", () => {
    const people = away(18);
    const { weekPay, bonus } = costsOf(STAR);
    const r = day(people, SEASON_OVER)!;
    expect(endsOf(r)).toEqual([{ player: playerId("star"), team: TA.id, stance: "HOLDOUT", how: "SEASON_END", fines: CAMP_FINES, bonusTaken: bonus, payLost: 18 * weekPay }]);
    expect(of(r.events, "MORALE_CHANGED")[0]!.payload).toMatchObject({ delta: -CAMP_STANCE.mood.lost, reason: "STANCE_LOST" });
    const t = teamA(r.people);
    expect(t.roster.map(String)).toContain("star");
    expect(t.depthChart.WR!.map(String).at(-1)).toBe("star");
    expect(t.reserve).toEqual([]);
    expect(t.reserveLog).toEqual([]);
    expect(memoryOf(r.people).stances).toBeUndefined();
    expect(r.people.contracts).toBe(people.contracts); // his deal runs on: the year counts as served
  });

  it("clears a man who came back earlier, and leaves injured reserve's own entries alone", () => {
    const people = away(18);
    const back = returnDidNotReport(teamA(people), people.players.find((p) => String(p.bio.id) === "star")!, week(6));
    const hurt = { player: playerId("depth-0"), placed: week(3) };
    const teams = people.teams.map((t) => (t.id === TA.id ? { ...back, reserveLog: [...back.reserveLog!, hurt] } : t));
    const r = day({ ...people, teams, playerMemory: { ...people.playerMemory!, personality: withStances({}) } }, SEASON_OVER)!;
    expect(r.events).toEqual([]);
    expect(teamA(r.people).reserveLog).toEqual([hurt]);
    expect(teamA(r.people).roster).toEqual(back.roster);
  });
});

// ─── 4. The list ──────────────────────────────────────────────────────────────────────────────────

describe("the men who did not report", () => {
  it("are on the list while their entry stands, and have reported once their holdout is over", () => {
    const people = away(2);
    const t = teamA(people);
    expect(didNotReport(t).map(String)).toEqual(["star"]);
    expect(hasNotReported(t, "star")).toBe(true);
    expect(hasNotReported(t, "rookie")).toBe(false);
    expect(reportedMen(t, memoryOf(people))).toEqual([]); // still holding out
    expect(reportedMen(t, withStances({})).map(String)).toEqual(["star"]);
    const back = returnDidNotReport(t, people.players.find((p) => String(p.bio.id) === "star")!, week(4));
    expect(didNotReport(back)).toEqual([]);
    expect(back.reserve).toEqual([]);
    expect(back.reserveLog).toEqual([{ player: playerId("star"), placed: LAST_DAY, kind: "DID_NOT_REPORT", returned: week(4) }]);
    expect(back.roster.map(String)).toContain("star");
    expect(back.depthChart.WR!.map(String).at(-1)).toBe("star");
  });

  it("a man holding out is away from his team; once he has reported he practices with it, still on the list", () => {
    const holding = playerWeeks(away(2), ctxAt(week(3)), []);
    expect(holding.get("star")).toMatchObject({ withTeam: false, practiced: 0 });
    const people = away(2);
    const reported = playerWeeks({ ...people, playerMemory: { ...people.playerMemory!, personality: withStances({}) } }, ctxAt(week(4)), []);
    expect(reported.get("star")).toMatchObject({ withTeam: true, practiced: 1 });
  });

  // The two teams play each other in the season's first `n` weeks.
  const stateOf = (n: number): SeasonState => {
    const games: ScheduledGame[] = Array.from({ length: n }, (_, i) => ({
      gameId: gameId(`g${i + 1}`), season: SEASON, kind: "REGULAR" as const, at: week(i + 1), home: TA.id, away: TB.id, neutralSite: false,
    }));
    const results: GameResult[] = games.map((g) => ({ gameId: g.gameId, home: g.home, away: g.away, homeScore: 21, awayScore: 14, reason: "REGULATION" as const, seed: "s" }));
    return { season: SEASON, schedule: { season: SEASON, games, byes: [] }, results, standings: [] };
  };
  const returned = (people: LeaguePeople, w: number): LeaguePeople => ({
    ...people, teams: people.teams.map((t) => (t.id === TA.id ? returnDidNotReport(t, people.players.find((p) => String(p.bio.id) === "star")!, week(w)) : t)),
  });

  it("miss their team's games from the day they went on the list through the day they came back", () => {
    expect(gamesNotReported(camp().teams, stateOf(17)).size).toBe(0);
    expect(gamesNotReported(away(18).teams, stateOf(17))).toEqual(new Map([["star", 17]]));
    expect(gamesNotReported(returned(away(5), 6).teams, stateOf(17))).toEqual(new Map([["star", 6]]));
  });

  it("earn the credited season from the games they were back for: three or more, as everyone does", () => {
    const seasons = (people: LeaguePeople) => new Map(creditSeason(people, stateOf(17), SEASON).map((p) => [String(p.bio.id), p.bio.creditedSeasons]));
    const back = seasons(returned(away(5), 6));
    expect(back.get("star")).toBe(STAR.cs + 1);
    expect(back.get("paid")).toBe(6); // his teammate, there all season
    expect(seasons(returned(away(14), 15)).get("star")).toBe(STAR.cs); // two games left
    expect(seasons(away(18)).get("star")).toBe(STAR.cs); // never back
  });
});

// ─── 5. The room, and the fans' and media's watch list ────────────────────────────────────────────

describe("what the room and the public hear", () => {
  const quiet = (d: CalendarStamp) => ({ ...ctxAt(d), state: { season: SEASON, schedule: { season: SEASON, games: [], byes: [] }, results: [], standings: [] } });
  it("a leader holding out leads no longer while he is away: his reach in the room is a long injury's", () => {
    // Camp, whose weekly read of the room needs no game (the season's reads the same).
    const CAMP_2 = at("TRAINING_CAMP", 2, 7);
    const roomOf = (people: LeaguePeople) => {
      const r = personalitySteps({ offseason: true, holdouts: true })[0]!.run(people, quiet(CAMP_2))!;
      return memoryOf(r.people).rooms[String(TA.id)]!;
    };
    const together = roomOf(camp([], withStances({})));
    const holding = roomOf(camp([], withStances({ star: stance({ stance: "HOLDOUT" }) })));
    const holdIn = roomOf(camp([], withStances({ star: stance({ stance: "HOLD_IN" }) })));
    expect(holding.leaders).toBe(together.leaders! - 1);
    expect(holding.room).toBeGreaterThan(together.room); // his sour mood weighs less in it
    expect(holdIn).toEqual(together); // he is with the team
  });

  it("the watch list hears a holdout into the season each week his team answers him, and not camp's", () => {
    const answer = (stanceKind: "HOLDOUT" | "HOLD_IN"): FranchiseEvent =>
      ({ type: "STANCE_ANSWERED", payload: { player: playerId("star"), team: TA.id, stance: stanceKind, answer: "WAIT", authority: "GM", decidedBy: "NPC" } });
    const heard = (d: CalendarStamp, e: FranchiseEvent) => Object.keys(moodSteps()[0]!.run(away(3), { ...quiet(d), earlier: [e] })?.people.playerMemory!.mood!.watch ?? {});
    expect(heard(week(4), answer("HOLDOUT"))).toEqual(["star"]);
    expect(heard(at("PRESEASON", 2, 7), answer("HOLDOUT"))).toEqual([]);
    const r = moodSteps()[0]!.run(away(3), { ...quiet(week(4)), earlier: [answer("HOLDOUT")] })!;
    const mood = teamA(r.people).mood!.filter((x) => x.subject.kind === "PLAYER");
    expect(mood.length).toBeGreaterThan(0);
    for (const m of mood) expect(m.causes).toContain("HOLDOUT");
  });
});

// ─── 6. In the season's walk ──────────────────────────────────────────────────────────────────────

describe("in the season's walk", () => {
  // The test league's stars at 30, their backups paid $24 million, every team set to rebuild: none extends one (camp's
  // extensions' age rule) or raises his pay, and they have much to win, so more of them are still away when camp ends, and
  // some go on.
  const stars = (): LeaguePeople => {
    const people = walkPeople(30, 24_000_000);
    return { ...people, teams: people.teams.map((t) => ({ ...t, direction: "REBUILD" as const })) };
  };
  const WEEK_6: CalendarStamp = { season: WALK_SEASON, phase: "REGULAR_SEASON", week: 6, day: 7 };
  const LAST_WEEK: CalendarStamp = { season: WALK_SEASON, phase: "REGULAR_SEASON", week: 18, day: 7 };
  const on = runSeason({ ...walk, personality: { holdouts: true }, people: stars(), stopAfter: LAST_WEEK });
  type Run = typeof on;
  const events = <T extends FranchiseEvent["type"]>(r: Run, type: T) =>
    r.events.filter((e) => e.event.type === type) as (FranchiseEventEnvelope & { event: Extract<FranchiseEvent, { type: T }> })[];
  const inSeason = (r: Run) => new Set(events(r, "STANCE_ANSWERED").filter((e) => e.at.phase === "REGULAR_SEASON").map((e) => String(e.event.payload.player)));
  const endOf = (r: Run, id: string) => events(r, "PLAYER_STANCE_ENDED").find((e) => String(e.event.payload.player) === id) as (FranchiseEventEnvelope & { event: Ended }) | undefined;
  const teamOf = (r: Run, id: string): Team => r.people!.teams.find((t) => t.id === r.people!.players.find((p) => String(p.bio.id) === id)!.teamId)!;

  it("answers each man away every week until his holdout ends, and brings him back to the 53 after a week's practice", () => {
    const men = [...inSeason(on)];
    expect(men.length).toBeGreaterThan(0);
    const hurt = (id: string) => on.people!.players.find((p) => String(p.bio.id) === id)!.condition.injury !== undefined;
    expect(men.some((id) => !hurt(id))).toBe(true);
    for (const id of men) {
      const end = endOf(on, id)!;
      expect(end.at).toMatchObject({ phase: "REGULAR_SEASON", day: 7 });
      expect(end.event.payload.payLost).toBeGreaterThan(0);
      const mine = (events(on, "STANCE_ANSWERED") as (FranchiseEventEnvelope & { event: Answered })[])
        .filter((a) => String(a.event.payload.player) === id && a.at.phase === "REGULAR_SEASON");
      expect(mine.map((a) => a.at.week)).toEqual(Array.from({ length: end.at.week }, (_, i) => i + 1));
      // Back a week later, or at the next week's end his team has a game after.
      const t = teamOf(on, id);
      const entry = t.reserveLog!.find((e) => String(e.player) === id)!;
      expect(entry).toMatchObject({ kind: "DID_NOT_REPORT", placed: { phase: "PRESEASON", week: 3, day: 7 } });
      const byes = new Set(on.state.schedule.byes.filter((b) => b.team === t.id).map((b) => b.week));
      expect(entry.returned).toEqual({ season: WALK_SEASON, phase: "REGULAR_SEASON", week: end.at.week + (byes.has(end.at.week + 2) ? 2 : 1), day: 7 });
      expect(t.roster.map(String)).toContain(id);
      expect(t.reserve).toEqual([]);
      // Back on the chart, unless he has been hurt since.
      expect(Object.values(t.depthChart).flat().map(String).includes(id)).toBe(!hurt(id));
    }
  });

  it("keeps each man in one place: nobody on the list is on a 53 or a depth chart", () => {
    const mid = runSeason({ ...walk, personality: { holdouts: true }, people: stars(), stopAfter: { ...WEEK_6, week: 2 } });
    const listed = mid.people!.teams.flatMap((t) => didNotReport(t).map((id) => ({ t, id: String(id) })));
    expect(listed.length).toBeGreaterThan(0);
    for (const { t, id } of listed) {
      expect(t.roster.map(String)).not.toContain(id);
      expect(Object.values(t.depthChart).flat().map(String)).not.toContain(id);
    }
  });

  it("a full 53 lets its weakest spare man go when he comes back, never him", () => {
    // Stopped the week he gives in, his team fills his place (a street man at his position); a week on, he is back.
    const id = [...inSeason(on)].sort((a, b) => endOf(on, a)!.at.week - endOf(on, b)!.at.week)[0]!;
    const ends = endOf(on, id)!.at;
    const first = runSeason({ ...walk, personality: { holdouts: true }, people: stars(), stopAfter: ends });
    const people = first.people!;
    const team = teamOf(first, id);
    const pos = people.players.find((p) => String(p.bio.id) === id)!.bio.position;
    const filler = people.players.find((p) => p.teamId === undefined && p.bio.position === pos && people.freeAgents.includes(p.bio.id))!;
    const filled: LeaguePeople = {
      ...people,
      teams: people.teams.map((t) => (t.id === team.id ? { ...t, roster: [...t.roster, filler.bio.id], depthChart: { ...t.depthChart, [pos]: [...t.depthChart[pos]!, filler.bio.id] } } : t)),
      players: people.players.map((p) => (p === filler ? { ...p, teamId: team.id } : p)),
      freeAgents: people.freeAgents.filter((x) => x !== filler.bio.id),
      contracts: [...people.contracts!, {
        ...veteranContract({ player: filler.bio.id, team: team.id, season: WALK_SEASON, signedAt: ends, apy: minimumSalary(WALK_SEASON, 5), years: 1, bonusShare: 0, guaranteedYears: 0, minimum: () => minimumSalary(WALK_SEASON, 5) }),
        kind: "MINIMUM" as const,
      }],
    };
    expect(filled.teams.find((t) => t.id === team.id)!.roster).toHaveLength(RULES.rosterLimit);
    const back = teamOf(on, id).reserveLog!.find((e) => String(e.player) === id)!.returned!;
    const second = runSeason({
      ...walk, personality: { holdouts: true }, people: filled, resumeFrom: first.state, stepsDoneThrough: first.calendar,
      resumeEvents: first.stepEvents!.filter((e) => e.step.startsWith(PLAYER_STEP_PREFIX) || e.step.startsWith(PERSONALITY_STEP_PREFIX)).map((e) => e.envelope),
      stopAfter: back,
    });
    const after = teamOf(second, id);
    expect(after.roster).toHaveLength(RULES.rosterLimit);
    expect(after.roster.map(String)).toContain(id);
    const gone = events(second, "PLAYER_RELEASED").filter((e) => e.event.payload.team === team.id && compareStamps(e.at, back) === 0);
    expect(gone).toHaveLength(1);
    expect(String(gone[0]!.event.payload.player)).not.toBe(id);
    expect(second.people!.freeAgents).toContain(gone[0]!.event.payload.player);
  });

  it("stopped with a man away and carried on through a save gives the straight walk", () => {
    const first = runSeason({ ...walk, personality: { holdouts: true }, people: stars(), stopAfter: WEEK_6 });
    const p = first.people!;
    expect(p.teams.some((t) => didNotReport(t).length > 0)).toBe(true);
    const save = makeSave({
      league: { ...league, teams: p.teams }, calendar: first.calendar, season: first.state, createdBy: "test", players: p.players,
      development: {
        events: first.stepEvents!.filter((e) => e.step.startsWith(PLAYER_STEP_PREFIX) || e.step.startsWith(PERSONALITY_STEP_PREFIX)).map((e) => e.envelope),
        depthMemory: p.playerMemory!,
      },
      contracts: p.contracts!, deadMoney: p.deadMoney!,
    });
    const loaded = readSave(JSON.stringify(save, (_k, v: unknown) => (v instanceof Set ? [...v] : v)));
    expect(loaded.development!.people.playerMemory!.personality).toEqual(p.playerMemory!.personality);
    expect(loaded.development!.people.teams.map((t) => t.reserveLog)).toEqual(p.teams.map((t) => t.reserveLog));
    const second = runSeason({
      ...walk, personality: { holdouts: true },
      people: { ...p, ...loaded.development!.people, contracts: p.contracts!, deadMoney: p.deadMoney!, freeAgents: p.freeAgents, staff: p.staff! },
      resumeFrom: loaded.save.world.season!, stepsDoneThrough: loaded.save.calendar, resumeEvents: loaded.development!.events, stopAfter: LAST_WEEK,
    });
    const stanceEvents = (r: Run) => r.events
      .filter((e) => ["PLAYER_STANCE_TAKEN", "PLAYER_STANCE_ENDED", "STANCE_ANSWERED"].includes(e.event.type)).map((e) => ({ at: e.at, event: e.event }));
    expect(JSON.stringify(stanceEvents(second))).toBe(JSON.stringify(stanceEvents(on)));
    expect(second.people!.playerMemory!.personality).toEqual(on.people!.playerMemory!.personality);
    expect(second.people!.teams.map((t) => [t.reserve, t.reserveLog, t.roster])).toEqual(on.people!.teams.map((t) => [t.reserve, t.reserveLog, t.roster]));
  });

  it("needs the players' week, which brings a holdout back to the 53", () => {
    expect(() => runSeason({ ...walk, players: {}, personality: { holdouts: true }, people: stars() })).toThrow(/players' week/);
  });
});
