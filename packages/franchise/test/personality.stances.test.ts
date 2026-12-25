/**
 * ADR-105 §4 (build step 2): camp's holdouts and hold-ins, with `personality: { holdouts: true }`:
 *  1. the real rules' sizes: camp's fines by league year and deal, the bonus a team may take back after so many
 *     days away, the team's limit at his price, and camp's days;
 *  2. the chances move as §3 and §4 say: a stance more likely the bigger his grievance and leverage and the
 *     unhappier and more volatile he is, less likely the stronger his bond; staying away less likely the more it
 *     costs him and when he is short of free agency; giving in more likely as the fines add up and the first game
 *     nears;
 *  3. the step on its days: the reporting day (only men a new deal could replace, underpaid and healthy, over a
 *     deal they have played under or a tag; a tagged man always away; a holdout under contract loses the accrued
 *     season), each week's end (the team's answer, the fines, giving in), camp's last day (a hold-in plays, a
 *     holdout reports), a man who leaves his team, and quiet days;
 *  4. what a stance does: the players' week (away, or with the team without practicing) and the depth chart; the
 *     league year extends him at his price within its limit, and his rights count the lost season;
 *  5. in the season's walk: every stance answered each week of camp and over by camp's last day, a deal ending one
 *     on the day of his extension; stopped in camp and carried on through a save gives the straight walk;
 *  6. off (absent, or false), the walk is today's, event for event.
 */
import { describe, expect, it } from "vitest";
import {
  ATTRIBUTE_REGISTRY_V1, DEFAULT_LEAGUE_RULES, compareStamps, playerId,
  type AttributeMap, type CalendarStamp, type FranchiseEvent, type FranchiseEventEnvelope, type PlayerContract, type PlayerState,
  type Position, type SeasonState, type Team,
} from "@ff/contracts";
import {
  CAMP_STANCE, PERSONALITY_STEP_PREFIX, PLAYER_STEP_PREFIX, bonusBackShare, buildLeague, campFinePerDay, campStanceChance, campStanceWeek,
  campWeeks, capForecast, emptyPersonalityMemory, giveInChance, holdoutChance, isCampsLastDay, isReportingDay, leagueYearSteps, makeSave,
  minimumSalary, offChartForStances, readSave, runSeason, stanceLimit, stanceStep, tagContract, veteranContract, yearBonus,
  type LeaguePeople, type PersonalityMemory, type StanceMemory,
} from "../src/index.js";
import { LEAGUE_YEAR_DAYS } from "../src/cap/leagueYear.js";
import { emptyMemory } from "../src/players/types.js";
import { playerWeeks } from "../src/players/steps.js";
import { WANTED, type Rate } from "../src/draft/board.js";
import { SEASON as WALK_SEASON, league, resolve, startingPeople } from "./playersWorld.js";

const RULES = DEFAULT_LEAGUE_RULES;
const cap = capForecast("stance-cap");
const SEASON = 2026;
const at = (phase: CalendarStamp["phase"], week: number, day: number, season = SEASON): CalendarStamp => ({ season, phase, week, day });
const REPORTING = at("TRAINING_CAMP", 1, 1);
const CAMP_WEEK_1 = at("TRAINING_CAMP", 1, 7);
const LAST_DAY = at("PRESEASON", 3, 7);
const ctxAt = (day: CalendarStamp, seed = "stances") => ({ day, season: day.season, seed, rules: RULES, state: { standings: [] } as unknown as SeasonState, games: [] });

type Taken = Extract<FranchiseEvent, { type: "PLAYER_STANCE_TAKEN" }>;
type Ended = Extract<FranchiseEvent, { type: "PLAYER_STANCE_ENDED" }>;
type Answered = Extract<FranchiseEvent, { type: "STANCE_ANSWERED" }>;
type Morale = Extract<FranchiseEvent, { type: "MORALE_CHANGED" }>;
const of = <T extends FranchiseEvent["type"]>(events: readonly FranchiseEvent[], type: T) => events.filter((e) => e.type === type) as Extract<FranchiseEvent, { type: T }>[];

// ─── A small camp: one team's receivers, a second team for a trade ─────────────────────────────────

const ACTIVE = Object.values(ATTRIBUTE_REGISTRY_V1.attributes).filter((d) => d.status === "active").map((d) => String(d.id));
const [TA, TB] = buildLeague("stance-world").teams as [Team, Team];
const SIGNED: CalendarStamp = { season: 2024, phase: "OFF_RESET_FA", week: 2, day: 1 };

interface Man {
  id: string; ovr: number; age: number; cs: number; team?: Team;
  /** His deal: pay a year, its first season and length (to 2026 by default), its kind; "TAG" a franchise tag for 2026. */
  apy: number; from?: number; years?: number; kind?: "VETERAN" | "ROOKIE" | "TAG";
  volatility?: number; morale?: number; hurt?: boolean;
}
function man(m: Man): PlayerState {
  const values: AttributeMap = Object.fromEntries(ACTIVE.map((a) => [a, m.ovr]));
  values["volatility"] = m.volatility ?? 50;
  return {
    bio: { id: playerId(m.id), displayName: m.id, position: "WR", age: m.age, heightIn: 74, weightLb: 200, draft: { year: SEASON - m.cs, round: 1, pick: 20 }, creditedSeasons: m.cs },
    attributes: { kind: "true", values, traits: new Set<string>() },
    condition: {
      stamina: 100, morale: m.morale ?? 0,
      ...(m.hurt ? { injury: { kind: "HAMSTRING", weeksRemaining: 6, playable: false, setting: "AWAY" as const, band: "LONG" as const, since: at("OFF_SUMMER", 5, 7) } } : {}),
    },
    personality: { needs: {}, type: "quiet" },
    teamId: (m.team ?? TA).id,
  };
}
function dealOf(m: Man): PlayerContract {
  const team = (m.team ?? TA).id;
  if (m.kind === "TAG") {
    return tagContract({ player: playerId(m.id), team, season: SEASON, signedAt: at("OFF_EVAL", 3, 1, 2025), position: "WR", kind: "FRANCHISE_TAG", cap: cap(SEASON) });
  }
  const from = m.from ?? SEASON - 2;
  const years = m.years ?? SEASON - from + 1;
  const c = veteranContract({
    player: playerId(m.id), team, season: from, signedAt: { ...SIGNED, season: from - 1 }, apy: m.apy, years, bonusShare: 0.2, guaranteedYears: 1,
    minimum: (i) => minimumSalary(from + i, Math.max(0, m.cs - (SEASON - from) + i), cap),
  });
  return m.kind === "ROOKIE" ? { ...c, kind: "ROOKIE" } : c;
}
/** The stars: the best receivers, paid far below the rest (who are paid $40M a year), in their deals' last year. */
const STAR: Man = { id: "star", ovr: 90, age: 27, cs: 5, apy: 15_000_000, volatility: 100, morale: -100 };
const ROOKIE: Man = { id: "rookie", ovr: 89, age: 25, cs: 3, apy: 1_100_000, kind: "ROOKIE", volatility: 100, morale: -100 };
const YOUNG: Man = { id: "young", ovr: 89, age: 23, cs: 1, apy: 1_000_000, kind: "ROOKIE", from: SEASON - 1, years: 4, volatility: 100, morale: -100 };
const TAGGED: Man = { id: "tagged", ovr: 88, age: 28, cs: 6, apy: 0, kind: "TAG", volatility: 100, morale: -100 };
const HURT: Man = { id: "hurt", ovr: 90, age: 27, cs: 5, apy: 15_000_000, volatility: 100, morale: -100, hurt: true };
const PAID: Man = { id: "paid", ovr: 87, age: 27, cs: 5, apy: 60_000_000, volatility: 100, morale: -100 };
const DEPTH: Man[] = Array.from({ length: 8 }, (_, i) => ({ id: `depth-${i}`, ovr: 50, age: 27, cs: 5, apy: 40_000_000 }));
const OTHER: Man[] = Array.from({ length: 4 }, (_, i) => ({ id: `other-${i}`, ovr: 50, age: 27, cs: 5, apy: 40_000_000, team: TB }));

function camp(extra: Man[] = [], memory: PersonalityMemory = emptyPersonalityMemory()): LeaguePeople {
  const men = [STAR, ROOKIE, YOUNG, TAGGED, HURT, PAID, ...DEPTH, ...OTHER, ...extra];
  const players = men.map(man);
  const onTeam = (t: Team) => men.filter((m) => (m.team ?? TA).id === t.id).map((m) => playerId(m.id));
  return {
    teams: [TA, TB].map((t) => ({ ...t, roster: onTeam(t), depthChart: { WR: onTeam(t) } })),
    players, picks: [], classes: [], freeAgents: [], contracts: men.map(dealOf), deadMoney: [],
    playerMemory: { ...emptyMemory(), personality: memory },
  };
}
const stance = (s: Partial<StanceMemory> & Pick<StanceMemory, "stance">): StanceMemory => ({
  team: String(TA.id), cause: "money", public: true, since: REPORTING, weeks: 0, fines: 0, ...s,
});
const withStances = (stances: Record<string, StanceMemory>, extra?: Partial<PersonalityMemory>): PersonalityMemory =>
  ({ ...emptyPersonalityMemory(), holdouts: true, stances, ...extra });
const day = (people: LeaguePeople, d: CalendarStamp, seed?: string) => stanceStep().run(people, ctxAt(d, seed));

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
  const typical = { grievance: 1, leverage: 1, mood: 0, volatility: 50, bond: 0 };
  it("a stance: more likely the bigger his grievance and leverage, the unhappier and more volatile he is; less the stronger his bond", () => {
    const p = campStanceChance(typical);
    expect(campStanceChance({ ...typical, grievance: 2 })).toBeGreaterThan(p);
    expect(campStanceChance({ ...typical, leverage: 0.25 })).toBeLessThan(p);
    expect(campStanceChance({ ...typical, mood: -80 })).toBeGreaterThan(p);
    expect(campStanceChance({ ...typical, mood: 80 })).toBe(p); // only unhappiness counts
    expect(campStanceChance({ ...typical, volatility: 90 })).toBeGreaterThan(p);
    expect(campStanceChance({ ...typical, bond: 0.5 })).toBeLessThan(p);
    // Rare with no grievance at all (and the step never rolls for a man without one).
    expect(campStanceChance({ ...typical, grievance: 0 })).toBeLessThan(0.02);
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

  it("on camp's last day a hold-in plays without a new deal and a holdout reports: both lost it", () => {
    const people = camp([], withStances({ star: stance({ stance: "HOLDOUT", weeks: 5, fines: 35 * 60_000 }), rookie: stance({ stance: "HOLD_IN", rookieDeal: true, weeks: 5 }) }));
    const r = day({ ...people, players: people.players.map((p) => ({ ...p, condition: { ...p.condition, morale: 0 } })) }, LAST_DAY)!;
    const ended = of(r.events, "PLAYER_STANCE_ENDED").map((e) => e.payload);
    expect(ended).toEqual([
      { player: playerId("rookie"), team: TA.id, stance: "HOLD_IN", how: "FIRST_GAME" },
      { player: playerId("star"), team: TA.id, stance: "HOLDOUT", how: "GAVE_IN", fines: 42 * 60_000, bonusTaken: Math.round(0.25 * yearBonus(dealOf(STAR), SEASON)) },
    ]);
    for (const e of of(r.events, "MORALE_CHANGED")) expect(e.payload).toMatchObject({ reason: "STANCE_LOST" });
    expect(r.people.playerMemory!.personality!.stances).toBeUndefined();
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
  // second of his deal's three years: it wants him for the years ahead as camp's extensions want a man.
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
          bio: { id: playerId(id), displayName: id, position: pos, age: 27, heightIn: 74, weightLb: 230, draft: "UDFA", creditedSeasons: 5 },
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
      playerMemory: { ...emptyMemory(), personality: emptyPersonalityMemory() },
    };
  }
  const holding = (s: Partial<StanceMemory> & Pick<StanceMemory, "stance">): LeaguePeople => {
    const people = team53();
    return { ...people, playerMemory: { ...people.playerMemory!, personality: withStances({ star: stance(s) }) } };
  };
  const run = (people: LeaguePeople, d = CAMP_WEEK_1) => answer.run(people, ctxAt(d, "answer"));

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

  it("never a tagged man, never a man with no stance, and only at a week's end of camp or the preseason", () => {
    expect(run(holding({ stance: "HOLDOUT", weeks: 5, tagged: true }))).toBeUndefined();
    expect(run(team53())).toBeUndefined();
    expect(run(holding({ stance: "HOLDOUT", weeks: 5 }), at("TRAINING_CAMP", 2, 3))).toBeUndefined();
    expect(run(holding({ stance: "HOLDOUT", weeks: 5 }), at("REGULAR_SEASON", 2, 7))).toBeUndefined();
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
  // The players' test league, every man on a three-year deal priced by his rating, and in each team its best man at
  // three positions, much the best there, paid below the others there (veterans overpaid), two years from his deal's
  // end (so camp's extensions, for men in their deals' last year, pass him by), unhappy and volatile. The players'
  // steps run, so the depth charts are set each week.
  const rate: Rate = (p) => p.attributes.values["speed"] ?? 50;
  const STARS = new Set<Position>(["QB", "TE", "DE"]);
  const price = (ovr: number) => Math.round(4_000 * Math.max(0, ovr - 45) ** 2 / 1000) * 1000;
  function walkPeople(): LeaguePeople {
    const start = startingPeople();
    const contracts: PlayerContract[] = [];
    const stars = new Set<string>();
    const seconds = new Set<string>();
    for (const t of start.teams) for (const pos of STARS) { stars.add(String(t.depthChart[pos]![0])); seconds.add(String(t.depthChart[pos]![1])); }
    const players = start.players.map((p) => {
      if (p.teamId === undefined) return p;
      const id = String(p.bio.id);
      const star = stars.has(id);
      const cs = p.bio.creditedSeasons ?? 0;
      const apy = star ? 9_000_000 : seconds.has(id) ? 16_000_000 : STARS.has(p.bio.position) ? 11_000_000 : Math.max(minimumSalary(WALK_SEASON, cs), price(rate(p)));
      contracts.push(veteranContract({
        player: p.bio.id, team: p.teamId, season: WALK_SEASON - 1, signedAt: { ...SIGNED, season: WALK_SEASON - 2 }, apy, years: 3, bonusShare: 0.2,
        guaranteedYears: 1, minimum: (k) => minimumSalary(WALK_SEASON - 1 + k, Math.max(0, cs - 1 + k)),
      }));
      if (!star) return p;
      const values = Object.fromEntries(Object.entries(p.attributes.values).map(([k, v]) => [k, k === "volatility" ? 100 : (v ?? 0) + 12]));
      return { ...p, attributes: { ...p.attributes, values }, condition: { ...p.condition, morale: -100 } };
    });
    return { ...start, players, contracts, deadMoney: [] };
  }
  const walk = {
    league, season: WALK_SEASON, seed: league.seed, resolve, players: { development: true, injuries: true }, leagueYear: { rate, cap }, through: "YEAR" as const,
  };
  const FIRST_GAME: CalendarStamp = { season: WALK_SEASON, phase: "REGULAR_SEASON", week: 1, day: 7 };
  const MID_CAMP: CalendarStamp = { season: WALK_SEASON, phase: "TRAINING_CAMP", week: 2, day: 7 };
  const on = runSeason({ ...walk, personality: { holdouts: true }, people: walkPeople(), stopAfter: FIRST_GAME });
  const off = runSeason({ ...walk, personality: {}, people: walkPeople(), stopAfter: FIRST_GAME });
  const events = (r: typeof on, type: FranchiseEvent["type"]) => r.events.filter((e) => e.event.type === type);

  it("takes stances on the reporting day, answers each one each week of camp, and ends them all by camp's last day", () => {
    const taken = events(on, "PLAYER_STANCE_TAKEN") as (FranchiseEventEnvelope & { event: Taken })[];
    const ended = events(on, "PLAYER_STANCE_ENDED") as (FranchiseEventEnvelope & { event: Ended })[];
    const answered = events(on, "STANCE_ANSWERED") as (FranchiseEventEnvelope & { event: Answered })[];
    expect(taken.length).toBeGreaterThan(5);
    for (const e of taken) expect(isReportingDay(e.at)).toBe(true);
    expect(new Set(taken.map((e) => e.event.payload.stance))).toEqual(new Set(["HOLDOUT", "HOLD_IN"]));
    // Each stance ends once, by camp's last day; each week it stood, one answer, at the week's end.
    const ends = new Map(ended.map((e) => [String(e.event.payload.player), e]));
    expect(ends.size).toBe(ended.length);
    for (const t of taken) {
      const id = String(t.event.payload.player);
      const end = ends.get(id)!;
      expect(end, id).toBeDefined();
      expect(compareStamps(end.at, { season: WALK_SEASON, phase: "PRESEASON", week: 3, day: 7 })).toBeLessThanOrEqual(0);
      const mine = answered.filter((a) => String(a.event.payload.player) === id);
      for (const a of mine) expect(a.at.day).toBe(7);
      if (["DEAL", "GAVE_IN", "FIRST_GAME"].includes(end.event.payload.how)) expect(mine.at(-1)!.at).toEqual(end.at);
    }
    expect(on.people!.playerMemory!.personality!.stances).toBeUndefined();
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
