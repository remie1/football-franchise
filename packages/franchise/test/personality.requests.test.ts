/**
 * ADR-105 §5 (build step 3): trade requests, with `personality: { requests: true }` and the trade market:
 *  1. the chances move as §3 and §5 say: asking more likely the bigger his grievance and leverage and the unhappier
 *     and more volatile he is, less the stronger his bond; going public with his volatility, surely after its weeks;
 *     his team shopping him more when it sells or rebuilds, less the more it needs him, more as the weeks pass and
 *     once he is public; the head coach's talk working by his motivation and culture, less with a volatile man;
 *  2. his cause: the biggest recent grievance among the needs his team could change that count for him now;
 *  3. the moments: a regular-season week's end while the trade window is open, and the offseason's four;
 *  4. the step on its days: who asks (below the line for its weeks, once a reading, over a cause his team could
 *     change, the veteran's window, the coach he followed and money only when they count), in private; his team's
 *     answer (a talk first for playing time or his role: a promise or a clear role, his mood up, the request
 *     withdrawn; else shop or refuse, and shopping stands; nothing while the window is shut); each week's end
 *     (going public, a refused man's mood sliding, withdrawing once his mood is back); the season's end; a man who
 *     leaves; quiet days; the seed;
 *  5. what a request does: his team shops him first and calls more, its ties to him fall away and, once he is
 *     public, he goes for less; the same for a man it shops over his camp stance (§4), and off its reserve list for one
 *     who did not report (§4.1); a promise of playing time moves his head coach's view of him in the depth chart;
 *     the fans' and media's watch list hears a public request;
 *  6. in the season's walk: requests only at the moments, every answer his GM's by the computer, each request ended
 *     once, the shopped men in their teams' calls, each man's grievance kept against his own team; stopped and
 *     carried on through a save, the straight walk; off (absent, or false), today's walk, event for event; and the
 *     requests need the trade market.
 */
import { describe, expect, it } from "vitest";
import {
  ATTRIBUTE_REGISTRY_V1, DEFAULT_LEAGUE_RULES, compareStamps, createRng, playerId, staffId, teamId, tradeId,
  type AttributeMap, type CalendarStamp, type FranchiseEvent, type FranchiseEventEnvelope, type NeedId, type PlayerContract, type PlayerState,
  type Position, type SeasonState, type StaffState, type Team, type TeamDirection, type TeamStance,
} from "@ff/contracts";
import {
  PERSONALITY_STEP_PREFIX, PLAYER_STEP_PREFIX, TRADE_REQUEST, WEEKLY_MOOD, aheadOptionsOf, aheadView, buildLeague, capForecast, causeOf,
  checkPieces, classReads, emptyPersonalityMemory, hasNotReported, isRequestMoment, isTalkable, makeSave, marketContext, minimumSalary, moodSteps,
  onTheBlock, placeDidNotReport, promisedPlayingTime, publicChance, readSave, requestChance, requestStep, runSeason, shopChance, talkChance,
  tradeableMen, veteranContract,
  type GrudgeMemory, type LeaguePeople, type PersonalityMemory, type RequestMemory, type StanceMemory,
} from "../src/index.js";
import { DRAFT_DAYS } from "../src/draft/steps.js";
import { STARTERS, WANTED, type Rate } from "../src/draft/board.js";
import { depthChartWeek } from "../src/players/depthChart.js";
import { emptyMemory, type PlayerMemory } from "../src/players/types.js";
import { executeDeal, marketDay, valueTo } from "../src/trades/market.js";
import { SEASON as WALK_SEASON, league, resolve, startingPeople } from "./playersWorld.js";

const RULES = DEFAULT_LEAGUE_RULES;
const SEASON = 2026;
const at = (phase: CalendarStamp["phase"], week: number, day: number, season = SEASON): CalendarStamp => ({ season, phase, week, day });
/** A regular-season week's end with the trade window open: a moment. */
const WEEK_END = at("REGULAR_SEASON", 5, 7);
const NEXT_WEEK_END = at("REGULAR_SEASON", 6, 7);
const MID_WEEK = at("REGULAR_SEASON", 5, 3);
/** A week's end past the trade deadline (week 10, day 2): no moment, and no answers. */
const PAST_DEADLINE = at("REGULAR_SEASON", 12, 7);
const SEASON_END = at("OFF_EVAL", 1, 1);
const ctxAt = (day: CalendarStamp, seed = "requests") => ({ day, season: day.season, seed, rules: RULES, state: { standings: [] } as unknown as SeasonState, games: [] });

type Taken = Extract<FranchiseEvent, { type: "PLAYER_STANCE_TAKEN" }>;
type Ended = Extract<FranchiseEvent, { type: "PLAYER_STANCE_ENDED" }>;
type Answered = Extract<FranchiseEvent, { type: "STANCE_ANSWERED" }>;
type Morale = Extract<FranchiseEvent, { type: "MORALE_CHANGED" }>;
const of = <T extends FranchiseEvent["type"]>(events: readonly FranchiseEvent[], type: T) => events.filter((e) => e.type === type) as Extract<FranchiseEvent, { type: T }>[];
const who = (events: readonly { payload: { player: unknown } }[]) => events.map((e) => String(e.payload.player)).sort();

// ─── A small squad: one team's quarterbacks, a second team to go to ────────────────────────────────

const ACTIVE = Object.values(ATTRIBUTE_REGISTRY_V1.attributes).filter((d) => d.status === "active").map((d) => String(d.id));
const [TA, TB] = buildLeague("request-world").teams as [Team, Team];
const A = String(TA.id), B = String(TB.id);

interface Man { id: string; team?: Team; age?: number; cs?: number; volatility?: number; morale?: number }
function man(m: Man): PlayerState {
  const values: AttributeMap = Object.fromEntries(ACTIVE.map((a) => [a, 60]));
  values["volatility"] = m.volatility ?? 50;
  return {
    bio: { id: playerId(m.id), displayName: m.id, position: "QB", age: m.age ?? 26, heightIn: 74, weightLb: 220, draft: "UDFA", creditedSeasons: m.cs ?? 0 },
    attributes: { kind: "true", values, traits: new Set<string>() },
    condition: { stamina: 100, morale: m.morale ?? -80 },
    personality: { needs: {}, type: "quiet" },
    teamId: (m.team ?? TA).id,
  };
}
function headCoach(t: Team, motivation: number, culture: number): StaffState {
  return {
    id: staffId(`HC-${String(t.id)}`), displayName: `HC ${String(t.id)}`, role: "HEAD_COACH", age: 50, attributes: { motivation, culture }, lineage: [],
    personalityType: "quiet", teamId: t.id, career: [{ level: "NFL", role: "HEAD_COACH", team: t.id, employer: String(t.id), firstSeason: 2020, seasons: [] }],
  };
}
interface Squad { stance?: TeamStance; direction?: TeamDirection; motivation?: number; culture?: number }
function squad(men: Man[], memory: Partial<PersonalityMemory>, o: Squad = {}): LeaguePeople {
  const onTeam = (t: Team) => men.filter((m) => (m.team ?? TA).id === t.id).map((m) => playerId(m.id));
  return {
    teams: [TA, TB].map((t) => ({
      ...t, roster: onTeam(t), depthChart: { QB: onTeam(t) },
      ...(t.id === TA.id ? { stance: o.stance ?? "HOLD", ...(o.direction ? { direction: o.direction } : {}) } : { stance: "HOLD" as const }),
    })),
    players: men.map(man), picks: [], classes: [], freeAgents: [],
    staff: [headCoach(TA, o.motivation ?? 50, o.culture ?? 50), headCoach(TB, 50, 50)],
    playerMemory: { ...emptyMemory(), personality: { ...emptyPersonalityMemory(), tradeRequests: true, ...memory } },
  };
}
/** His grievance against his team (A unless named): sure to ask with 40 on a cause. */
const grudge = (by: Partial<Record<NeedId, number>>, o: { team?: string; low?: number; weighed?: number } = {}): GrudgeMemory =>
  ({ team: o.team ?? A, by, low: o.low ?? TRADE_REQUEST.weeks, ...(o.weighed !== undefined ? { weighed: o.weighed } : {}) });
const request = (r: Partial<RequestMemory> = {}): RequestMemory =>
  ({ team: A, stance: "TRADE_REQUEST", cause: "playingTime", public: false, since: WEEK_END, weeks: 0, fines: 0, ...r });
const step = (people: LeaguePeople, day: CalendarStamp, seed?: string) => requestStep().run(people, ctxAt(day, seed));
const memoryOf = (people: LeaguePeople | undefined) => people!.playerMemory!.personality!;
const moodOf = (people: LeaguePeople, id: string) => people.players.find((p) => String(p.bio.id) === id)!.condition.morale;
/** `n` men, each sure to ask over `cause`. */
const askers = (prefix: string, n: number, cause: NeedId, man: Partial<Man> = {}) => {
  const men = Array.from({ length: n }, (_, i): Man => ({ id: `${prefix}-${i}`, ...man }));
  return { men, grudges: Object.fromEntries(men.map((m) => [m.id, grudge({ [cause]: 40 })])) };
};

// ─── 1. The chances ───────────────────────────────────────────────────────────────────────────────

describe("the chances (§3, §5)", () => {
  const typical = { grievance: 2, leverage: 0.5, mood: -50, volatility: 50, bond: 0.2 };
  it("asking: more likely the bigger his grievance and leverage, the unhappier and more volatile he is; less the stronger his bond", () => {
    const p = requestChance(typical);
    expect(p).toBeGreaterThan(0);
    expect(p).toBeLessThan(0.05);
    expect(requestChance({ ...typical, grievance: 4 })).toBeGreaterThan(p);
    expect(requestChance({ ...typical, leverage: 1 })).toBeGreaterThan(p);
    expect(requestChance({ ...typical, mood: -90 })).toBeGreaterThan(p);
    expect(requestChance({ ...typical, volatility: 90 })).toBeGreaterThan(p);
    expect(requestChance({ ...typical, bond: 0.5 })).toBeLessThan(p);
    // A buried backup's grievance still counts, a part of a starter's (`take.floor`).
    expect(requestChance({ ...typical, leverage: 0, grievance: 6 })).toBeGreaterThan(requestChance({ ...typical, leverage: 0, grievance: 2 }));
  });

  it("going public: more likely the more volatile he is, and sure once it has stood its weeks", () => {
    expect(publicChance({ volatility: 90, weeks: 1 })).toBeGreaterThan(publicChance({ volatility: 20, weeks: 1 }));
    expect(publicChance({ volatility: 20, weeks: TRADE_REQUEST.public.afterWeeks - 1 })).toBeLessThan(0.1);
    expect(publicChance({ volatility: 0, weeks: TRADE_REQUEST.public.afterWeeks })).toBe(1);
  });

  it("shopping him: more on a selling or rebuilding team, less the more it needs him, more as the weeks pass and once public", () => {
    const base = { selling: false, rebuilding: false, importance: 0.5, weeks: 0, public: false };
    const p = shopChance(base);
    expect(shopChance({ ...base, selling: true })).toBeGreaterThan(p);
    expect(shopChance({ ...base, rebuilding: true })).toBeGreaterThan(p);
    expect(shopChance({ ...base, importance: 1 })).toBeLessThan(p);
    expect(shopChance({ ...base, weeks: 6 })).toBeGreaterThan(p);
    expect(shopChance({ ...base, public: true })).toBeGreaterThan(p);
  });

  it("the talk: works more with a motivating head coach of a strong culture, less with a volatile man", () => {
    const base = { motivation: 50, culture: 50, volatility: 50 };
    const p = talkChance(base);
    expect(talkChance({ ...base, motivation: 90 })).toBeGreaterThan(p);
    expect(talkChance({ ...base, culture: 90 })).toBeGreaterThan(p);
    expect(talkChance({ ...base, volatility: 90 })).toBeLessThan(p);
    expect(isTalkable("playingTime")).toBe(true);
    expect(isTalkable("roleClarity")).toBe(true);
    expect(isTalkable("coachingStyle")).toBe(false);
    expect(isTalkable("money")).toBe(false);
  });
});

describe("his cause (§5)", () => {
  it("is the biggest recent grievance among the needs his team could change that count for him now", () => {
    const grudges: Partial<Record<NeedId, number>> = { playingTime: 2, coachingStyle: 5, money: 9, winning: 20 };
    expect(causeOf(grudges, () => true)).toEqual({ cause: "money", grievance: 9 });
    expect(causeOf(grudges, (n) => n !== "money")).toEqual({ cause: "coachingStyle", grievance: 5 });
    // Winning is no cause a request can be over; nothing at all, no cause.
    expect(causeOf({ winning: 20 }, () => true)).toBeUndefined();
    expect(causeOf(undefined, () => true)).toBeUndefined();
  });
});

describe("the moments (§5)", () => {
  it("are a regular-season week's end while the trade window is open, and the offseason's four", () => {
    expect(isRequestMoment(at("REGULAR_SEASON", 1, 7), RULES)).toBe(true);
    expect(isRequestMoment(WEEK_END, RULES)).toBe(true);
    expect(isRequestMoment(at("REGULAR_SEASON", 9, 7), RULES)).toBe(true);
    expect(isRequestMoment(at("REGULAR_SEASON", 10, 7), RULES)).toBe(false); // past the deadline, week 10's second day
    expect(isRequestMoment(MID_WEEK, RULES)).toBe(false);
    expect(isRequestMoment(at("PLAYOFFS", 1, 7), RULES)).toBe(false);
    expect(isRequestMoment(SEASON_END, RULES)).toBe(true);
    expect(isRequestMoment(at("OFF_EVAL", 1, 2), RULES)).toBe(false);
    expect(isRequestMoment(at("OFF_RESET_FA", 1, 2), RULES)).toBe(true); // free agency opens
    expect(isRequestMoment({ season: SEASON, ...DRAFT_DAYS.draft }, RULES)).toBe(true);
    expect(isRequestMoment(at("TRAINING_CAMP", 1, 1), RULES)).toBe(true);
    expect(isRequestMoment(at("TRAINING_CAMP", 1, 7), RULES)).toBe(false);
  });
});

// ─── 2. The step on its days ──────────────────────────────────────────────────────────────────────

describe("who asks, at a moment (§5)", () => {
  it("only a man below the line for its weeks, read since he last weighed it, over a cause his team could change: in private", () => {
    const people = squad(
      [{ id: "sure" }, { id: "short" }, { id: "content", morale: -25 }, { id: "moneyless" }, { id: "weighed" }, { id: "elsewhere" }],
      {
        grudges: {
          sure: grudge({ playingTime: 40 }), short: grudge({ playingTime: 40 }, { low: TRADE_REQUEST.weeks - 1 }),
          content: grudge({ playingTime: 40 }), moneyless: grudge({ money: 40 }),
          weighed: grudge({ playingTime: 40 }, { weighed: TRADE_REQUEST.weeks }), elsewhere: grudge({ playingTime: 40 }, { team: B }),
        },
      },
    );
    const r = step(people, WEEK_END)!;
    const taken = of(r.events, "PLAYER_STANCE_TAKEN");
    expect(taken).toHaveLength(1);
    expect(taken[0]!.payload).toEqual({ player: playerId("sure"), team: TA.id, stance: "TRADE_REQUEST", cause: "playingTime", public: false });
    const memory = memoryOf(r.people);
    expect(memory.requests!.sure).toMatchObject({ team: A, stance: "TRADE_REQUEST", cause: "playingTime", public: false, since: WEEK_END });
    // Weighed once at this reading: the same reading does not weigh him again.
    expect(memory.grudges!.sure!.weighed).toBe(TRADE_REQUEST.weeks);
    // Nobody weighs on a day that is no moment.
    expect(of(step(people, MID_WEEK)?.events ?? [], "PLAYER_STANCE_TAKEN")).toHaveLength(0);
    expect(of(step(people, PAST_DEADLINE)?.events ?? [], "PLAYER_STANCE_TAKEN")).toHaveLength(0);
  });

  it("a veteran's window only on a team that turned to selling or rebuilding, a coach he followed only while its fade runs, money only with a camp stance", () => {
    const men: Man[] = [{ id: "vet", age: TRADE_REQUEST.veteranAge }, { id: "young", age: TRADE_REQUEST.veteranAge - 3 }];
    const window = { grudges: { vet: grudge({ championshipWindow: 40 }), young: grudge({ championshipWindow: 40 }) } };
    const asked = (people: LeaguePeople) => who(of(step(people, WEEK_END)!.events, "PLAYER_STANCE_TAKEN"));
    expect(asked(squad(men, window, { stance: "HOLD" }))).toEqual([]);
    expect(asked(squad(men, window, { stance: "SELL" }))).toEqual(["vet"]);
    expect(asked(squad(men, window, { stance: "HOLD", direction: "REBUILD" }))).toEqual(["vet"]);

    const follower = (tie: PersonalityMemory["ties"][string]) => asked(squad([{ id: "f" }], { grudges: { f: grudge({ loyalty: 40 }) }, ties: { f: tie } }));
    expect(follower({ team: A, coach: String(staffId(`HC-${A}`)), lost: 0 })).toEqual([]);
    expect(follower({ team: A, coach: String(staffId(`HC-${A}`)), lost: 4 })).toEqual(["f"]);
    expect(follower({ team: A, coach: "a coach since gone", lost: 0 })).toEqual(["f"]); // his coach left today

    const holdout = { team: A, stance: "HOLDOUT" as const, cause: "money" as const, public: true, since: at("TRAINING_CAMP", 1, 1), weeks: 1, fines: 0 };
    expect(asked(squad([{ id: "h" }], { grudges: { h: grudge({ money: 40 }) } }))).toEqual([]);
    const pay = step(squad([{ id: "h" }], { grudges: { h: grudge({ money: 40 }) }, holdouts: true, stances: { h: holdout } }), WEEK_END)!;
    expect(of(pay.events, "PLAYER_STANCE_TAKEN").map((e) => e.payload.cause)).toEqual(["money"]); // pay me or trade me
  });

  it("weighs a man again the day he takes a camp stance, even with no reading since he last weighed", () => {
    const camp = at("TRAINING_CAMP", 1, 1);
    const holdout = (since: CalendarStamp) => ({ team: A, stance: "HOLDOUT" as const, cause: "money" as const, public: true, since, weeks: 0, fines: 0 });
    const held = { grudges: { h: grudge({ money: 40 }, { weighed: TRADE_REQUEST.weeks }) }, holdouts: true as const };
    expect(of(step(squad([{ id: "h" }], { ...held, stances: { h: holdout(camp) } }), camp)!.events, "PLAYER_STANCE_TAKEN")).toHaveLength(1);
    const earlier = at("OFF_SUMMER", 1, 1);
    expect(of(step(squad([{ id: "h" }], { ...held, stances: { h: holdout(earlier) } }), camp)?.events ?? [], "PLAYER_STANCE_TAKEN")).toHaveLength(0);
  });
});

describe("a holdout who went on into the season (§4.1)", () => {
  // Each on team A's reserve list as a man who did not report, his holdout standing.
  const listed = (n: number, stance: Partial<StanceMemory>, memory: Partial<PersonalityMemory> = {}, o: Squad = {}): LeaguePeople => {
    const men = Array.from({ length: n }, (_, i): Man => ({ id: `out-${i}` }));
    const stances = Object.fromEntries(men.map((m): [string, StanceMemory] => [m.id, {
      team: A, stance: "HOLDOUT", cause: "money", public: true, since: at("TRAINING_CAMP", 1, 1), weeks: 8, fines: 0, season: { weekPay: 1, bonus: 0, pay: 18, missed: 2 }, ...stance,
    }]));
    const people = squad(men, { grudges: Object.fromEntries(men.map((m) => [m.id, grudge({ money: 40 })])), holdouts: true, stances, ...memory }, o);
    return { ...people, teams: people.teams.map((t) => (t.id === TA.id ? men.reduce((x, m) => placeDidNotReport(x, playerId(m.id), at("PRESEASON", 3, 7)), t) : t)) };
  };
  const asks = (people: LeaguePeople) => of(step(people, WEEK_END)!.events, "PLAYER_STANCE_TAKEN").length;

  it("may ask for a trade from the reserve list, his leverage the day he held out (he is off the depth chart since)", () => {
    expect(asks(listed(40, { leverage: 1 }))).toBe(40);
    const backups = asks(listed(40, { leverage: 0 }));
    expect(backups).toBeGreaterThan(0);
    expect(backups).toBeLessThan(40);
  });

  it("whose team already shops him over his stance shops him over his request at once, with no talk", () => {
    const people = listed(1, { leverage: 1, answer: "SHOP" }, { requests: { "out-0": request({ cause: "playingTime" }) } });
    const r = step(people, WEEK_END)!;
    expect(of(r.events, "STANCE_ANSWERED").map((e) => e.payload)).toEqual([
      { player: playerId("out-0"), team: TA.id, stance: "TRADE_REQUEST", answer: "SHOP", authority: "GM", decidedBy: "NPC" },
    ]);
    expect(memoryOf(r.people).requests!["out-0"]!.answer).toBe("SHOP");
  });
});

describe("his team's answer (GM, §5)", () => {
  it("talks first over playing time or his role: when it works, a promise or a clear role, his mood up and the request withdrawn", () => {
    const time = askers("time", 16, "playingTime", { volatility: 0 });
    const role = askers("role", 8, "roleClarity", { volatility: 0 });
    const churn = Object.fromEntries(role.men.map((m) => [m.id, 3]));
    const people = squad([...time.men, ...role.men], { grudges: { ...time.grudges, ...role.grudges }, churn }, { motivation: 99, culture: 99 });
    const r = step(people, WEEK_END)!;
    const memory = memoryOf(r.people);
    const answers = of(r.events, "STANCE_ANSWERED");
    expect(answers).toHaveLength(24);
    for (const a of answers) expect(a.payload).toMatchObject({ team: TA.id, stance: "TRADE_REQUEST", answer: "TALK", authority: "GM", decidedBy: "NPC" });
    const withdrawn = new Set(who(of(r.events, "PLAYER_STANCE_ENDED").filter((e) => e.payload.how === "WITHDRAWN")));
    const settled = of(r.events, "MORALE_CHANGED").filter((e) => e.payload.reason === "STANCE_SETTLED");
    expect(who(settled)).toEqual([...withdrawn].sort());
    for (const e of settled) expect(e.payload.delta).toBe(TRADE_REQUEST.talk.lift);
    let worked = 0, failed = 0;
    for (const m of [...time.men, ...role.men]) {
      if (withdrawn.has(m.id)) {
        worked++;
        expect(memory.requests?.[m.id]).toBeUndefined();
        expect(moodOf(r.people, m.id)).toBe(-80 + TRADE_REQUEST.talk.lift);
        // His weeks below the line start over.
        expect(memory.grudges![m.id]!.low).toBe(0);
        if (m.id.startsWith("time")) expect(memory.promises![m.id]).toEqual({ team: A, points: TRADE_REQUEST.talk.promise });
        else { expect(memory.churn[m.id]).toBeUndefined(); expect(memory.promises?.[m.id]).toBeUndefined(); }
      } else {
        failed++;
        expect(memory.requests![m.id]).toMatchObject({ talked: true });
        expect(memory.requests![m.id]!.answer).toBeUndefined();
        expect(memory.promises?.[m.id]).toBeUndefined();
      }
    }
    expect(worked).toBeGreaterThan(failed); // a strong head coach and steady men: most talks work
    expect(failed).toBeGreaterThan(0);
    // A talk that did not work is not had again: at the next week's end his team shops him or refuses.
    const next = step(r.people, NEXT_WEEK_END)!;
    const again = of(next.events, "STANCE_ANSWERED");
    expect(again.length).toBe(failed);
    for (const a of again) expect(["SHOP", "REFUSE"]).toContain(a.payload.answer);
    for (const a of again) expect(memoryOf(next.people).requests![String(a.payload.player)]!.answer).toBe(a.payload.answer);
  });

  it("otherwise shops him or refuses, shopping more on a selling, rebuilding team; shopping stands, a refusal is weighed again and told if it turns", () => {
    const style = askers("style", 30, "coachingStyle");
    const shops = (o: Squad) => {
      const r = step(squad(style.men, { grudges: style.grudges }, o), WEEK_END)!;
      const answers = of(r.events, "STANCE_ANSWERED");
      expect(answers).toHaveLength(30);
      for (const a of answers) expect(["SHOP", "REFUSE"]).toContain(a.payload.answer);
      for (const a of answers) expect(memoryOf(r.people).requests![String(a.payload.player)]!.answer).toBe(a.payload.answer);
      return { r, shopped: answers.filter((a) => a.payload.answer === "SHOP").length };
    };
    const selling = shops({ stance: "SELL", direction: "REBUILD" });
    const holding = shops({ stance: "HOLD" });
    expect(selling.shopped).toBeGreaterThan(holding.shopped + 5);
    // At the next week's end a team that shops a man keeps shopping him; a refused man is weighed again, and the
    // answer is told only when it turns to shopping.
    const shopped = new Set(Object.entries(memoryOf(selling.r.people).requests!).filter(([, q]) => q.answer === "SHOP").map(([id]) => id));
    const next = step(selling.r.people, NEXT_WEEK_END)!;
    const again = of(next.events, "STANCE_ANSWERED");
    expect(again.length).toBeGreaterThan(0);
    for (const a of again) {
      expect(shopped.has(String(a.payload.player))).toBe(false);
      expect(a.payload.answer).toBe("SHOP");
    }
    const after = memoryOf(next.people).requests!;
    expect(Object.values(after).filter((q) => q.answer === "SHOP").length).toBe(shopped.size + again.length);
    expect(Object.values(after).filter((q) => q.answer === "REFUSE").length).toBe(30 - shopped.size - again.length);
  });

  it("answers nothing while the trade window is shut, and answers at the first week's end it is open", () => {
    const people = squad([{ id: "late" }], { grudges: { late: grudge({ playingTime: 40 }) } });
    const r = step(people, SEASON_END)!; // the season's end: a moment, the window shut until the new league year
    expect(who(of(r.events, "PLAYER_STANCE_TAKEN"))).toEqual(["late"]);
    expect(of(r.events, "STANCE_ANSWERED")).toHaveLength(0);
    const shut = step(r.people, at("OFF_EVAL", 2, 7))!;
    expect(of(shut.events, "STANCE_ANSWERED")).toHaveLength(0);
    expect(memoryOf(shut.people).requests!.late!.weeks).toBe(1);
    const open = step(shut.people, at("OFF_RESET_FA", 1, 7))!;
    expect(of(open.events, "STANCE_ANSWERED").map((e) => e.payload.answer)).toEqual(["TALK"]);
  });
});

describe("each week's end, the season's end, and a man who leaves (§5)", () => {
  it("goes public with his volatility, and surely once it has stood its weeks with no deal", () => {
    const people = squad([{ id: "quiet", volatility: 0 }], { requests: { quiet: request({ weeks: TRADE_REQUEST.public.afterWeeks - 1, answer: "REFUSE" }) } });
    const r = step(people, PAST_DEADLINE)!;
    expect(of(r.events, "PLAYER_STANCE_TAKEN").map((e) => e.payload)).toEqual([
      { player: playerId("quiet"), team: TA.id, stance: "TRADE_REQUEST", cause: "playingTime", public: true },
    ]);
    expect(memoryOf(r.people).requests!.quiet).toMatchObject({ public: true, weeks: TRADE_REQUEST.public.afterWeeks });
  });

  it("refused, his mood keeps sliding by his volatility's scale; back above the line, he withdraws", () => {
    const people = squad(
      [{ id: "refused", volatility: 100, morale: -60 }, { id: "better", morale: TRADE_REQUEST.line + TRADE_REQUEST.withdraw.margin + 5 }, { id: "close", morale: TRADE_REQUEST.line + 5 }],
      { requests: { refused: request({ answer: "REFUSE", weeks: 1 }), better: request({ answer: "REFUSE", weeks: 1 }), close: request({ answer: "SHOP", weeks: 1 }) } },
    );
    const r = step(people, PAST_DEADLINE)!;
    const slide = TRADE_REQUEST.refused.slide * (WEEKLY_MOOD.volatilityBase + 1);
    expect(moodOf(r.people, "refused")).toBeCloseTo(-60 - slide, 10);
    // A slide under the report size waits in the weekly step's unreported sum.
    expect(memoryOf(r.people).unreported.refused).toBeCloseTo(-slide, 10);
    expect(of(r.events, "MORALE_CHANGED")).toHaveLength(0);
    const ended = of(r.events, "PLAYER_STANCE_ENDED");
    expect(ended.map((e) => [String(e.payload.player), e.payload.how])).toEqual([["better", "WITHDRAWN"]]);
    expect(Object.keys(memoryOf(r.people).requests!).sort()).toEqual(["close", "refused"]);
  });

  it("the season's end ends every request and every promise; a man read since he last weighed it may ask again that day", () => {
    const people = squad([{ id: "again" }, { id: "still" }, { id: "promised", morale: 0 }], {
      requests: { again: request({ weeks: 9 }), still: request({ weeks: 9, answer: "SHOP" }) },
      grudges: { again: grudge({ playingTime: 40 }, { low: 12, weighed: 3 }), still: grudge({ playingTime: 40 }, { low: 12, weighed: 12 }) },
      promises: { promised: { team: A, points: TRADE_REQUEST.talk.promise } },
    });
    const r = step(people, SEASON_END)!;
    const ended = of(r.events, "PLAYER_STANCE_ENDED");
    expect(ended.map((e) => [String(e.payload.player), e.payload.how])).toEqual([["again", "SEASON_END"], ["still", "SEASON_END"]]);
    expect(who(of(r.events, "PLAYER_STANCE_TAKEN"))).toEqual(["again"]);
    expect(memoryOf(r.people).promises).toBeUndefined();
    expect(Object.keys(memoryOf(r.people).requests!)).toEqual(["again"]);
  });

  it("a man who leaves his team ends his request that day: traded, released or retired; a promise leaves with him", () => {
    const men: Man[] = [{ id: "traded", team: TB }, { id: "released" }, { id: "stays" }];
    const people = squad(men, {
      requests: { traded: request(), released: request(), retired: request(), stays: request() },
      promises: { traded: { team: A, points: 3 }, stays: { team: A, points: 3 } },
    });
    const released = { ...people, players: people.players.map((p) => (String(p.bio.id) === "released" ? (({ teamId: _t, ...rest }) => rest)(p) : p)) };
    const r = step(released, MID_WEEK)!;
    expect(of(r.events, "PLAYER_STANCE_ENDED").map((e) => [String(e.payload.player), e.payload.how, String(e.payload.team)]).sort()).toEqual([
      ["released", "RELEASED", A], ["retired", "RETIRED", A], ["traded", "TRADED", A],
    ]);
    expect(Object.keys(memoryOf(r.people).requests!)).toEqual(["stays"]);
    expect(Object.keys(memoryOf(r.people).promises!)).toEqual(["stays"]);
  });

  it("does nothing on a quiet day, and marks the walk's memory on its first", () => {
    const people = squad([{ id: "asking" }], { requests: { asking: request() } });
    expect(step(people, MID_WEEK)).toBeUndefined();
    const first = squad([{ id: "x" }], {});
    delete memoryOf(first).tradeRequests;
    const r = step(first, MID_WEEK)!;
    expect(r.events).toEqual([]);
    expect(memoryOf(r.people).tradeRequests).toBe(true);
  });

  it("draws by the season seed, each man on his own fork: the same seed gives the same requests and answers", () => {
    const style = askers("x", 20, "coachingStyle");
    // Grievances that make asking about even odds, so the draws decide.
    const even = Object.fromEntries(style.men.map((m) => [m.id, grudge({ coachingStyle: 13 })]));
    const people = squad(style.men, { grudges: even }, { stance: "SELL" });
    const one = step(people, WEEK_END, "seed-1")!;
    expect(step(people, WEEK_END, "seed-1")!.events).toEqual(one.events);
    const asked = of(one.events, "PLAYER_STANCE_TAKEN").length;
    expect(asked).toBeGreaterThan(0);
    expect(asked).toBeLessThan(20);
  });
});

// ─── 3. What a request does ──────────────────────────────────────────────────────────────────────

describe("the trade market, for a man his team agreed to shop (§5, Q12 a)", () => {
  // The market's test league (`trades.market.test.ts`'s), one rating, each team with a GM in the job since 2020,
  // so the men it signed are men he brought in (his own-player bias, ADR-095 §3.2).
  const rate: Rate = (p) => p.attributes.values["ovr"] ?? 50;
  const cap = capForecast("cap-seed");
  const market = buildLeague("world-1");
  const POSITIONS = Object.keys(WANTED) as Position[];
  function marketPeople(): LeaguePeople {
    const players: PlayerState[] = [];
    const contracts: PlayerContract[] = [];
    const signedAt = { season: 2025, phase: "OFF_RESET_FA" as const, week: 1, day: 1 };
    const teams = market.teams.map((t, ti) => {
      const rng = createRng("roster", String(t.id));
      const roster: PlayerState["bio"]["id"][] = [];
      const depthChart: Team["depthChart"] = {};
      for (const pos of POSITIONS) for (let i = 0; i < WANTED[pos]; i++) {
        const ovr = 55 + rng.int(0, 25) - 4 * i;
        const cs = 1 + rng.int(0, 9);
        const id = playerId(`${String(t.id)}-${pos}-${i}`);
        players.push({
          bio: { id, displayName: String(id), position: pos, age: 22 + cs, heightIn: 74, weightLb: 230, draft: "UDFA", creditedSeasons: cs },
          attributes: { kind: "true", values: { ovr }, traits: new Set<string>() }, condition: { stamina: 100, morale: 0 },
          personality: { needs: {}, type: "quiet" }, teamId: t.id,
        });
        roster.push(id); (depthChart[pos] ??= []).push(id);
        const apy = Math.max(minimumSalary(SEASON, cs, cap), Math.round(25_000 * Math.max(0, ovr - 52) ** 2 * (pos === "QB" ? 2.5 : 1)));
        contracts.push(veteranContract({ player: id, team: t.id, season: SEASON, signedAt, apy, years: 1 + rng.int(0, 3), bonusShare: 0.2, guaranteedYears: 1, minimum: (k) => minimumSalary(SEASON + k, cs + k, cap) }));
      }
      for (const pos of POSITIONS) depthChart[pos]!.sort((a, b) => rate(players.find((p) => p.bio.id === b)!) - rate(players.find((p) => p.bio.id === a)!));
      const stance: TeamStance = ti < 8 ? "SELL" : ti < 16 ? "BUY" : "HOLD";
      return { ...t, roster, depthChart, stance };
    });
    const staff: StaffState[] = market.teams.map((t) => ({
      id: staffId(`GM-${String(t.id)}`), displayName: `GM ${String(t.id)}`, role: "GM", age: 50, attributes: { talentEvaluation: 50 }, lineage: [],
      personalityType: "quiet", teamId: t.id, career: [{ level: "NFL", role: "GM", team: t.id, employer: String(t.id), firstSeason: 2020, seasons: [] }],
    }));
    return { teams, players, picks: [], classes: [], freeAgents: [], contracts, deadMoney: [], staff };
  }
  const base = marketPeople();
  const holder = base.teams[20]!; // a team holding steady: it calls a fifth as often as a selling one would with a man on the block
  const asked = holder.depthChart.WR![1]!; // its second receiver
  const day: CalendarStamp = { season: SEASON, phase: "REGULAR_SEASON", week: 3, day: 2 };
  const withRequest = (r?: Partial<RequestMemory>): LeaguePeople => ({
    ...base,
    playerMemory: { ...emptyMemory(), personality: { ...emptyPersonalityMemory(), tradeRequests: true, ...(r ? { requests: { [String(asked)]: request({ team: String(holder.id), ...r }) } } : {}) } },
  });
  const contextOf = (people: LeaguePeople) =>
    marketContext({ rate, cap }, aheadView(rate, aheadOptionsOf({})), classReads(undefined, rate), people, { at: day, season: SEASON, seed: "requests", rules: RULES });

  it("puts on the block only a man his team answered by shopping him, while he is still with it", () => {
    const memory = memoryOf(withRequest({ answer: "SHOP" }));
    expect(onTheBlock(memory, String(asked), String(holder.id))).toEqual({ public: false });
    expect(onTheBlock(memory, String(asked), String(base.teams[0]!.id))).toBeUndefined();
    expect(onTheBlock(memoryOf(withRequest({ answer: "REFUSE" })), String(asked), String(holder.id))).toBeUndefined();
    expect(onTheBlock(memoryOf(withRequest({})), String(asked), String(holder.id))).toBeUndefined();
  });

  it("weighs him without his team's ties to him, and once his request is public, for less", () => {
    const p = base.players.find((x) => x.bio.id === asked)!;
    const value = (people: LeaguePeople, own: boolean) => {
      const c = contextOf(people);
      return valueTo(c.sideOf(c.people.teams.find((t) => t.id === holder.id)!), p, c, own);
    };
    const tied = value(withRequest(), true);
    const shopped = value(withRequest({ answer: "SHOP" }), true);
    const publicly = value(withRequest({ answer: "SHOP", public: true }), true);
    expect(tied).toBeGreaterThan(0);
    expect(shopped).toBeLessThan(tied); // the GM's own-player bias for a man he signed falls away
    expect(publicly).toBeCloseTo(shopped - Math.abs(shopped) * TRADE_REQUEST.publicDiscount, 10);
    // Another team's view of him is untouched.
    const c = contextOf(withRequest({ answer: "SHOP", public: true }));
    const other = c.sideOf(c.people.teams[0]!);
    const c0 = contextOf(withRequest());
    expect(valueTo(other, p, c, false)).toBe(valueTo(c0.sideOf(c0.people.teams[0]!), p, c0, false));
  });

  it("weighs a man it had a rehab rift with (§6) without its ties to him too, that season and the next, and at no discount", () => {
    const p = base.players.find((x) => x.bio.id === asked)!;
    const value = (rifts: PersonalityMemory["rifts"], own = true) => {
      const people = withRequest();
      const personality = { ...memoryOf(people), ...(rifts ? { rifts } : {}) };
      const c = contextOf({ ...people, playerMemory: { ...people.playerMemory!, personality } });
      // The rating is the market's own here, so only his team's ties to him can move.
      return valueTo(c.sideOf(c.people.teams.find((t) => t.id === (own ? holder.id : base.teams[0]!.id))!), p, c, own);
    };
    const rift = (season: number, team = String(holder.id)) => ({ [String(asked)]: { team, season } });
    const c = contextOf(withRequest({ answer: "SHOP" }));
    const untied = valueTo(c.sideOf(c.people.teams.find((t) => t.id === holder.id)!), p, c, true);
    expect(value(rift(SEASON))).toBeLessThan(value(undefined));
    expect(value(rift(SEASON))).toBeLessThanOrEqual(untied); // no ties, and its own lower read of him
    expect(value(rift(SEASON - 1))).toBe(value(rift(SEASON)));
    expect(value(rift(SEASON - 2))).toBe(value(undefined));
    expect(value(rift(SEASON, String(base.teams[0]!.id)))).toBe(value(undefined));
    expect(value(rift(SEASON), false)).toBe(value(undefined, false));
  });

  it("his team calls more, and every call it makes shops him first while he is there", () => {
    const callsBy = (people: LeaguePeople) => {
      const events = marketDay(contextOf(people), createRng("market", "requests"), 80);
      return of(events, "TRADE_CALL").filter((e) => e.payload.from === holder.id);
    };
    const before = callsBy(withRequest());
    const after = callsBy(withRequest({ answer: "SHOP" }));
    expect(after.length).toBeGreaterThan(before.length);
    for (const e of after) expect(e.payload.direction).toBe("SHOPPING_PLAYER");
    expect(after[0]!.payload.about).toEqual([expect.objectContaining({ kind: "PLAYER", player: asked, from: holder.id })]);
  });

  // The same man on a camp stance (§4), on his team's 53 or, gone on into the season, on its reserve list (§4.1).
  const withStance = (s: Partial<StanceMemory>, listed: boolean): LeaguePeople => ({
    ...base,
    teams: base.teams.map((t) => (listed && t.id === holder.id ? placeDidNotReport(t, asked, at("PRESEASON", 3, 7)) : t)),
    playerMemory: {
      ...emptyMemory(),
      personality: {
        ...emptyPersonalityMemory(), holdouts: true,
        stances: { [String(asked)]: { team: String(holder.id), stance: "HOLDOUT", cause: "money", public: true, since: at("TRAINING_CAMP", 1, 1), weeks: 8, fines: 0, ...s } },
      },
    },
  });

  it("a man it shops over his camp stance is on the same block, for less: every GM knows of it", () => {
    for (const listed of [false, true]) {
      expect(onTheBlock(memoryOf(withStance({ answer: "SHOP" }, listed)), String(asked), String(holder.id))).toEqual({ public: true });
      expect(onTheBlock(memoryOf(withStance({}, listed)), String(asked), String(holder.id))).toBeUndefined();
    }
    const p = base.players.find((x) => x.bio.id === asked)!;
    const value = (people: LeaguePeople) => {
      const c = contextOf(people);
      return valueTo(c.sideOf(c.people.teams.find((t) => t.id === holder.id)!), p, c, true);
    };
    expect(value(withStance({ answer: "SHOP" }, false))).toBe(value(withRequest({ answer: "SHOP", public: true })));
    const events = marketDay(contextOf(withStance({ answer: "SHOP" }, true)), createRng("market", "requests"), 80);
    const calls = of(events, "TRADE_CALL").filter((e) => e.payload.from === holder.id);
    expect(calls[0]!.payload).toMatchObject({ direction: "SHOPPING_PLAYER", about: [expect.objectContaining({ kind: "PLAYER", player: asked, from: holder.id })] });
  });

  it("a man who did not report can be dealt off the reserve list, straight to his new team's 53", () => {
    const people = withStance({ answer: "SHOP" }, true);
    const c = contextOf(people);
    const own = (id: Team["id"]) => c.people.teams.find((t) => t.id === id)!;
    expect(tradeableMen(own(holder.id), c).map((p) => p.bio.id)).toContain(asked);
    const buyer = base.teams.find((t) => t.id !== holder.id && checkPieces([{ kind: "PLAYER", player: asked, from: holder.id, to: t.id }], holder.id, t.id, c, { about: true }) === undefined)!;
    expect(buyer).toBeDefined();
    const before = own(holder.id);
    expect(executeDeal([{ kind: "PLAYER", player: asked, from: holder.id, to: buyer.id }], tradeId("off-the-list"), c, [])).toBe(true);
    const from = own(holder.id), to = own(buyer.id);
    expect(from.roster).toEqual(before.roster); // he left no place on it
    expect(from.reserve).toEqual([]);
    expect(from.reserveLog).toEqual([{ player: asked, placed: at("PRESEASON", 3, 7), kind: "DID_NOT_REPORT", returned: day }]);
    expect(hasNotReported(from, String(asked))).toBe(false);
    expect(to.roster).toContain(asked);
    expect(to.depthChart.WR).toContain(asked);
    expect(to.roster).toHaveLength(53); // a full 53 lets a man go for him, as for any man it gets
    expect(c.people.players.find((p) => p.bio.id === asked)!.teamId).toBe(buyer.id);
  });
});

describe("a promise of playing time (§5)", () => {
  // Two quarterbacks on one team: a starter with seven weeks in the job, and a challenger a few points behind.
  const coach = (t: string): StaffState[] => (["HEAD_COACH", "OC", "DC", "STC"] as const).map((role) => ({
    id: staffId(`S-${t}-${role}`), displayName: `${t} ${role}`, role, age: 50, attributes: { talentEvaluation: 100 }, lineage: [],
    personalityType: "quiet", teamId: teamId(t), career: [{ level: "NFL" as const, role, team: teamId(t), employer: t, firstSeason: 2020, seasons: [] }],
    ...(role === "HEAD_COACH" ? { lineup: { incumbent: 50, veteran: 50, form: 50 } } : {}),
  }));
  const qb = (id: string, rating: number): PlayerState => {
    const values: AttributeMap = Object.fromEntries(ACTIVE.map((a) => [a, rating]));
    values["volatility"] = 50;
    return {
      bio: { id: playerId(id), displayName: id, position: "QB", age: 27, heightIn: 74, weightLb: 220, draft: "UDFA", creditedSeasons: 5 },
      attributes: { kind: "true", values, traits: new Set() }, condition: { stamina: 100, morale: 0 }, personality: { needs: {}, type: "quiet" }, teamId: teamId("T1"),
    };
  };
  const starterOf = (challenger: number, promised?: number) => {
    const a = qb("A", 70), b = qb("B", challenger);
    const team: Team = {
      id: teamId("T1"), displayName: "T1", city: "T1", roster: [a.bio.id, b.bio.id], staff: [], depthChart: { QB: [a.bio.id, b.bio.id] },
      capState: { capLimit: 0, committed: 0, deadMoney: 0 }, staffBudget: { limit: 0, committed: 0 },
    };
    const memory: PlayerMemory = {
      ...emptyMemory(), weeksInJob: { "T1/QB/A": 7 },
      grades: { A: { game: [70, 70, 70, 70], practice: [70, 70, 70] }, B: { game: [], practice: [challenger, challenger, challenger] } },
    };
    const r = depthChartWeek({
      at: WEEK_END, rules: RULES, seed: "promise", teams: [team], players: [a, b], staff: coach("T1"), memory, reports: [],
      ...(promised !== undefined ? { promised: new Map([["B", promised]]) } : {}),
    });
    return String(r.teams[0]!.depthChart.QB![0]);
  };

  it("adds its points to his head coach's view of him, so he wins a close spot he would lose without it, and only that", () => {
    let flipped = 0;
    for (let challenger = 60; challenger <= 80; challenger++) {
      const without = starterOf(challenger);
      const withPromise = starterOf(challenger, TRADE_REQUEST.talk.promise);
      if (without === "B") expect(withPromise).toBe("B"); // a promise never costs him a spot
      if (without === "A" && withPromise === "B") flipped++;
    }
    expect(flipped).toBeGreaterThan(0);
    expect(flipped).toBeLessThan(6); // a few points: only a close spot
    expect(starterOf(60, 100)).toBe("B");
  });

  it("is read off the memory for the men still with the team that promised it", () => {
    const people = squad([{ id: "kept" }, { id: "gone", team: TB }], { promises: { kept: { team: A, points: 3 }, gone: { team: A, points: 3 } } });
    expect(promisedPlayingTime(people)).toEqual(new Map([["kept", 3]]));
    expect(promisedPlayingTime(squad([{ id: "x" }], {}))).toBeUndefined();
  });
});

describe("the fans' and media's watch list (ADR-096, §5)", () => {
  const people = squad([{ id: "loud" }, { id: "hushed" }, { id: "moved" }], {});
  const moved = { ...people, players: people.players.map((p) => (String(p.bio.id) === "moved" ? { ...p, teamId: TB.id } : p)) };
  const said = (p: string, isPublic: boolean): FranchiseEvent =>
    ({ type: "PLAYER_STANCE_TAKEN", payload: { player: playerId(p), team: TA.id, stance: "TRADE_REQUEST", cause: "playingTime", public: isPublic } });
  it("hears a public request: he joins his team's list, over it", () => {
    const r = moodSteps()[0]!.run(moved, { ...ctxAt(MID_WEEK), earlier: [said("loud", true), said("hushed", false), said("moved", true)] })!;
    expect(Object.keys(r.people.playerMemory!.mood!.watch)).toEqual(["loud"]);
    const mood = r.people.teams.find((t) => t.id === TA.id)!.mood!;
    expect(mood.filter((x) => x.subject.kind === "PLAYER").map((x) => [String((x.subject as { player: string }).player), x.causes])).toEqual([
      ["loud", ["TRADE_REQUEST"]], ["loud", ["TRADE_REQUEST"]],
    ]);
  });
});

// ─── 4. In the season's walk ──────────────────────────────────────────────────────────────────────

describe("in the season's walk", () => {
  // The players' test league, every man on a three-year deal priced by his rating; in each team its backup
  // quarterbacks and tight ends care much about playing time and are unhappy and volatile, so they ask.
  const rate: Rate = (p) => p.attributes.values["speed"] ?? 50;
  const cap = capForecast("request-cap");
  const SIGNED: CalendarStamp = { season: WALK_SEASON - 2, phase: "OFF_RESET_FA", week: 2, day: 1 };
  const price = (ovr: number) => Math.round(4_000 * Math.max(0, ovr - 45) ** 2 / 1000) * 1000;
  function walkPeople(): LeaguePeople {
    const start = startingPeople();
    const contracts: PlayerContract[] = [];
    const backups = new Set<string>();
    for (const t of start.teams) for (const pos of ["QB", "TE"] as const) for (const id of t.depthChart[pos]!.slice(STARTERS[pos])) backups.add(String(id));
    const players = start.players.map((p) => {
      if (p.teamId === undefined) return p;
      const cs = p.bio.creditedSeasons ?? 0;
      contracts.push(veteranContract({
        player: p.bio.id, team: p.teamId, season: WALK_SEASON - 1, signedAt: SIGNED, apy: Math.max(minimumSalary(WALK_SEASON, cs), price(rate(p))), years: 3, bonusShare: 0.2,
        guaranteedYears: 1, minimum: (k) => minimumSalary(WALK_SEASON - 1 + k, Math.max(0, cs - 1 + k)),
      }));
      if (!backups.has(String(p.bio.id))) return p;
      const values = { ...p.attributes.values, volatility: 100 };
      return { ...p, attributes: { ...p.attributes, values }, condition: { ...p.condition, morale: -60 }, personality: { ...p.personality, needs: { playingTime: 8 } } };
    });
    return { ...start, players, contracts, deadMoney: [] };
  }
  const walk = {
    league, season: WALK_SEASON, seed: league.seed, resolve, players: { development: true, injuries: true }, leagueYear: { rate, cap }, trades: { rate, cap },
    through: "YEAR" as const,
  };
  const STOP: CalendarStamp = { season: WALK_SEASON, phase: "REGULAR_SEASON", week: 10, day: 7 };
  const MID: CalendarStamp = { season: WALK_SEASON, phase: "REGULAR_SEASON", week: 6, day: 3 };
  const on = runSeason({ ...walk, personality: { requests: true }, people: walkPeople(), stopAfter: STOP });
  const off = runSeason({ ...walk, personality: {}, people: walkPeople(), stopAfter: STOP });
  const envelopes = <T extends FranchiseEvent["type"]>(r: typeof on, type: T) =>
    r.events.filter((e) => e.event.type === type) as (FranchiseEventEnvelope & { event: Extract<FranchiseEvent, { type: T }> })[];
  const requests = (r: typeof on, type: "PLAYER_STANCE_TAKEN" | "PLAYER_STANCE_ENDED" | "STANCE_ANSWERED") =>
    r.events.filter((e) => e.event.type === type && (e.event.payload as { stance?: string }).stance === "TRADE_REQUEST");

  it("takes requests only at the moments, answers them by the GM (decided by the computer), and ends each at most once", () => {
    const taken = requests(on, "PLAYER_STANCE_TAKEN") as (FranchiseEventEnvelope & { event: Taken })[];
    const asked = taken.filter((e) => !e.event.payload.public);
    expect(asked.length).toBeGreaterThan(3);
    for (const e of asked) expect(isRequestMoment(e.at, RULES), JSON.stringify(e.at)).toBe(true);
    for (const e of taken.filter((x) => x.event.payload.public)) expect(e.at.day).toBe(7);
    const answers = requests(on, "STANCE_ANSWERED") as (FranchiseEventEnvelope & { event: Answered })[];
    expect(answers.length).toBeGreaterThanOrEqual(asked.length);
    for (const a of answers) expect(a.event.payload).toMatchObject({ authority: "GM", decidedBy: "NPC" });
    expect(new Set(answers.map((a) => a.event.payload.answer)).size).toBeGreaterThan(1);
    // Each request ends once, after it was taken; a man asks again only after his last request ended.
    const ended = requests(on, "PLAYER_STANCE_ENDED") as (FranchiseEventEnvelope & { event: Ended })[];
    const live = new Map<string, CalendarStamp>();
    const stream = [...asked.map((e) => ({ e, take: true })), ...ended.map((e) => ({ e, take: false }))]
      .sort((x, y) => x.e.seq - y.e.seq);
    for (const { e, take } of stream) {
      const id = String(e.event.payload.player);
      if (take) { expect(live.has(id), id).toBe(false); live.set(id, e.at); } else { expect(live.has(id), id).toBe(true); live.delete(id); }
    }
    expect(Object.keys(on.people!.playerMemory!.personality!.requests ?? {}).sort()).toEqual([...live.keys()].sort());
  });

  it("shops the men it agreed to move in its own calls", () => {
    const shopped = (requests(on, "STANCE_ANSWERED") as (FranchiseEventEnvelope & { event: Answered })[]).filter((a) => a.event.payload.answer === "SHOP");
    expect(shopped.length).toBeGreaterThan(0);
    const calls = envelopes(on, "TRADE_CALL");
    const named = shopped.filter((s) => calls.some((c) => c.seq > s.seq && c.event.payload.from === s.event.payload.team
      && c.event.payload.about.some((x) => x.kind === "PLAYER" && x.player === s.event.payload.player)));
    expect(named.length).toBeGreaterThan(0);
  });

  it("keeps each man's recent grievance against his own team, and his readings below the line", () => {
    const memory = on.people!.playerMemory!.personality!;
    const players = new Map(on.people!.players.map((p) => [String(p.bio.id), p]));
    const grudges = Object.entries(memory.grudges ?? {});
    expect(grudges.length).toBeGreaterThan(20);
    for (const [id, g] of grudges) {
      expect(g.team, id).toBe(String(players.get(id)!.teamId));
      for (const [need, v] of Object.entries(g.by)) {
        expect((TRADE_REQUEST.causes as readonly string[]).includes(need), need).toBe(true);
        expect(v).toBeGreaterThan(0);
      }
      if (g.low > 0) expect(players.get(id)!.condition.morale).toBeLessThan(TRADE_REQUEST.line);
    }
  });

  it("stopped mid-season and carried on through a save gives the straight walk", () => {
    const first = runSeason({ ...walk, personality: { requests: true }, people: walkPeople(), stopAfter: MID });
    const p = first.people!;
    expect(Object.keys(p.playerMemory!.personality!.grudges ?? {}).length).toBeGreaterThan(0);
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
    expect(loaded.development!.people.playerMemory!.personality!.tradeRequests).toBe(true);
    const second = runSeason({
      ...walk, personality: { requests: true },
      people: {
        ...p, ...loaded.development!.people, contracts: p.contracts!, deadMoney: p.deadMoney!, freeAgents: p.freeAgents, staff: p.staff!,
        ...(p.trades ? { trades: p.trades } : {}),
      },
      resumeFrom: loaded.save.world.season!, stepsDoneThrough: loaded.save.calendar, resumeEvents: loaded.development!.events, stopAfter: STOP,
    });
    // The save's own events are the players' and personality steps' (the requests among them); the trades are
    // compared from the stop on.
    const requestEvents = (r: typeof on) => r.events
      .filter((e) => ["PLAYER_STANCE_TAKEN", "PLAYER_STANCE_ENDED", "STANCE_ANSWERED"].includes(e.event.type)
        || (e.event.type === "TRADE_EXECUTED" && compareStamps(e.at, MID) > 0))
      .map((e) => ({ at: e.at, event: e.event }));
    expect(JSON.stringify(requestEvents(second))).toBe(JSON.stringify(requestEvents(on)));
    expect(second.people!.playerMemory!.personality).toEqual(on.people!.playerMemory!.personality);
  });

  it("switched off, is today's walk, event for event, whether left out or set to false", () => {
    const no = runSeason({ ...walk, personality: { requests: false }, people: walkPeople(), stopAfter: STOP });
    expect(JSON.stringify(no.events)).toBe(JSON.stringify(off.events));
    expect(JSON.stringify(no.people)).toBe(JSON.stringify(off.people));
    expect(off.events.some((e) => e.event.type === "PLAYER_STANCE_TAKEN")).toBe(false);
    expect(off.people!.playerMemory!.personality!.grudges).toBeUndefined();
  });

  it("needs the trade market, which shops a man his team agrees to move", () => {
    const { trades: _t, ...noMarket } = walk;
    expect(() => runSeason({ ...noMarket, personality: { requests: true }, people: walkPeople(), stopAfter: MID })).toThrow(/trade market/);
  });
});
