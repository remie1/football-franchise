/**
 * ADR-105 §4 (build step 2): camp's holdouts and hold-ins, with `personality: { holdouts: true }` (a holdout who goes
 * on into the season, §4.1: `personality.seasonHoldouts.test.ts`):
 *  1. the real rules' sizes: camp's fines by league year and deal, the bonus a team may take back after so many
 *     days away, the team's limit at his price, and camp's days;
 *  2. the chances move as §3 and §4 say: a stance more likely the bigger his grievance and leverage and the
 *     unhappier and more volatile he is, less likely the stronger his bond; staying away less likely the more it
 *     costs him and when he is short of free agency; giving in more likely as the fines add up and the first game
 *     nears; his team shopping him more when it sells or rebuilds, less the more it needs him, more as the weeks pass,
 *     and coming to the table sooner the more it won last season;
 *  3. the step on its days: the reporting day (only men a new deal could replace, underpaid and healthy, over a
 *     deal they have played under or a tag; a tagged man always away; a holdout under contract loses the accrued
 *     season), each week's end (the team's answer, shopping him with the trade market on, the fines, giving in),
 *     camp's last day (a hold-in plays, a holdout reports or goes on), a man who leaves his team, and quiet days;
 *  4. what a stance does: the players' week (away, or with the team without practicing) and the depth chart; the
 *     league year, once his team talks, extends him at his price within its limit or raises an older starter's pay for the
 *     season, and his rights count the lost season;
 *  5. in the season's walk: every stance answered each week of camp and over by camp's last day but a holdout's who
 *     goes on, a deal ending one on the day of his extension; stopped in camp and carried on through a save gives
 *     the straight walk;
 *  6. off (absent, or false), the walk is today's, event for event.
 */
import { describe, expect, it } from "vitest";
import {
  compareStamps, playerId,
  type CalendarStamp, type FranchiseEvent, type FranchiseEventEnvelope, type PlayerContract, type PlayerState, type Position, type Team, type TeamDirection,
} from "@ff/contracts";
import {
  CAMP_STANCE, PERSONALITY_STEP_PREFIX, PLAYER_STEP_PREFIX, bonusBackShare, campFinePerDay, campStanceChance, campStanceWeek, campWeeks, capPlan,
  emptyPersonalityMemory, giveInChance, hasNotReported, holdoutChance, isCampsLastDay, isReportingDay, leagueYearSteps, makeSave, minimumSalary,
  offChartForStances, raiseOffered, raiseWanted, readSave, runSeason, signedShare, stakeOf, stanceLimit, stanceShopChance, tableChance, tableReader, teamCapTotal,
  veteranContract, yearBonus,
  type LeaguePeople, type StanceMemory,
} from "../src/index.js";
import { LEAGUE_YEAR_DAYS } from "../src/cap/leagueYear.js";
import { emptyMemory } from "../src/players/types.js";
import { playerWeeks } from "../src/players/steps.js";
import { WANTED, type Rate } from "../src/draft/board.js";
import { league } from "./playersWorld.js";
import {
  CAMP_WEEK_1, LAST_DAY, REPORTING, ROOKIE, RULES, SEASON, SIGNED, STAR, TA, TB, WALK_SEASON, at, calm, camp, cap, ctxAt, day, dealOf, gmOf, of,
  stance, walk, walkPeople, withStances, type Man,
} from "./stanceWorld.js";

type Taken = Extract<FranchiseEvent, { type: "PLAYER_STANCE_TAKEN" }>;
type Ended = Extract<FranchiseEvent, { type: "PLAYER_STANCE_ENDED" }>;
type Answered = Extract<FranchiseEvent, { type: "STANCE_ANSWERED" }>;

// ─── 1. The real rules' sizes ─────────────────────────────────────────────────────────────────────

describe("the real rules' sizes (Article 42, Article 4 §9)", () => {
  it("fines a veteran's deal $50,000 a day through 2025 and $60,000 from 2026, a rookie deal $40,000 then $45,000", () => {
    expect(campFinePerDay(2024, false)).toBe(50_000);
    expect(campFinePerDay(2025, false)).toBe(50_000);
    expect(campFinePerDay(2026, false)).toBe(60_000);
    expect(campFinePerDay(2030, false)).toBe(60_000);
    expect(campFinePerDay(2025, true)).toBe(40_000);
    expect(campFinePerDay(2026, true)).toBe(45_000);
    // Past the agreement's last league year, 2030's stand.
    expect(campFinePerDay(2034, false)).toBe(60_000);
    expect(campFinePerDay(2034, true)).toBe(45_000);
  });

  it("lets a team take back none of the year's bonus for five days away, 15% on the sixth, 1% a day more, at most 25%", () => {
    for (const d of [0, 1, 5]) expect(bonusBackShare(d)).toBe(0);
    expect(bonusBackShare(6)).toBeCloseTo(0.15, 10);
    expect(bonusBackShare(7)).toBeCloseTo(0.16, 10);
    expect(bonusBackShare(15)).toBeCloseTo(0.24, 10);
    expect(bonusBackShare(16)).toBeCloseTo(0.25, 10);
    expect(bonusBackShare(42)).toBeCloseTo(0.25, 10);
    // The year's bonus money: its signing bonus share and roster bonus.
    const c = dealOf(STAR);
    const y = c.years.find((x) => x.season === SEASON)!;
    expect(yearBonus({ ...c, years: c.years.map((x) => (x.season === SEASON ? { ...x, rosterBonus: 500_000 } : x)) }, SEASON)).toBe(y.signingBonusProration + 500_000);
    expect(yearBonus(c, SEASON + 5)).toBe(0);
  });

  it("raises a team's limit at his price a little each week he holds out, up to a most over its value", () => {
    expect(stanceLimit(10_000_000, 0)).toBe(10_000_000);
    expect(stanceLimit(10_000_000, 3)).toBeCloseTo(10_000_000 * (1 + 3 * CAMP_STANCE.extend.stretch), 4);
    expect(stanceLimit(10_000_000, 30)).toBeCloseTo(10_000_000 * (1 + CAMP_STANCE.extend.most), 4);
  });

  it("runs camp from the reporting day, the season's first, to the Sunday before the first game", () => {
    expect(campWeeks(RULES)).toBe(6);
    expect(isReportingDay(REPORTING)).toBe(true);
    expect(isReportingDay(at("TRAINING_CAMP", 1, 2))).toBe(false);
    expect(isCampsLastDay(LAST_DAY, RULES)).toBe(true);
    expect(isCampsLastDay(at("PRESEASON", 3, 6), RULES)).toBe(false);
    expect(isCampsLastDay(at("REGULAR_SEASON", 1, 7), RULES)).toBe(false);
  });
});

// ─── 2. The chances ───────────────────────────────────────────────────────────────────────────────

describe("the chances (§3, §4)", () => {
  const typical = { grievance: 1, leverage: 1, mood: 0, volatility: 50, bond: 0, stake: 1 };
  it("a stance: more likely the bigger his grievance and leverage, the unhappier and more volatile he is; less the stronger his bond", () => {
    const p = campStanceChance(typical);
    expect(campStanceChance({ ...typical, grievance: 2 })).toBeGreaterThan(p);
    expect(campStanceChance({ ...typical, leverage: 0.25 })).toBeLessThan(p);
    expect(campStanceChance({ ...typical, mood: -80 })).toBeGreaterThan(p);
    expect(campStanceChance({ ...typical, mood: 80 })).toBe(p); // only unhappiness counts
    expect(campStanceChance({ ...typical, volatility: 90 })).toBeGreaterThan(p);
    expect(campStanceChance({ ...typical, bond: 0.5 })).toBeLessThan(p);
    // Rare with no grievance at all (and the step never rolls for a man without one).
    expect(campStanceChance({ ...typical, grievance: 0 })).toBeLessThan(0.1);
  });

  it("a stance: by what he stands to win, nothing for a raise of nothing, whatever else he feels", () => {
    const yardstick = 16_000_000;
    expect(stakeOf(9_000_000, 9_000_000, yardstick)).toBe(0);
    expect(stakeOf(5_000_000, 9_000_000, yardstick)).toBe(0); // paid over his worth
    expect(stakeOf(9_000_000, 1_000_000, yardstick)).toBeCloseTo(0.5, 10);
    expect(stakeOf(40_000_000, 1_000_000, yardstick)).toBe(1); // the whole, at the yardstick's worth of a raise
    const p = campStanceChance(typical);
    expect(campStanceChance({ ...typical, stake: 0.5 })).toBeCloseTo(p / 2, 10);
    expect(campStanceChance({ ...typical, grievance: 5, mood: -100, volatility: 99, stake: 0 })).toBe(0);
  });

  it("staying away: less likely the more it costs him over his pay and when he is short of free agency", () => {
    const x = { volatility: 50, grievance: 1, costShare: 0.2, shortOfFreeAgency: false };
    const p = holdoutChance(x);
    expect(holdoutChance({ ...x, costShare: 1 })).toBeLessThan(p);
    expect(holdoutChance({ ...x, shortOfFreeAgency: true })).toBeLessThan(p);
    expect(holdoutChance({ ...x, volatility: 90 })).toBeGreaterThan(p);
    expect(holdoutChance({ ...x, grievance: 2 })).toBeGreaterThan(p);
  });

  it("giving in: more likely as the fines add up and the first game nears", () => {
    const p = giveInChance({ finesShare: 0.1, campGone: 1 / 6 });
    expect(giveInChance({ finesShare: 0.3, campGone: 1 / 6 })).toBeGreaterThan(p);
    expect(giveInChance({ finesShare: 0.1, campGone: 5 / 6 })).toBeGreaterThan(p);
  });

  it("shopping him: more likely on a selling or rebuilding team and as the weeks pass, less the more it needs him", () => {
    const x = { selling: false, rebuilding: false, importance: 0.5, weeks: 1 };
    const p = stanceShopChance(x);
    expect(p).toBeLessThan(0.05); // rare on a team going on as it is
    expect(stanceShopChance({ ...x, selling: true })).toBeGreaterThan(p);
    expect(stanceShopChance({ ...x, rebuilding: true })).toBeGreaterThan(p);
    expect(stanceShopChance({ ...x, importance: 1 })).toBeLessThan(p);
    expect(stanceShopChance({ ...x, weeks: 5 })).toBeGreaterThan(p);
  });

  it("coming to the table: sooner the more games his team won last season, by the course it has set, a record nobody kept read as an even one", () => {
    const even = tableChance({ won: 0.5, direction: "RETOOL" });
    expect(tableChance({ won: 0.7, direction: "RETOOL" })).toBeGreaterThan(even);
    expect(tableChance({ won: 0.3, direction: "RETOOL" })).toBeLessThan(even);
    expect(tableChance({ won: 0.5, direction: "CONTEND" })).toBeGreaterThan(even);
    expect(tableChance({ won: 0.5, direction: "REBUILD" })).toBeLessThan(even);
    expect(tableChance({ won: 0.5, direction: undefined })).toBe(even);
    // Last season's record off its people's careers: the longest when a man let go in it has only its first games.
    const letGo = { ...gmOf(TA, 0, 5), career: gmOf(TA, 0, 5).career.map((j) => ({ ...j, role: "HEAD_COACH" as const, lastSeason: SEASON - 1, ended: "FIRED" as const })) };
    const table = tableReader([letGo, gmOf(TA, 13, 4), gmOf(TB, 3, 14)], SEASON);
    expect(table({ ...TA, direction: "CONTEND" })).toBe(tableChance({ won: 13 / 17, direction: "CONTEND" }));
    expect(table(TB)).toBe(tableChance({ won: 3 / 17, direction: undefined }));
    expect(tableReader([gmOf(TA, 13, 4)], SEASON + 1)(TA)).toBe(even); // not the season before last
    expect(tableReader(undefined, SEASON)(TA)).toBe(even);
  });

  it("a raise for this season: his team offers more by the week and the more he matters, he takes less by the week, a proud man later", () => {
    const x = { weeks: 2, leverage: 0.5 };
    expect(raiseOffered({ ...x, weeks: 3 })).toBeGreaterThan(raiseOffered(x));
    expect(raiseOffered({ ...x, leverage: 1 })).toBeGreaterThan(raiseOffered(x));
    expect(raiseOffered({ weeks: 40, leverage: 1 })).toBe(1);
    expect(raiseWanted({ weeks: 3, volatility: 50 })).toBeLessThan(raiseWanted({ weeks: 2, volatility: 50 }));
    expect(raiseWanted({ weeks: 2, volatility: 90 })).toBeGreaterThan(raiseWanted({ weeks: 2, volatility: 50 }));
    expect(raiseWanted({ weeks: 40, volatility: 50 })).toBe(CAMP_STANCE.raise.least);
    const settled = (volatility: number) => [1, 2, 3, 4, 5, 6].find((weeks) => raiseOffered({ weeks, leverage: 0.9 }) >= raiseWanted({ weeks, volatility }))!;
    expect(settled(50)).toBe(3);
    expect(settled(90)).toBeGreaterThan(settled(50));
  });
});

// ─── 3. The step on its days ──────────────────────────────────────────────────────────────────────

describe("camp's reporting day", () => {
  const SEEDS = Array.from({ length: 60 }, (_, i) => `report-${i}`);
  const days = SEEDS.map((seed) => ({ seed, r: day(camp(), REPORTING, seed)! }));

  it("only a man a new deal could replace, underpaid and healthy, takes a stance: in public, over money", () => {
    const takers = new Set<string>();
    for (const { r } of days) {
      for (const e of of(r.events, "PLAYER_STANCE_TAKEN")) {
        takers.add(String(e.payload.player));
        expect(e.payload).toMatchObject({ team: TA.id, cause: "money", public: true });
      }
      expect(r.people.playerMemory!.personality!.holdouts).toBe(true);
    }
    // Never the man paid at the top, the hurt man, a rookie deal before his third season is done, or the men paid above their talent.
    expect([...takers].sort()).toEqual(["rookie", "star", "tagged"]);
  });

  it("only over a deal he has played under, a tag aside: the star's twin on a deal that starts this season stays quiet", () => {
    const FRESH: Man = { ...STAR, id: "fresh", from: SEASON, years: 1 };
    let star = 0;
    for (const seed of SEEDS) {
      const takers = of(day(camp([FRESH]), REPORTING, seed)!.events, "PLAYER_STANCE_TAKEN").map((e) => String(e.payload.player));
      expect(takers).not.toContain("fresh");
      if (takers.includes("star")) star += 1;
    }
    expect(star).toBeGreaterThan(0);
  });

  it("a tagged man always stays away and keeps his accrued season; an untagged holdout loses his; a hold-in keeps his", () => {
    const kinds = new Map<string, Set<string>>();
    for (const { r } of days) {
      const memory = r.people.playerMemory!.personality!;
      for (const e of of(r.events, "PLAYER_STANCE_TAKEN")) {
        const id = String(e.payload.player);
        (kinds.get(id) ?? kinds.set(id, new Set()).get(id)!).add(e.payload.stance);
        const s = memory.stances![id]!;
        expect(s).toMatchObject({ team: String(TA.id), stance: e.payload.stance, cause: "money", public: true, since: REPORTING, weeks: 0, fines: 0 });
        expect(s.leverage).toBeGreaterThan(0); // for his team's answers and his own weighing later, off the depth chart
        expect(s.leverage).toBeLessThanOrEqual(1);
        expect(s.tagged === true).toBe(id === "tagged");
        expect(s.rookieDeal === true).toBe(id === "rookie");
        const lost = memory.accruedLost?.[id] ?? 0;
        expect(lost).toBe(e.payload.stance === "HOLDOUT" && id !== "tagged" ? 1 : 0);
      }
    }
    expect([...kinds.get("tagged")!]).toEqual(["HOLDOUT"]);
    // The star, paid well enough that camp's fines cost him a small share of his year, both holds out and holds in.
    expect([...kinds.get("star")!].sort()).toEqual(["HOLDOUT", "HOLD_IN"]);
  });

  it("a man whose own team would give him nothing, or can wait him out, seldom takes one, a tagged man as often as before; the teams' word lasts that day only", () => {
    const takers = (wanted: string[], wins = 17) => SEEDS.map((seed) => {
      const r = day({ ...camp([], { ...emptyPersonalityMemory(), wanted }), staff: [gmOf(TA, wins, 17 - wins)] }, REPORTING, seed)!;
      expect(r.people.playerMemory!.personality).not.toHaveProperty("wanted");
      return of(r.events, "PLAYER_STANCE_TAKEN").map((e) => String(e.payload.player));
    });
    const times = (by: string[][], id: string) => by.filter((x) => x.includes(id)).length;
    const none = takers([]);
    const both = takers(["star", "rookie"]);
    const waits = takers(["star", "rookie"], 1);
    // Wanted by a team that is sure to talk, they read as with no word of it at all.
    expect(both).toEqual(days.map(({ r }) => of(r.events, "PLAYER_STANCE_TAKEN").map((e) => String(e.payload.player))));
    for (const id of ["star", "rookie"]) {
      expect(times(none, id)).toBeLessThan(times(both, id));
      expect(times(waits, id)).toBeLessThan(times(both, id));
    }
    for (const x of [none, waits]) expect(times(x, "tagged")).toBe(times(both, "tagged"));
  });

  it("a man on a deal he signed himself seldom takes one a season into it, more after two, and as freely as ever after that; a rookie deal never reads it, nor a tag", () => {
    const S = CAMP_STANCE.take.signed;
    expect(S[0]!).toBeLessThan(S[1]!);
    expect(S[1]!).toBeLessThan(1);
    const signed = (n: number, kind: PlayerContract["kind"] = "VETERAN") => signedShare({ kind, signedAt: at("OFF_RESET_FA", 2, 1, SEASON - n - 1) }, SEASON);
    expect([1, 2, 3, 4].map((n) => signed(n))).toEqual([S[0], S[1], 1, 1]);
    // An extension signed in last season's camp is last season's deal, and so is one signed during that season.
    for (const phase of ["TRAINING_CAMP", "REGULAR_SEASON"] as const) expect(signedShare({ kind: "EXTENSION", signedAt: at(phase, 2, 1, SEASON - 1) }, SEASON)).toBe(S[0]);
    for (const kind of ["ROOKIE", "FRANCHISE_TAG", "TRANSITION_TAG"] as const) expect(signed(1, kind)).toBe(1);
    const takes = (n: number) => SEEDS.filter((seed) => of(day(camp([{ ...STAR, id: "signed", from: SEASON - n, years: n + 1 }]), REPORTING, seed)!.events, "PLAYER_STANCE_TAKEN")
      .some((e) => String(e.payload.player) === "signed")).length;
    expect(takes(1)).toBeLessThan(takes(2));
    expect(takes(2)).toBeLessThan(takes(4));
  });

  it("draws by the season seed, his own fork: the same seed gives the same stances", () => {
    const again = day(camp(), REPORTING, SEEDS[3]);
    expect(JSON.stringify(again)).toBe(JSON.stringify(days[3]!.r));
  });
});

describe("each week's end of camp and the preseason", () => {
  const live = { star: stance({ stance: "HOLDOUT" }), rookie: stance({ stance: "HOLD_IN", rookieDeal: true }), tagged: stance({ stance: "HOLDOUT", tagged: true }) };

  it("his team answers (its GM, decided by the computer), a holdout's fines add up, a tagged man is not fined", () => {
    for (const seed of ["w-1", "w-2", "w-3"]) {
      const r = day(camp([], withStances(structuredClone(live))), CAMP_WEEK_1, seed)!;
      const answers = of(r.events, "STANCE_ANSWERED");
      expect(answers.map((e) => String(e.payload.player)).sort()).toEqual(["rookie", "star", "tagged"]);
      for (const e of answers) expect(e.payload).toMatchObject({ team: TA.id, answer: "WAIT", authority: "GM", decidedBy: "NPC" });
      const held = r.people.playerMemory!.personality!.stances ?? {};
      const ended = new Map(of(r.events, "PLAYER_STANCE_ENDED").map((e) => [String(e.payload.player), e.payload]));
      for (const id of ["star", "rookie", "tagged"]) {
        if (ended.has(id)) {
          expect(held[id]).toBeUndefined();
          expect(ended.get(id)!.how).toBe("GAVE_IN");
        } else expect(held[id]!.weeks).toBe(1);
      }
      if (held.star) expect(held.star.fines).toBe(7 * 60_000);
      if (held.rookie) expect(held.rookie.fines).toBe(0);
      if (held.tagged) expect(held.tagged.fines).toBe(0);
    }
  });

  it("a man not extended may give in: the fines, and the bonus his team takes back from a holdout, go on the end, and his mood sours", () => {
    const people = camp([], withStances({ star: stance({ stance: "HOLDOUT", weeks: 2, fines: 14 * 60_000 }) }));
    const calm = { ...people, players: people.players.map((p) => ({ ...p, condition: { ...p.condition, morale: 0 } })) };
    const outcomes = Array.from({ length: 40 }, (_, i) => day(structuredClone(calm), CAMP_WEEK_1, `give-${i}`)!);
    const gave = outcomes.filter((r) => of(r.events, "PLAYER_STANCE_ENDED").length > 0);
    expect(gave.length).toBeGreaterThan(0);
    expect(gave.length).toBeLessThan(outcomes.length);
    const deal = dealOf(STAR);
    for (const r of gave) {
      const [e] = of(r.events, "PLAYER_STANCE_ENDED");
      expect(e!.payload).toEqual({
        player: playerId("star"), team: TA.id, stance: "HOLDOUT", how: "GAVE_IN", fines: 21 * 60_000,
        bonusTaken: Math.round(bonusBackShare(21) * yearBonus(deal, SEASON)),
      });
      expect(of(r.events, "MORALE_CHANGED")).toEqual([{ type: "MORALE_CHANGED", payload: { player: playerId("star"), delta: -CAMP_STANCE.mood.lost, reason: "STANCE_LOST" } }]);
      expect(r.people.players.find((p) => String(p.bio.id) === "star")!.condition.morale).toBe(-CAMP_STANCE.mood.lost);
      expect(r.people.playerMemory!.personality!.ties.star).toMatchObject({ team: String(TA.id) });
    }
  });

  it("a man extended today is settled by the deal: his mood lifts, and a rookie deal's fines are waived", () => {
    const extension = (m: Man): PlayerContract => ({
      ...veteranContract({ player: playerId(m.id), team: TA.id, season: SEASON, signedAt: CAMP_WEEK_1, apy: 30_000_000, years: 4, bonusShare: 0.3, guaranteedYears: 2, minimum: () => 1_000_000 }),
      kind: "EXTENSION",
    });
    const people = camp([], withStances({ star: stance({ stance: "HOLDOUT", fines: 7 * 60_000 }), rookie: stance({ stance: "HOLD_IN", rookieDeal: true, fines: 0 }) }));
    const signed = { ...people, contracts: [...people.contracts!, extension(STAR), extension(ROOKIE)], players: people.players.map((p) => ({ ...p, condition: { ...p.condition, morale: 0 } })) };
    const r = day(signed, CAMP_WEEK_1)!;
    expect(of(r.events, "STANCE_ANSWERED").map((e) => [String(e.payload.player), e.payload.answer])).toEqual([["rookie", "EXTEND"], ["star", "EXTEND"]]);
    expect(of(r.events, "PLAYER_STANCE_ENDED").map((e) => e.payload)).toEqual([
      { player: playerId("rookie"), team: TA.id, stance: "HOLD_IN", how: "DEAL" },
      { player: playerId("star"), team: TA.id, stance: "HOLDOUT", how: "DEAL", fines: 14 * 60_000 },
    ]);
    for (const e of of(r.events, "MORALE_CHANGED")) expect(e.payload).toMatchObject({ delta: CAMP_STANCE.mood.settled, reason: "STANCE_SETTLED" });
    expect(r.people.playerMemory!.personality!.stances).toBeUndefined();
  });

  it("on camp's last day a hold-in plays without a new deal, and a holdout reports or goes on into the season: over for the first two, both lost it", () => {
    const people = calm(camp([], withStances({ star: stance({ stance: "HOLDOUT", weeks: 5, fines: 35 * 60_000 }), rookie: stance({ stance: "HOLD_IN", rookieDeal: true, weeks: 5 }) })));
    const rookieEnds = { player: playerId("rookie"), team: TA.id, stance: "HOLD_IN", how: "FIRST_GAME" };
    let reported = 0, wentOn = 0;
    for (let i = 0; i < 20; i++) {
      const r = day(structuredClone(people), LAST_DAY, `last-${i}`)!;
      const ended = of(r.events, "PLAYER_STANCE_ENDED").map((e) => e.payload);
      for (const e of of(r.events, "MORALE_CHANGED")) expect(e.payload).toMatchObject({ reason: "STANCE_LOST" });
      const listed = hasNotReported(r.people.teams[0]!, "star");
      if (ended.length === 2) {
        reported += 1;
        expect(ended).toEqual([rookieEnds, {
          player: playerId("star"), team: TA.id, stance: "HOLDOUT", how: "GAVE_IN", fines: 42 * 60_000, bonusTaken: Math.round(0.25 * yearBonus(dealOf(STAR), SEASON)),
        }]);
        expect(r.people.playerMemory!.personality!.stances).toBeUndefined();
        expect(listed).toBe(false);
      } else {
        wentOn += 1;
        expect(ended).toEqual([rookieEnds]);
        expect(Object.keys(r.people.playerMemory!.personality!.stances!)).toEqual(["star"]);
        expect(listed).toBe(true);
      }
    }
    expect(reported).toBeGreaterThan(0);
    expect(wentOn).toBeGreaterThan(0);
  });

  it("with the trade market on, his team may shop him instead of waiting, a rebuilding team more; once it does it goes on shopping him; without the market it waits", () => {
    const rebuilding = (extra: Partial<StanceMemory> = {}, team: Partial<Team> = { direction: "REBUILD" }): LeaguePeople => {
      const people = camp([], withStances({ star: stance({ stance: "HOLDOUT", weeks: 1, leverage: 0.5, ...extra }) }));
      return { ...people, teams: people.teams.map((t) => (t.id === TA.id ? { ...t, ...team } : t)) };
    };
    const answerOf = (r: ReturnType<typeof day>) => of(r!.events, "STANCE_ANSWERED").map((e) => e.payload.answer);
    const seeds = Array.from({ length: 60 }, (_, i) => `shop-${i}`);
    const shops = (team?: Partial<Team>) => seeds.map((seed) => ({ seed, r: day(rebuilding({}, team), CAMP_WEEK_1, seed, true)! })).filter(({ r }) => answerOf(r)[0] === "SHOP");
    const shopped = shops();
    expect(shopped.length).toBeGreaterThan(0);
    expect(shopped.length).toBeLessThan(seeds.length);
    // A team's buy, hold or sell is last season's in camp, so it moves nothing there: only a rebuild does.
    const held = shops({});
    expect(held.length).toBeLessThan(shopped.length);
    expect(shops({ stance: "SELL" }).map((x) => x.seed)).toEqual(held.map((x) => x.seed));
    for (const { r } of shopped) {
      expect(of(r.events, "STANCE_ANSWERED")[0]!.payload).toMatchObject({ team: TA.id, stance: "HOLDOUT", authority: "GM", decidedBy: "NPC" });
      const s = r.people.playerMemory!.personality!.stances?.star;
      if (s) expect(s.answer).toBe("SHOP"); // else he gave in the same day
    }
    // Shopping stands; the same weeks with no trade market, his team only waits.
    for (const seed of seeds) {
      expect(answerOf(day(rebuilding({ answer: "SHOP" }), CAMP_WEEK_1, seed, true))).toEqual(["SHOP"]);
      expect(answerOf(day(rebuilding(), CAMP_WEEK_1, seed))).toEqual(["WAIT"]);
    }
    // A team already shopping him because he asked out (§5) shops him over his stance too.
    const asked = rebuilding();
    asked.playerMemory!.personality!.requests = { star: { team: String(TA.id), stance: "TRADE_REQUEST", cause: "money", public: false, since: REPORTING, weeks: 1, fines: 0, answer: "SHOP" } };
    for (const seed of seeds.slice(0, 10)) expect(answerOf(day(structuredClone(asked), CAMP_WEEK_1, seed, true))).toEqual(["SHOP"]);
  });

  it("a man who leaves his team ends his stance that day: traded, released or retired, his mood untouched", () => {
    const people = camp([], withStances({ star: stance({ stance: "HOLDOUT" }), rookie: stance({ stance: "HOLD_IN" }), tagged: stance({ stance: "HOLDOUT", tagged: true }) }));
    const moved: LeaguePeople = {
      ...people,
      players: people.players
        .filter((p) => String(p.bio.id) !== "tagged")
        .map((p) => (String(p.bio.id) === "star" ? { ...p, teamId: TB.id } : String(p.bio.id) === "rookie" ? (({ teamId: _t, ...rest }) => rest)(p) as PlayerState : p)),
    };
    const r = day(moved, at("TRAINING_CAMP", 2, 3))!;
    expect(of(r.events, "PLAYER_STANCE_ENDED").map((e) => [String(e.payload.player), e.payload.how]).sort()).toEqual([["rookie", "RELEASED"], ["star", "TRADED"], ["tagged", "RETIRED"]]);
    expect(of(r.events, "MORALE_CHANGED")).toEqual([]);
    expect(of(r.events, "STANCE_ANSWERED")).toEqual([]);
  });

  it("does nothing on a quiet day: no reporting day, no week's end with a stance, nobody gone", () => {
    expect(day(camp([], withStances({ star: stance({ stance: "HOLDOUT" }) })), at("TRAINING_CAMP", 2, 3))).toBeUndefined();
    expect(day(camp([], withStances({})), CAMP_WEEK_1)).toBeUndefined();
    expect(day(camp([], withStances({})), at("REGULAR_SEASON", 3, 7))).toBeUndefined();
  });
});

// ─── 4. What a stance does ────────────────────────────────────────────────────────────────────────

describe("what a stance does", () => {
  const memory = withStances({ star: stance({ stance: "HOLDOUT" }), rookie: stance({ stance: "HOLD_IN" }), "other-0": stance({ stance: "HOLDOUT", team: String(TA.id) }) });

  it("a holdout is away from his team (his own workouts); a hold-in is with it but does not practice", () => {
    const people = camp([], memory);
    const weeks = playerWeeks(people, ctxAt(CAMP_WEEK_1), []);
    expect(weeks.get("star")).toMatchObject({ withTeam: false, practiced: 0 });
    expect(weeks.get("rookie")).toMatchObject({ withTeam: true, practiced: 0 });
    expect(weeks.get("depth-0")).toMatchObject({ withTeam: true, practiced: 1 });
    // A stance against a team he is not on does nothing.
    expect(weeks.get("other-0")).toMatchObject({ withTeam: true, practiced: 1 });
  });

  it("keeps both off the depth chart, so their backups take the camp snaps; a hold-in is back on it for the first game", () => {
    const people = camp([], memory);
    expect([...offChartForStances(people, CAMP_WEEK_1, RULES)!].sort()).toEqual(["rookie", "star"]);
    expect([...offChartForStances(people, LAST_DAY, RULES)!]).toEqual(["star"]);
    expect(campStanceWeek(memory, "rookie", String(TA.id), LAST_DAY, RULES)).toEqual({ away: false, offChart: false });
    expect(campStanceWeek(memory, "star", String(TB.id), CAMP_WEEK_1, RULES)).toBeUndefined();
    expect(offChartForStances(camp(), CAMP_WEEK_1, RULES)).toBeUndefined();
  });
});

describe("the league year's answer: extending him at his price (ADR-105 §4)", () => {
  // One team of the 53's shape, every man paid by his rating, and a star receiver, its best, paid far less in the
  // second of his deal's three years: it wants him for the years ahead as camp's extensions want a man. It won every game
  // last season, so it talks at once.
  const rate: Rate = (p) => p.attributes.values["ovr"] ?? 50;
  const steps = leagueYearSteps({ rate, cap, scouting: () => 100 });
  const answer = steps.find((s) => s.id === "stance-extensions")!;
  function team53(): LeaguePeople {
    const men: PlayerState[] = [];
    const contracts: PlayerContract[] = [];
    for (const pos of Object.keys(WANTED) as Position[]) {
      for (let i = 0; i < WANTED[pos]; i++) {
        const star = pos === "WR" && i === 0;
        const id = star ? "star" : `${pos}-${i}`;
        const ovr = star ? 82 : 66 - 2 * i;
        men.push({
          bio: { id: playerId(id), displayName: id, position: pos, age: star ? 25 : 27, heightIn: 74, weightLb: 230, draft: "UDFA", creditedSeasons: star ? 3 : 5 },
          attributes: { kind: "true", values: { ovr }, traits: new Set<string>() },
          condition: { stamina: 100, morale: 0 }, personality: { needs: {}, type: "quiet" }, teamId: TA.id,
        });
        const apy = star ? 2_000_000 : Math.max(minimumSalary(SEASON - 1, 5, cap), 20_000 * Math.max(0, ovr - 50) ** 2);
        contracts.push(veteranContract({
          player: playerId(id), team: TA.id, season: SEASON - 1, signedAt: { ...SIGNED, season: SEASON - 2 }, apy, years: 3, bonusShare: 0.2,
          guaranteedYears: 0, minimum: (k) => minimumSalary(SEASON - 1 + k, 5 + k, cap),
        }));
      }
    }
    return {
      teams: [{ ...TA, roster: men.map((p) => p.bio.id), depthChart: {} }], players: men, picks: [], classes: [], freeAgents: [], contracts, deadMoney: [],
      staff: [gmOf(TA, 17, 0)], playerMemory: { ...emptyMemory(), personality: emptyPersonalityMemory() },
    };
  }
  const holding = (s: Partial<StanceMemory> & Pick<StanceMemory, "stance">): LeaguePeople => {
    const people = team53();
    return { ...people, playerMemory: { ...people.playerMemory!, personality: withStances({ star: stance(s) }) } };
  };
  const run = (people: LeaguePeople, d = CAMP_WEEK_1, seed = "answer") => answer.run(people, ctxAt(d, seed));

  it("gives a little more each week he holds out, and extends him once his ask is within its limit; a hold-in too", () => {
    const by = [0, 1, 2, 3, 4, 5].map((weeks) => run(holding({ stance: "HOLDOUT", weeks })));
    const first = by.findIndex((r) => r !== undefined);
    expect(first).toBeGreaterThanOrEqual(0);
    for (const r of by.slice(first)) expect(r).toBeDefined();
    const r = by[first]!;
    const signed = of(r.events, "CONTRACT_SIGNED");
    expect(signed.map((e) => [String(e.payload.player), e.payload.kind, e.payload.team])).toEqual([["star", "EXTENSION", TA.id]]);
    const deals = r.people.contracts!.filter((c) => String(c.player) === "star");
    const fresh = deals.find((c) => c.kind === "EXTENSION")!;
    expect(compareStamps(fresh.signedAt, CAMP_WEEK_1)).toBe(0);
    expect(fresh.years[0]!.season).toBe(SEASON);
    // The old deal keeps the year it has paid before this season, nothing after.
    expect(deals.find((c) => c.kind !== "EXTENSION")!.years.map((y) => y.season)).toEqual([SEASON - 1]);
    expect(run(holding({ stance: "HOLD_IN", weeks: first }))).toBeDefined();
  });

  it("talks when it comes to the table: a team that lost and is rebuilding seldom does, by its own draw each week", () => {
    const people = holding({ stance: "HOLDOUT", weeks: 5 });
    const waits: LeaguePeople = { ...people, staff: [gmOf(TA, 2, 15)], teams: people.teams.map((t) => ({ ...t, direction: "REBUILD" as const })) };
    const weeks = Array.from({ length: 20 }, (_, i) => `talks-${i}`);
    const signed = (p: LeaguePeople, d?: CalendarStamp) => weeks.filter((seed) => run(p, d, seed) !== undefined);
    expect(signed(people).length).toBeGreaterThan(15);
    const once = signed(waits);
    expect(once.length).toBeLessThan(5);
    expect(signed(waits)).toEqual(once); // the same draw again
    expect(signed({ ...waits, staff: [gmOf(TA, 9, 8)] }).length).toBeGreaterThan(once.length);
  });

  it("never a tagged man, never a man with no stance, and only at a week's end of camp, the preseason or the season but its last", () => {
    expect(run(holding({ stance: "HOLDOUT", weeks: 5, tagged: true }))).toBeUndefined();
    expect(run(team53())).toBeUndefined();
    expect(run(holding({ stance: "HOLDOUT", weeks: 5 }), at("TRAINING_CAMP", 2, 3))).toBeUndefined();
    expect(run(holding({ stance: "HOLDOUT", weeks: 5 }), at("REGULAR_SEASON", 2, 3))).toBeUndefined();
    expect(run(holding({ stance: "HOLDOUT", weeks: 5 }), at("REGULAR_SEASON", 2, 7))).toBeDefined();
    expect(run(holding({ stance: "HOLDOUT", weeks: 5 }), at("REGULAR_SEASON", 18, 7))).toBeUndefined();
    expect(run(holding({ stance: "HOLDOUT", weeks: 5 }), at("PLAYOFFS", 1, 7))).toBeUndefined();
  });

  it("may use the room his team keeps in reserve; his deal's second year counts the room it leaves this season and what it could clear next March", () => {
    const people = holding({ stance: "HOLDOUT", weeks: 5 });
    // Dead money that leaves the team so much under the cap with his new deal on its books, this season and next.
    const left = (now: number, next: number, on = people): LeaguePeople => {
      const signed = run(on)!.people.contracts!;
      return {
        ...on,
        deadMoney: [[SEASON, now], [SEASON + 1, next]].map(([season, room]) => ({
          team: TA.id, player: playerId("gone"), season: season!, reason: "RELEASED" as const, amount: cap(season!) - teamCapTotal(TA.id, season!, signed, [], { top51: true }).total - room!,
        })),
      };
    };
    const types = (p: LeaguePeople) => run(p)?.events.map((e) => e.type);
    // Two million left, under every team's reserve: signed. A dollar over the cap, with no other deal here to restructure: not.
    expect(capPlan(0).cushion).toBeGreaterThan(2_000_000);
    expect(types(left(2_000_000, 20_000_000))).toEqual(["CONTRACT_SIGNED"]);
    expect(types(left(-1, 20_000_000))).toBeUndefined();
    // Six million short next season: enough rolls over from this one, or it does not.
    expect(types(left(10_000_000, -6_000_000))).toEqual(["CONTRACT_SIGNED"]);
    expect(types(left(2_000_000, -6_000_000))).toBeUndefined();
    // As short, with a teammate's pay it could move into bonus next March, as a team short of room does then: signed, and his deal is not touched now.
    const mate = dealOf({ id: "QB-0", ovr: 66, age: 27, cs: 5, apy: 20_000_000, from: SEASON - 1, years: 5 });
    const tight = left(2_000_000, -6_000_000, { ...people, contracts: people.contracts!.map((c) => (String(c.player) === "QB-0" ? mate : c)) });
    expect(types(tight)).toEqual(["CONTRACT_SIGNED"]);
    expect(run(tight)!.people.contracts!.find((c) => String(c.player) === "QB-0")).toBe(mate);
    // Further over than all of that could clear: not.
    expect(types({ ...tight, deadMoney: tight.deadMoney!.map((d) => (d.season > SEASON ? { ...d, amount: d.amount + 60_000_000 } : d)) })).toBeUndefined();
  });

  /** The same people with the star this old and this far into his career (28 with six seasons: on a deal he signed as a veteran), on a team with this course. */
  const veteran = (people: LeaguePeople, direction?: TeamDirection, age = 28, creditedSeasons = 6): LeaguePeople => ({
    ...people,
    teams: people.teams.map((t) => (direction ? { ...t, direction } : t)),
    players: people.players.map((p) => (String(p.bio.id) === "star" ? { ...p, bio: { ...p.bio, age, creditedSeasons } } : p)),
  });

  it("gives an older starter on a deal he signed as a veteran a raise for this season and no more years, unless it is set to rebuild; a younger one years", () => {
    const old = team53().contracts!.find((c) => String(c.player) === "star")!;
    const left = old.years.filter((y) => y.season >= SEASON);
    const by = [0, 1, 2, 3, 4, 5].map((weeks) => run(veteran(holding({ stance: "HOLDOUT", weeks, leverage: 0.8 }), "CONTEND")));
    const first = by.findIndex((r) => r !== undefined);
    expect(first).toBeGreaterThan(0); // not at the first asking
    for (const r of by.slice(first)) expect(r).toBeDefined();
    const r = by[first]!;
    expect(of(r.events, "CONTRACT_SIGNED").map((e) => [String(e.payload.player), e.payload.kind])).toEqual([["star", "EXTENSION"]]);
    const deals = r.people.contracts!.filter((c) => String(c.player) === "star");
    expect(deals.find((c) => c.kind !== "EXTENSION")!.years.map((y) => y.season)).toEqual([SEASON - 1]);
    const fresh = deals.find((c) => c.kind === "EXTENSION")!;
    expect(fresh.years.map((y) => y.season)).toEqual(left.map((y) => y.season));
    expect(fresh.years[0]!.baseSalary).toBeGreaterThan(left[0]!.baseSalary);
    expect(fresh.years[0]!.guarantees).toEqual({ fullyGuaranteed: true });
    expect(fresh.years[0]!.signingBonusProration).toBe(left[0]!.signingBonusProration);
    expect(fresh.years.slice(1).map((y) => [y.baseSalary, y.signingBonusProration])).toEqual(left.slice(1).map((y) => [y.baseSalary, y.signingBonusProration]));
    // A team set to rebuild gives him nothing: it shops him or waits. One on its way, or with no course yet, gives him the raise.
    const years = (p: LeaguePeople) => of(run(p)?.events ?? [], "CONTRACT_SIGNED").map((e) => e.payload.years);
    const at28 = (course?: TeamDirection, age = 28) => years(veteran(holding({ stance: "HOLDOUT", weeks: 5, leverage: 0.8 }), course, age));
    expect(at28("REBUILD")).toEqual([]);
    for (const course of ["RETOOL", undefined] as const) expect(at28(course)).toEqual([left.length]);
    // Young enough for the years after the ones his deal has: it extends him, on any team.
    for (const course of ["CONTEND", "REBUILD"] as const) expect(at28(course, 24)[0]).toBeGreaterThan(left.length);
    // On his first deal, his rookie deal however long it has run, he is young enough four years longer, by the market's own age rule.
    const rookie = (age: number, course: TeamDirection): LeaguePeople => {
      const people = veteran(holding({ stance: "HOLDOUT", weeks: 5, leverage: 0.8 }), course, age);
      return { ...people, contracts: people.contracts!.map((c) => (String(c.player) === "star" ? { ...c, kind: "ROOKIE" as const } : c)) };
    };
    for (const course of ["CONTEND", "REBUILD"] as const) expect(years(rookie(28, course))[0]).toBeGreaterThan(left.length);
    // Past it he gets nothing, whatever the course: no team reworks a first deal for one season.
    for (const course of ["CONTEND", "REBUILD"] as const) expect(years(rookie(31, course))).toEqual([]);
  });

  it("notes on the reporting day whom it would give a new deal or a raise, for that day's stances, and only when the players take them", () => {
    const reads = (people: LeaguePeople, campStances: boolean) => {
      const step = leagueYearSteps({ rate: rate, cap, scouting: () => 100, ...(campStances ? { campStances } : {}) }).find((s) => s.id === "stance-extensions")!;
      return step.run(people, ctxAt(REPORTING, "answer"))?.people.playerMemory!.personality!.wanted;
    };
    expect(reads(team53(), true)).toContain("star");
    expect(reads(team53(), true)).not.toContain("WR-5"); // a spare man
    expect(reads(veteran(team53(), "CONTEND"), true)).toContain("star");
    expect(reads(veteran(team53(), "REBUILD"), true)).not.toContain("star");
    expect(reads(team53(), false)).toBeUndefined();
  });
});

describe("his rights count the lost season (Article 8 §1(b))", () => {
  // At the season's end a receiver with three credited seasons, his deal ending, is a restricted free agent; one who
  // held out of a camp under contract has two accrued seasons, so his team holds his exclusive rights.
  const rate: Rate = (p) => p.attributes.values["ovr"] ?? 50;
  const steps = leagueYearSteps({ rate, cap, scouting: () => 100 });
  const reSign = steps.find((s) => s.id === "re-sign")!;
  const OPENS: CalendarStamp = { season: SEASON, ...LEAGUE_YEAR_DAYS.reSignOpens };
  function team53(lost: number): LeaguePeople {
    const men: PlayerState[] = [];
    const contracts: PlayerContract[] = [];
    for (const pos of Object.keys(WANTED) as Position[]) {
      for (let i = 0; i < WANTED[pos]; i++) {
        const young = pos === "WR" && i === 0;
        const id = young ? "young" : `${pos}-${i}`;
        const ovr = young ? 74 : 66 - 2 * i;
        const cs = young ? 3 : 5;
        men.push({
          bio: { id: playerId(id), displayName: id, position: pos, age: young ? 25 : 27, heightIn: 74, weightLb: 230, draft: "UDFA", creditedSeasons: cs },
          attributes: { kind: "true", values: { ovr }, traits: new Set<string>() },
          condition: { stamina: 100, morale: 0 }, personality: { needs: {}, type: "quiet" }, teamId: TA.id,
        });
        const from = young ? SEASON - 2 : SEASON;
        contracts.push(veteranContract({
          player: playerId(id), team: TA.id, season: from, signedAt: { ...SIGNED, season: from - 1 }, apy: young ? 900_000 : Math.max(minimumSalary(SEASON, cs, cap), 20_000 * Math.max(0, ovr - 50) ** 2),
          years: 3, bonusShare: 0, guaranteedYears: 0, minimum: (k) => minimumSalary(from + k, Math.max(0, cs - (SEASON - from) + k), cap),
        }));
      }
    }
    const personality = lost > 0 ? { ...emptyPersonalityMemory(), accruedLost: { young: lost } } : emptyPersonalityMemory();
    return {
      teams: [{ ...TA, roster: men.map((p) => p.bio.id), depthChart: {} }], players: men, picks: [], classes: [], freeAgents: [], contracts, deadMoney: [],
      playerMemory: { ...emptyMemory(), personality },
    };
  }
  const kindsFor = (lost: number) => of(reSign.run(team53(lost), ctxAt(OPENS, "rights"))?.events ?? [], "CONTRACT_SIGNED")
    .filter((e) => String(e.payload.player) === "young").map((e) => e.payload.kind);

  it("an exclusive-rights tender for the man short a season; none for the restricted free agent he would otherwise be", () => {
    expect(kindsFor(1)).toEqual(["ERFA_TENDER"]);
    expect(kindsFor(0)).not.toContain("ERFA_TENDER");
  });
});

// ─── 5 and 6. In the season's walk ────────────────────────────────────────────────────────────────

describe("in the season's walk", () => {
  const FIRST_GAME: CalendarStamp = { season: WALK_SEASON, phase: "REGULAR_SEASON", week: 1, day: 7 };
  const MID_CAMP: CalendarStamp = { season: WALK_SEASON, phase: "TRAINING_CAMP", week: 2, day: 7 };
  const on = runSeason({ ...walk, personality: { holdouts: true }, people: walkPeople(), stopAfter: FIRST_GAME });
  const off = runSeason({ ...walk, personality: {}, people: walkPeople(), stopAfter: FIRST_GAME });
  const events = (r: typeof on, type: FranchiseEvent["type"]) => r.events.filter((e) => e.event.type === type);

  it("takes stances on the reporting day, answers each one each week of camp, and ends them all by camp's last day but a holdout's who goes on", () => {
    const taken = events(on, "PLAYER_STANCE_TAKEN") as (FranchiseEventEnvelope & { event: Taken })[];
    const ended = events(on, "PLAYER_STANCE_ENDED") as (FranchiseEventEnvelope & { event: Ended })[];
    const answered = events(on, "STANCE_ANSWERED") as (FranchiseEventEnvelope & { event: Answered })[];
    expect(taken.length).toBeGreaterThan(5);
    for (const e of taken) expect(isReportingDay(e.at)).toBe(true);
    expect(new Set(taken.map((e) => e.event.payload.stance))).toEqual(new Set(["HOLDOUT", "HOLD_IN"]));
    // Each stance ends once, by camp's last day, or it is a holdout's who went on into the season: still away at the first
    // game's week's end, on his team's reserve list, or settled there; each week it stood, one answer, at the week's end.
    const ends = new Map(ended.map((e) => [String(e.event.payload.player), e]));
    expect(ends.size).toBe(ended.length);
    const wentOn = on.people!.playerMemory!.personality!.stances ?? {};
    for (const t of taken) {
      const id = String(t.event.payload.player);
      const end = ends.get(id);
      if (end === undefined) {
        expect(wentOn[id], id).toMatchObject({ stance: "HOLDOUT", season: { missed: 1 } });
        expect(hasNotReported(on.people!.teams.find((x) => x.id === t.event.payload.team)!, id)).toBe(true);
        continue;
      }
      if (t.event.payload.stance === "HOLD_IN") expect(compareStamps(end.at, { season: WALK_SEASON, phase: "PRESEASON", week: 3, day: 7 })).toBeLessThanOrEqual(0);
      const mine = answered.filter((a) => String(a.event.payload.player) === id);
      for (const a of mine) expect(a.at.day).toBe(7);
      if (["DEAL", "GAVE_IN", "FIRST_GAME"].includes(end.event.payload.how)) expect(mine.at(-1)!.at).toEqual(end.at);
    }
    expect(Object.keys(wentOn).filter((id) => ends.has(id))).toEqual([]);
  });

  it("a deal ends a stance on the day of his extension with his team, and the answer says so", () => {
    const deals = (events(on, "PLAYER_STANCE_ENDED") as (FranchiseEventEnvelope & { event: Ended })[]).filter((e) => e.event.payload.how === "DEAL");
    const signed = events(on, "CONTRACT_SIGNED") as (FranchiseEventEnvelope & { event: Extract<FranchiseEvent, { type: "CONTRACT_SIGNED" }> })[];
    expect(deals.length).toBeGreaterThan(0);
    for (const d of deals) {
      const id = String(d.event.payload.player);
      expect(signed.some((s) => String(s.event.payload.player) === id && s.event.payload.kind === "EXTENSION" && s.event.payload.team === d.event.payload.team
        && compareStamps(s.at, d.at) === 0)).toBe(true);
      const answer = (events(on, "STANCE_ANSWERED") as (FranchiseEventEnvelope & { event: Answered })[])
        .find((a) => String(a.event.payload.player) === id && compareStamps(a.at, d.at) === 0)!;
      expect(answer.event.payload.answer).toBe("EXTEND");
    }
  });

  it("keeps a man holding out or in off his team's depth chart mid-camp", () => {
    const mid = runSeason({ ...walk, personality: { holdouts: true }, people: walkPeople(), stopAfter: MID_CAMP });
    const stances = mid.people!.playerMemory!.personality!.stances ?? {};
    expect(Object.keys(stances).length).toBeGreaterThan(0);
    for (const [id, s] of Object.entries(stances)) {
      const team = mid.people!.teams.find((t) => String(t.id) === s.team)!;
      const listed = Object.values(team.depthChart).flat().map(String);
      expect(listed, id).not.toContain(id);
    }
  });

  it("stopped mid-camp and carried on through a save gives the straight walk", () => {
    const first = runSeason({ ...walk, personality: { holdouts: true }, people: walkPeople(), stopAfter: MID_CAMP });
    const p = first.people!;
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
    expect(loaded.development!.people.playerMemory!.personality!.holdouts).toBe(true);
    const second = runSeason({
      ...walk, personality: { holdouts: true },
      people: { ...p, ...loaded.development!.people, contracts: p.contracts!, deadMoney: p.deadMoney!, freeAgents: p.freeAgents, staff: p.staff! },
      resumeFrom: loaded.save.world.season!, stepsDoneThrough: loaded.save.calendar, resumeEvents: loaded.development!.events, stopAfter: FIRST_GAME,
    });
    // The league year's events before the stop are not in the save's players' events, so the count runs otherwise: day and event, no count.
    const stanceEvents = (r: typeof on) => r.events
      .filter((e) => ["PLAYER_STANCE_TAKEN", "PLAYER_STANCE_ENDED", "STANCE_ANSWERED"].includes(e.event.type)).map((e) => ({ at: e.at, event: e.event }));
    expect(JSON.stringify(stanceEvents(second))).toBe(JSON.stringify(stanceEvents(on)));
    expect(second.people!.playerMemory!.personality).toEqual(on.people!.playerMemory!.personality);
  });

  it("switched off, is today's walk, event for event, whether left out or set to false", () => {
    const no = runSeason({ ...walk, personality: { holdouts: false }, people: walkPeople(), stopAfter: FIRST_GAME });
    expect(JSON.stringify(no.events)).toBe(JSON.stringify(off.events));
    expect(JSON.stringify(no.people)).toBe(JSON.stringify(off.people));
    expect(off.events.some((e) => e.event.type === "PLAYER_STANCE_TAKEN")).toBe(false);
  });
});
