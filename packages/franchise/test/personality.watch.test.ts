/**
 * ADR-105 §7 (build step 5): who stops, and the retirement watch, with `personality: { retirement: true }` and players
 * who retire by their own choice (`players: { retirement: "choice" }`):
 *  1. the chances move as §7 says: stopping by how little of his life football is and by his unhappiness; being heard
 *     weighing it by his own chance of going, his age and how good he is (nobody asks a young man or a weak one); his team talking by
 *     how much it needs him and where it is heading; what the talk takes off by his head coach and his loyalty bond; and
 *     the cause is the largest of his reasons;
 *  2. who goes: each man's push on his log-odds at an own-choice moment, one shift a group (age band by free agent,
 *     signed starter, signed other) so as many go as without it, the stop chance of the let-go men too; no push, today's
 *     rule to the byte;
 *  3. the day men are heard: the offseason's first, only men on a team's roster or reserve list, one stance at a time
 *     and none for a man who signed for the coming season that day, public, answered the same day by his GM (more talks
 *     with a starter and a good man, his deal up or not); a talk lifts his mood;
 *  4. a watch ends when he retires, signs a deal of his own or is traded, or he says he is back after a moment, all by
 *     camp's first day; a man cut, or whose deal ran out, is still thinking; talked round, he practices less in camp;
 *  5. until then a team that has not talked to him counts on him less (cuts, re-signings, free agency, trades), and his
 *     own, planning for his exit, drafts as if he were gone;
 *  6. a man on a watch takes no second stance, and the fans' and media's watch list hears it;
 *  7. in the season's walk: heard only on the day, each answered once and ended at most once, all over by camp; stopped
 *     and carried on through a save, the straight walk; off (absent, or false), today's walk, event for event; and it
 *     needs players who retire by their own choice.
 */
import { describe, expect, it } from "vitest";
import {
  ATTRIBUTE_REGISTRY_V1, DEFAULT_LEAGUE_RULES, compareStamps, playerId, positionOverall, staffId,
  type AttributeMap, type CalendarStamp, type ContractYear, type DraftClass, type FranchiseEvent, type FranchiseEventEnvelope, type NeedId,
  type PlayerContract, type PlayerState, type Position, type SeasonState, type StaffState, type Team, type TeamDirection,
} from "@ff/contracts";
import {
  OWN_MOMENTS, PERSONALITY_STEP_PREFIX, PLAYER_STEP_PREFIX, RETIREMENT_WATCH, TRADE_REQUEST, WATCH_DAY, WEEKLY_MOOD, aheadOptionsOf, aheadView,
  answerTalkChance, buildLeague, emptyPersonalityMemory, flatCap, leavingShare, makeSave, moodSteps, ownRetirements, personalitySteps, plansForExit,
  pushEach, readSave, rehabStep, requestStep, restShare, retirementChance, retirementInputs, runDraftDay, runSeason, stopLean, stopPushes, talkStays,
  turnYear, watchCause, watchChance, watchOf, watchStep, yearlyChances,
  type LeaguePeople, type OwnTiming, type PersonalityMemory, type WatchMemory,
} from "../src/index.js";
import { REPLACEMENT_GRADE, STARTERS, WANTED } from "../src/draft/board.js";
import { loyaltyBond } from "../src/personality/bond.js";
import { playerWeeks } from "../src/players/steps.js";
import { emptyMemory, type PastInjury, type SeasonStarts } from "../src/players/types.js";
import { SEASON as WALK_SEASON, league, resolve, startingPeople } from "./playersWorld.js";

const RULES = DEFAULT_LEAGUE_RULES;
const CAP = flatCap(RULES);
const SEASON = 2026;
const at = (phase: CalendarStamp["phase"], week: number, day: number, season = SEASON): CalendarStamp => ({ season, phase, week, day });
const DAY = at(WATCH_DAY.phase, WATCH_DAY.week, WATCH_DAY.day);
const momentDay = (t: OwnTiming): CalendarStamp => {
  const m = OWN_MOMENTS[t];
  return at(m.phase, m.week, m.day, t === "LATE" ? SEASON + 1 : SEASON);
};

type Taken = Extract<FranchiseEvent, { type: "PLAYER_STANCE_TAKEN" }>;
type Answered = Extract<FranchiseEvent, { type: "STANCE_ANSWERED" }>;
type Ended = Extract<FranchiseEvent, { type: "PLAYER_STANCE_ENDED" }>;
const of = <T extends FranchiseEvent["type"]>(events: readonly FranchiseEvent[], type: T) => events.filter((e) => e.type === type) as Extract<FranchiseEvent, { type: T }>[];
const who = (events: readonly { payload: { player: unknown } }[]) => events.map((e) => String(e.payload.player)).sort();
const mean = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

// ─── A small squad: one team's receivers, and a second team to go to ────────────────────────────

const ACTIVE = Object.values(ATTRIBUTE_REGISTRY_V1.attributes).filter((d) => d.status === "active").map((d) => String(d.id));
const [TA, TB] = buildLeague("watch-world").teams as [Team, Team];
const A = String(TA.id), B = String(TB.id);

interface Man {
  id: string; team?: Team | null; age?: number; identity?: number; morale?: number;
  /** Every rating but football identity (60 unless told). */
  rated?: number;
  /** A long injury this season. */
  hurt?: boolean;
  /** He started this season (true unless told). */
  started?: boolean;
}
function man(m: Man): PlayerState {
  const values: AttributeMap = Object.fromEntries(ACTIVE.map((a) => [a, m.rated ?? 60]));
  values["footballIdentity"] = m.identity ?? 50;
  return {
    bio: { id: playerId(m.id), displayName: m.id, position: "WR", age: m.age ?? 36, heightIn: 74, weightLb: 210, draft: "UDFA", creditedSeasons: 6 },
    attributes: { kind: "true", values, traits: new Set<string>(), development: { growth: 1, snaps: 0, carry: {}, body: { forty: 4.6, cone: 7.1, vertical: 33, bench: 18 } } },
    condition: { stamina: 100, morale: m.morale ?? 0 },
    personality: { needs: {}, type: "quiet", patience: 1 },
    ...(m.team === null ? {} : { teamId: (m.team ?? TA).id }),
  };
}
function coach(t: Team, attributes: Record<string, number>): StaffState {
  return {
    id: staffId(`HC-${String(t.id)}`), displayName: `HC ${String(t.id)}`, role: "HEAD_COACH", age: 50, attributes, lineage: [], personalityType: "quiet",
    teamId: t.id, career: [{ level: "NFL", role: "HEAD_COACH", team: t.id, employer: String(t.id), firstSeason: 2020, seasons: [] }],
  };
}
interface Squad {
  direction?: TeamDirection; motivation?: number; culture?: number; chart?: readonly string[]; squad?: readonly string[]; reserve?: readonly string[];
  /** This many weaker young men on the other team, so these are of the better half of their position. */
  pool?: number;
}
function squad(told: Man[], memory: Partial<PersonalityMemory> = {}, o: Squad = {}): LeaguePeople {
  const men = [...told, ...crowd(o.pool ?? 0, { age: 23, rated: 40, team: TB }, "pool")];
  const off = new Set([...(o.squad ?? []), ...(o.reserve ?? [])]);
  const onTeam = (t: Team) => men.filter((m) => m.team !== null && (m.team ?? TA).id === t.id && !off.has(m.id)).map((m) => playerId(m.id));
  const starts: Record<string, SeasonStarts> = Object.fromEntries(men.map((m) => [m.id, {
    season: SEASON, snaps: m.started === false ? 100 : 700, sideSnaps: 1000, charted: {}, started: m.started === false ? [] : [SEASON - 1],
  }]));
  const injuries: Record<string, PastInjury[]> = Object.fromEntries(men.filter((m) => m.hurt === true).map((m) =>
    [m.id, [{ kind: "knee-acl", band: "MAJOR" as const, at: at("REGULAR_SEASON", 5, 7) }]]));
  return {
    teams: [TA, TB].map((t): Team => ({
      ...t, roster: onTeam(t), depthChart: { WR: t.id === TA.id && o.chart ? o.chart.map((x) => playerId(x)) : onTeam(t) },
      ...(t.id === TA.id && o.direction ? { direction: o.direction } : {}),
      ...(t.id === TA.id && o.squad ? { practiceSquad: o.squad.map((x) => playerId(x)) } : {}),
      ...(t.id === TA.id && o.reserve ? { reserve: o.reserve.map((x) => playerId(x)) } : {}),
    })),
    players: men.map(man), picks: [], classes: [], freeAgents: men.filter((m) => m.team === null).map((m) => playerId(m.id)),
    staff: [coach(TA, { motivation: o.motivation ?? 50, culture: o.culture ?? 50 }), coach(TB, { motivation: 50, culture: 50 })],
    playerMemory: { ...emptyMemory(), starts, injuries, personality: { ...emptyPersonalityMemory(), retirementWatch: true, ...memory } },
  };
}
const ctxAt = (day: CalendarStamp, o: { seed?: string; earlier?: FranchiseEvent[] } = {}) => ({
  day, season: day.season, seed: o.seed ?? "watch", rules: RULES, state: { standings: [], results: [], schedule: { games: [] } } as unknown as SeasonState, games: [],
  ...(o.earlier ? { earlier: o.earlier } : {}),
});
const step = (people: LeaguePeople, day: CalendarStamp = DAY, o: Parameters<typeof ctxAt>[1] = {}) => watchStep().run(people, ctxAt(day, o));
/** The squad with three times as many weaker men elsewhere: men worth asking about. */
const good = (men: Man[], memory: Partial<PersonalityMemory> = {}, o: Squad = {}) => squad(men, memory, { pool: 3 * men.length, ...o });
const memoryOf = (people: LeaguePeople | undefined) => people!.playerMemory!.personality!;
const get = (people: LeaguePeople, id: string) => people.players.find((p) => String(p.bio.id) === id)!;
const crowd = (n: number, m: Omit<Man, "id">, prefix = "m"): Man[] => Array.from({ length: n }, (_, i) => ({ id: `${prefix}-${String(i).padStart(4, "0")}`, ...m }));
const watching = (men: readonly { id: string }[], w: Partial<WatchMemory> = {}): Partial<PersonalityMemory> =>
  ({ watches: Object.fromEntries(men.map((m) => [m.id, { team: A, answer: "WAIT" as const, ...w }])) });

/** Worn-out veterans to whom football is little, beside as many to whom it is everything (each group's mean chance holds). */
const WEARY = { age: 36, identity: 1, hurt: true } as const;
const KEEN = { age: 36, identity: 99, hurt: true } as const;
const both = (n: number, extra: Partial<Man> = {}): Man[] => [...crowd(n, { ...WEARY, ...extra }, "weary"), ...crowd(n, { ...KEEN, ...extra }, "keen")];

// ─── 1. The chances ───────────────────────────────────────────────────────────────────────────────

describe("the chances (§7)", () => {
  it("stopping: more the less of his life football is, and the unhappier he is; a happy man no less than a content one", () => {
    expect(stopLean({ footballIdentity: 50, mood: 0 })).toBe(0);
    expect(stopLean({ footballIdentity: 20, mood: 0 })).toBeGreaterThan(0);
    expect(stopLean({ footballIdentity: 80, mood: 0 })).toBeCloseTo(-stopLean({ footballIdentity: 20, mood: 0 }), 10);
    expect(stopLean({ footballIdentity: 50, mood: -60 })).toBeCloseTo(0.6 * RETIREMENT_WATCH.lean.mood, 10);
    expect(stopLean({ footballIdentity: 50, mood: 60 })).toBe(0);
  });

  it("being heard: more the likelier he is to go, the older he is and the better; nobody asks a man in the lower half of his position; never past the most", () => {
    const { rate, asked, standing, most } = RETIREMENT_WATCH.open;
    expect(watchChance({ chance: 0, age: 36, place: 1 })).toBe(0);
    expect(watchChance({ chance: 0.1, age: 36, place: 1 })).toBeCloseTo(0.1 * rate, 10);
    expect(watchChance({ chance: 0.05, age: 36, place: 1 })).toBeCloseTo(0.05 * rate, 10);
    expect(watchChance({ chance: 1, age: 36, place: 1 })).toBe(most);
    const byPlace = [0, standing.from, 0.6, 0.8, 1].map((place) => watchChance({ chance: 0.1, age: 36, place }));
    expect(byPlace.slice(0, 2)).toEqual([0, 0]);
    expect(byPlace[2]!).toBeGreaterThan(0);
    expect(byPlace[3]!).toBeGreaterThan(byPlace[2]!);
    expect(byPlace[4]!).toBeGreaterThan(byPlace[3]!);
    const byAge = [22, 28, 30, 31, 32, 40].map((age) => watchChance({ chance: 0.1, age, place: 1 }));
    expect(byAge[0]).toBeCloseTo(0.1 * rate * asked.least, 10);
    expect(byAge[1]).toBe(byAge[0]);
    expect(byAge[2]!).toBeGreaterThan(byAge[1]!);
    expect(byAge[3]!).toBeGreaterThan(byAge[2]!);
    expect(byAge[4]!).toBeGreaterThan(byAge[3]!);
    expect(byAge[5]).toBe(byAge[4]);
  });

  it("a talk: more with a man his team needs, more on a contender, less on a rebuilding team", () => {
    const base = { importance: 0.5, contending: false, rebuilding: false };
    const p = answerTalkChance(base);
    expect(answerTalkChance({ ...base, importance: 1 })).toBeGreaterThan(p);
    expect(answerTalkChance({ ...base, importance: 0 })).toBeLessThan(p);
    expect(answerTalkChance({ ...base, contending: true })).toBeGreaterThan(p);
    expect(answerTalkChance({ ...base, rebuilding: true })).toBeLessThan(p);
  });

  it("what a talk takes off: more with a head coach who motivates and a strong culture, and with a loyalty bond; never below nothing", () => {
    const base = { motivation: 50, culture: 50, bond: 0 };
    const x = talkStays(base);
    expect(x).toBeCloseTo(RETIREMENT_WATCH.talk.most * RETIREMENT_WATCH.talk.base, 10);
    expect(talkStays({ ...base, motivation: 90 })).toBeGreaterThan(x);
    expect(talkStays({ ...base, culture: 90 })).toBeGreaterThan(x);
    expect(talkStays({ ...base, bond: 0.8 })).toBeGreaterThan(x);
    expect(talkStays({ ...base, bond: -0.8 })).toBeLessThan(x);
    expect(talkStays({ motivation: 1, culture: 1, bond: -9 })).toBe(0);
    expect(talkStays({ motivation: 99, culture: 99, bond: 9 })).toBe(RETIREMENT_WATCH.talk.most);
  });

  it("the cause is the largest of his reasons; with none of them, home and family", () => {
    const none = { longInjury: false, lostJob: false, ratingFall: 0, footballIdentity: 60, mood: 10 };
    const cases: [Partial<Parameters<typeof watchCause>[0]>, NeedId][] = [
      [{}, "geography"], [{ footballIdentity: 5 }, "geography"], [{ longInjury: true }, "facilities"], [{ lostJob: true }, "playingTime"],
      [{ ratingFall: 9 }, "production"], [{ mood: -90 }, "winning"], [{ mood: -90, grievance: "coachingStyle" }, "coachingStyle"],
      [{ longInjury: true, lostJob: true }, "facilities"], [{ lostJob: true, ratingFall: 9 }, "production"],
    ];
    for (const [x, cause] of cases) expect(watchCause({ ...none, ...x }), JSON.stringify(x)).toBe(cause);
  });
});

// ─── 2. Who goes ──────────────────────────────────────────────────────────────────────────────────

describe("each man's own push (`pushEach`)", () => {
  const chances = [0.02, 0.05, 0.1, 0.2, 0.02, 0.05];
  it("holds the group's mean, and moves each man the way his push goes against the rest", () => {
    const out = pushEach(chances, [1, 0, 0, 0, -1, 2]);
    expect(mean(out)).toBeCloseTo(mean(chances), 10);
    expect(out[0]!).toBeGreaterThan(out[4]!);
    expect(out[5]!).toBeGreaterThan(out[1]!);
    expect(out[1]!).toBeLessThan(chances[1]!);
  });
  it("changes nothing when every push is the same, or nobody can move; chances of 0 and 1 stay", () => {
    expect(pushEach(chances, chances.map(() => 0.7))).toStrictEqual(chances);
    expect(pushEach([0, 1], [3, -3])).toStrictEqual([0, 1]);
    expect(pushEach([], [])).toStrictEqual([]);
    const out = pushEach([0, 1, 0.2, 0.2], [3, 3, 1, 0]);
    expect(out.slice(0, 2)).toStrictEqual([0, 1]);
    expect(out[2]! + out[3]!).toBeCloseTo(0.4, 10);
    expect(out[2]!).toBeGreaterThan(out[3]!);
  });
});

describe("who goes at a moment", () => {
  const TIMINGS = ["IMMEDIATE", "SLOW", "LATE"] as const;
  type Extra = Partial<Pick<Parameters<typeof ownRetirements>[0], "push" | "letGoStop">>;
  const gone = (people: LeaguePeople, timing: OwnTiming, extra: Extra = {}) => ownRetirements({
    people, at: momentDay(timing), timing, seed: "watch", rules: RULES, cap: CAP, ...extra,
  }).events.flatMap((e) => (e.type === "PLAYER_RETIRED" ? [String(e.payload.player)] : []));
  /** The same people a year older, as they stand at camp. */
  const older = (people: LeaguePeople): LeaguePeople => ({ ...people, players: people.players.map((p) => ({ ...p, bio: { ...p.bio, age: p.bio.age + 1 } })) });
  const on = (people: LeaguePeople, t: OwnTiming) => (t === "LATE" ? older(people) : people);

  it("the men to whom football is less, and the unhappy, go in place of the rest; as many as without it", () => {
    const people = squad([...both(3000), ...crowd(1500, { age: 36, morale: -80 }, "sour"), ...crowd(1500, { age: 36, morale: 40 }, "glad")]);
    const push = stopPushes(people)!;
    const count = (ids: string[], prefix: string) => ids.filter((id) => id.startsWith(prefix)).length;
    let before: string[] = [], after: string[] = [];
    for (const t of TIMINGS) {
      before = [...before, ...gone(on(people, t), t)];
      after = [...after, ...gone(on(people, t), t, { push })];
    }
    expect(count(after, "weary")).toBeGreaterThan(count(before, "weary") * 1.2);
    expect(count(after, "keen")).toBeLessThan(count(before, "keen") * 0.8);
    expect(count(after, "sour")).toBeGreaterThan(count(after, "glad") * 1.5);
    expect(Math.abs(after.length - before.length) / before.length).toBeLessThan(0.08);
  });

  it("holds each group by itself: a push on the bench, on free agents or on another age moves no signed starter", () => {
    const starters = crowd(1200, { age: 33 }, "st");
    const people = squad([...starters, ...crowd(600, { age: 33, started: false }, "bench"), ...crowd(600, { age: 33, team: null }, "free"), ...crowd(600, { age: 27 }, "young")]);
    const push = (p: PlayerState) => (String(p.bio.id).startsWith("st") ? 0 : Number(String(p.bio.id).slice(-1)) / 3);
    for (const t of TIMINGS) {
      const mine = (ids: string[]) => ids.filter((id) => id.startsWith("st"));
      expect(mine(gone(on(people, t), t, { push }))).toStrictEqual(mine(gone(on(people, t), t)));
    }
  });

  it("the let-go men's stop chance is pushed the same way, its total held", () => {
    const n = 3000;
    const men = [...crowd(n, { age: 34, identity: 1, team: null }, "weary"), ...crowd(n, { age: 34, identity: 99, team: null }, "keen")];
    const year = (season: number): ContractYear => ({ season, baseSalary: 9e6, signingBonusProration: 0, guarantees: { fullyGuaranteed: false }, capHit: 9e6 });
    const people: LeaguePeople = {
      ...squad(men), deadMoney: [],
      contracts: men.map((m): PlayerContract => ({
        player: playerId(m.id), team: TA.id, signedAt: at("OFF_RESET_FA", 1, 3, SEASON - 2), kind: "VETERAN", signingBonus: 0, years: [year(SEASON - 1), year(SEASON)],
        ended: { at: momentDay("SLOW"), reason: "EXPIRED" },
      } as PlayerContract)),
    };
    const stops = (push?: (p: PlayerState) => number) => {
      const own = new Set(gone(people, "SLOW", push ? { push } : {}));
      return gone(people, "SLOW", { letGoStop: true, ...(push ? { push } : {}) }).filter((id) => !own.has(id));
    };
    const plain = stops(), pushed = stops(stopPushes(people)!);
    const weary = pushed.filter((id) => id.startsWith("weary")).length;
    expect(weary).toBeGreaterThan((pushed.length - weary) * 2);
    expect(Math.abs(pushed.length - plain.length) / plain.length).toBeLessThan(0.1);
  });

  it("no push, or the same push for everyone, is today's rule to the byte", () => {
    const people = squad(both(400));
    for (const t of TIMINGS) {
      const run = (extra: Extra) => JSON.stringify(ownRetirements({ people: on(people, t), at: momentDay(t), timing: t, seed: "watch", rules: RULES, cap: CAP, ...extra }));
      expect(run({ push: () => 0 })).toBe(run({}));
    }
  });

  it("the pushes are a man's lean, and on a watch what being heard adds less what the talk took; none before the step has run", () => {
    const men = [{ id: "plain", identity: 30, morale: -40 }, { id: "heard" }, { id: "talked" }];
    const people = squad(men, { watches: { heard: { team: A, answer: "WAIT" }, talked: { team: A, answer: "TALK", stays: 0.9 } } });
    const push = stopPushes(people)!;
    expect(push(get(people, "plain"))).toBe(stopLean({ footballIdentity: 30, mood: -40 }));
    expect(push(get(people, "heard"))).toBe(RETIREMENT_WATCH.heard);
    expect(push(get(people, "talked"))).toBeCloseTo(RETIREMENT_WATCH.heard - 0.9, 10);
    const { retirementWatch: _r, ...unmarked } = memoryOf(people);
    expect(stopPushes({ playerMemory: { ...people.playerMemory!, personality: unmarked } })).toBeUndefined();
    expect(stopPushes({})).toBeUndefined();
  });
});

describe("the chances the watch opens by (`yearlyChances`)", () => {
  it("are each man's over the year, read as the season's end reads him, with a review taken and not kept", () => {
    const men = [...both(20), { id: "calm", age: 27 }];
    const base = squad(men);
    // Last season's review had him five points better.
    const reviewed = { season: SEASON - 1, profile: "WR" as const, overall: 0, fall: 0 };
    const now = yearlyChances({ people: base, at: DAY, cap: CAP }).get("calm")!;
    const people: LeaguePeople = { ...base, playerMemory: { ...base.playerMemory!, lastReview: { calm: { ...reviewed, overall: positionOverall("WR", get(base, "calm").attributes.values) + 5 } } } };
    const chances = yearlyChances({ people, at: DAY, cap: CAP });
    expect([...chances.keys()].sort()).toEqual(men.map((m) => m.id).sort());
    expect(now.inputs.ratingFall).toBe(0);
    expect(chances.get("calm")!.inputs.ratingFall).toBeCloseTo(5, 6);
    expect(chances.get("calm")!.chance).toBeGreaterThan(now.chance);
    expect(people.playerMemory!.lastReview!["calm"]).toEqual({ ...reviewed, overall: people.playerMemory!.lastReview!["calm"]!.overall });
    const weary = get(people, "weary-0000");
    expect(chances.get("weary-0000")!.chance).toBe(retirementChance(retirementInputs({ player: weary, memory: people.playerMemory!, at: DAY, season: SEASON, cap: CAP })));
    // The pushes hold each group's mean.
    const pushed = yearlyChances({ people, at: DAY, cap: CAP, push: stopPushes(people)! });
    const sum = (m: typeof chances) => both(20).reduce((s, x) => s + m.get(x.id)!.chance, 0);
    expect(sum(pushed)).toBeCloseTo(sum(chances), 9);
    expect(pushed.get("weary-0000")!.chance).toBeGreaterThan(pushed.get("keen-0000")!.chance * 3);
  });
});

// ─── 3. The day men are heard ─────────────────────────────────────────────────────────────────────

describe("the day men are heard (§7)", () => {
  it("opens a watch, public, with its cause, answered the same day by his GM; a talk lifts his mood and takes some off his log-odds", () => {
    const people = good(both(60));
    const r = step(people)!;
    const taken = of(r.events, "PLAYER_STANCE_TAKEN");
    expect(taken.length).toBeGreaterThan(15);
    for (const e of taken) expect(e.payload).toMatchObject({ team: TA.id, stance: "RETIREMENT_WATCH", public: true });
    expect(who(taken).filter((id) => id.startsWith("weary")).length).toBeGreaterThan(taken.length * 0.8);
    for (const e of taken) expect(e.payload.cause).toBe(String(e.payload.player).startsWith("weary") ? "geography" : "facilities");
    const answers = of(r.events, "STANCE_ANSWERED");
    expect(who(answers)).toEqual(who(taken));
    for (const a of answers) expect(a.payload).toMatchObject({ team: TA.id, stance: "RETIREMENT_WATCH", authority: "GM", decidedBy: "NPC" });
    expect(new Set(answers.map((a) => a.payload.answer))).toEqual(new Set(["TALK", "WAIT"]));
    const memory = memoryOf(r.people);
    expect(Object.keys(memory.watches!).sort()).toEqual(who(taken));
    const settled = of(r.events, "MORALE_CHANGED");
    const stays = Math.round(100 * talkStays({ motivation: 50, culture: 50, bond: loyaltyBond(get(people, "weary-0000"), undefined, SEASON + 1, 0) })) / 100;
    expect(stays).toBeGreaterThan(RETIREMENT_WATCH.talk.most * RETIREMENT_WATCH.talk.base); // six seasons here
    for (const a of answers) {
      const id = String(a.payload.player), w = memory.watches![id]!, talked = a.payload.answer === "TALK";
      expect(w).toEqual({ team: A, answer: a.payload.answer, ...(talked ? { stays } : {}) });
      expect(get(r.people, id).condition.morale).toBe(talked ? RETIREMENT_WATCH.talk.lift : 0);
      expect(settled.filter((e) => String(e.payload.player) === id).map((e) => [e.payload.delta, e.payload.reason])).toEqual(talked ? [[RETIREMENT_WATCH.talk.lift, "STANCE_SETTLED"]] : []);
    }
    // Everybody else is as he was.
    for (const p of r.people.players) if (memory.watches![String(p.bio.id)] === undefined) expect(p).toBe(get(people, String(p.bio.id)));
  });

  it("only that day, and only men on a team's roster or reserve list", () => {
    const men = both(40);
    for (const day of [at("PLAYOFFS", 5, 7), at("OFF_EVAL", 1, 2), at("OFF_EVAL", 1, 7), at("TRAINING_CAMP", 1, 1)]) expect(step(good(men), day)?.events ?? [], JSON.stringify(day)).toEqual([]);
    expect(step(good(men, {}, { squad: men.map((m) => m.id) }))!.events).toEqual([]);
    expect(step(good(men.map((m) => ({ ...m, team: null }))))!.events).toEqual([]);
    expect(of(step(good(men, {}, { reserve: men.map((m) => m.id) }))!.events, "PLAYER_STANCE_TAKEN").length).toBeGreaterThan(8);
  });

  it("more the older and the better he is, and nobody in the lower half of his position's talent on teams", () => {
    const heard = (m: Partial<Man>, pool = 1200) => of(step(good(both(200, m), {}, { pool }))!.events, "PLAYER_STANCE_TAKEN").length;
    const veteran = heard({});
    expect(heard({ age: 26 })).toBeLessThan(veteran / 2);
    // Among fewer weaker men he is worth asking about less; weaker than most, not at all.
    expect(heard({}, 200)).toBeLessThan(veteran * 0.6);
    expect(heard({}, 200)).toBeGreaterThan(0);
    expect(heard({ rated: 30 })).toBe(0);
    // Free agents and prospects are not of the pool he is weighed in.
    const people = good(both(200));
    const spare = crowd(4000, { rated: 90, team: null }, "spare").map(man);
    expect(step({ ...people, players: [...people.players, ...spare] })!.events).toEqual(step(people)!.events);
  });

  it("a team talks more to the men it starts, and more a contender than a rebuilding team; a coach who motivates takes more off", () => {
    const men = both(300);
    const talks = (o: Squad) => {
      const answers = of(step(good(men, {}, o))!.events, "STANCE_ANSWERED");
      return answers.filter((a) => a.payload.answer === "TALK").length / answers.length;
    };
    expect(talks({ direction: "CONTEND" })).toBeGreaterThan(talks({ direction: "REBUILD" }) + 0.1);
    const stays = (o: Squad) => mean(Object.values(memoryOf(step(good(men, {}, o))!.people).watches!).flatMap((w) => (w.stays === undefined ? [] : [w.stays])));
    expect(stays({ motivation: 95, culture: 95 })).toBeGreaterThan(stays({ motivation: 5, culture: 5 }) + 0.3);
    // The men at the top of its chart against the rest, all alike, over many seeds.
    const alike = good(crowd(30, WEARY));
    const first = new Set(alike.teams[0]!.depthChart["WR"]!.slice(0, STARTERS["WR"]).map(String));
    const share = { first: [0, 0], rest: [0, 0] };
    for (let i = 0; i < 400; i++) {
      for (const a of of(step(alike, DAY, { seed: `watch-${i}` })!.events, "STANCE_ANSWERED")) {
        const n = first.has(String(a.payload.player)) ? share.first : share.rest;
        n[0]! += a.payload.answer === "TALK" ? 1 : 0;
        n[1]! += 1;
      }
    }
    expect(share.first[1]).toBeGreaterThan(100);
    expect(share.first[0]! / share.first[1]!).toBeGreaterThan(share.rest[0]! / share.rest[1]! + 0.04);
  });

  it("a good man whose deal runs out in the spring is worth a talk as much as one whose deal runs on", () => {
    const men = [...crowd(800, WEARY, "up"), ...crowd(800, WEARY, "on")];
    const year = (season: number): ContractYear => ({ season, baseSalary: 5e6, signingBonusProration: 0, guarantees: { fullyGuaranteed: false }, capHit: 5e6 });
    const people: LeaguePeople = {
      ...good(men),
      contracts: men.map((m): PlayerContract => ({
        player: playerId(m.id), team: TA.id, signedAt: at("OFF_RESET_FA", 1, 3, SEASON - 2), kind: "VETERAN", signingBonus: 0,
        years: [year(SEASON - 1), year(SEASON), ...(m.id.startsWith("up") ? [] : [year(SEASON + 1)])],
      } as PlayerContract)),
    };
    const answers = of(step(people)!.events, "STANCE_ANSWERED");
    const talks = (kind: string) => {
      const mine = answers.filter((a) => String(a.payload.player).startsWith(kind));
      expect(mine.length, kind).toBeGreaterThan(120);
      return mine.filter((a) => a.payload.answer === "TALK").length / mine.length;
    };
    const unneeded = answerTalkChance({ importance: 0, contending: false, rebuilding: false });
    expect(talks("up")).toBeGreaterThan(unneeded + 0.1);
    expect(talks("on")).toBeGreaterThan(unneeded + 0.1);
    expect(Math.abs(talks("up") - talks("on"))).toBeLessThan(0.1);
  });

  it("a man who signs for the coming season that same day has decided, and is not heard", () => {
    const men = both(40);
    const signed = (kind: "MINIMUM" | "ERFA_TENDER"): FranchiseEvent[] => men.map((m) => ({ type: "CONTRACT_SIGNED", payload: { player: playerId(m.id), team: TA.id, kind, years: 1 } }));
    expect(step(good(men), DAY, { earlier: signed("MINIMUM") })!.events).toEqual([]);
    // A tender is his team's doing.
    expect(step(good(men), DAY, { earlier: signed("ERFA_TENDER") })!.events).toEqual(step(good(men))!.events);
  });

  it("a man in a camp stance, or rehabbing his own way, is not heard: one stance at a time (§3); one sharing his plan is", () => {
    const men = both(40);
    const all = <T>(x: T) => Object.fromEntries(men.map((m) => [m.id, x]));
    const stance = { team: A, stance: "HOLDOUT" as const, cause: "money" as const, public: true, since: at("TRAINING_CAMP", 1, 1), weeks: 20, fines: 0 };
    const plan = { team: A, plan: "OWN" as const, since: at("REGULAR_SEASON", 9, 7), weeks: 9, answer: "INSIST" as const };
    expect(step(good(men, { stances: all(stance) }))!.events).toEqual([]);
    expect(step(good(men, { rehab: all(plan) }))!.events).toEqual([]);
    expect(step(good(men, { rehab: all({ ...plan, plan: "SHARED" as const }) }))!.events.length).toBeGreaterThan(0);
  });

  it("names the grievance behind his unhappiness when it is what weighs most, and he holds one against this team", () => {
    const men = [...crowd(80, { age: 36, morale: -100 }, "sour"), ...crowd(80, { ...KEEN, hurt: false }, "keen")];
    const grudge = (team: string) => ({ grudges: Object.fromEntries(men.map((m) => [m.id, { team, by: { roleClarity: 0.2, coachingStyle: 0.9 }, low: 4 }])) });
    const causes = (memory: Partial<PersonalityMemory>) => new Set(of(step(good(men, memory))!.events, "PLAYER_STANCE_TAKEN").filter((e) => String(e.payload.player).startsWith("sour")).map((e) => e.payload.cause));
    expect(causes(grudge(A))).toEqual(new Set(["coachingStyle"]));
    expect(causes(grudge(B))).toEqual(new Set(["winning"]));
    expect(causes({})).toEqual(new Set(["winning"]));
  });

  it("marks the walk's memory on its first day, does nothing on a quiet one, and waits for the weekly step to start the memory", () => {
    const people = good([{ id: "x", age: 24 }]);
    expect(step(people, at("REGULAR_SEASON", 6, 3))).toBeUndefined();
    const { retirementWatch: _r, ...unmarked } = memoryOf(people);
    const first = step({ ...people, playerMemory: { ...people.playerMemory!, personality: unmarked } }, at("TRAINING_CAMP", 1, 1))!;
    expect(first.events).toEqual([]);
    expect(memoryOf(first.people)).toEqual({ ...unmarked, retirementWatch: true });
    expect(step({ ...people, playerMemory: emptyMemory() })).toBeUndefined();
  });

  it("draws by the season seed, each man on his own fork", () => {
    const people = good(both(60));
    const run = (seed: string) => JSON.stringify(step(people, DAY, { seed })!.events);
    expect(run("one")).toBe(run("one"));
    expect(run("one")).not.toBe(run("two"));
  });
});

// ─── 4. How a watch ends ──────────────────────────────────────────────────────────────────────────

describe("how a watch ends (§7)", () => {
  const signed = (id: string, team: Team, kind: "VETERAN" | "FRANCHISE_TAG" | "RFA_TENDER"): FranchiseEvent =>
    ({ type: "CONTRACT_SIGNED", payload: { player: playerId(id), team: team.id, kind, years: 1 } });
  const MID = at("OFF_EVAL", 2, 3);

  it("the day he retires, signs a deal of his own or is traded; a tag or a tender is his team's doing, and a man let go is still thinking", () => {
    const men: Man[] = [{ id: "stays" }, { id: "tagged" }, { id: "tendered" }, { id: "resigned" }, { id: "moved", team: TB }, { id: "dealt", team: TB }, { id: "cut", team: null }];
    const people = squad(men, watching([...men, { id: "gone" }]));
    const r = step(people, MID, { earlier: [signed("resigned", TA, "VETERAN"), signed("moved", TB, "VETERAN"), signed("tagged", TA, "FRANCHISE_TAG"), signed("tendered", TA, "RFA_TENDER")] })!;
    expect(of(r.events, "PLAYER_STANCE_ENDED").map((e) => e.payload)).toEqual([
      { player: playerId("dealt"), team: TA.id, stance: "RETIREMENT_WATCH", how: "TRADED" },
      { player: playerId("gone"), team: TA.id, stance: "RETIREMENT_WATCH", how: "RETIRED" },
      { player: playerId("moved"), team: TA.id, stance: "RETIREMENT_WATCH", how: "DEAL" },
      { player: playerId("resigned"), team: TA.id, stance: "RETIREMENT_WATCH", how: "DEAL" },
    ]);
    expect(Object.keys(memoryOf(r.people).watches!).sort()).toEqual(["cut", "stays", "tagged", "tendered"]);
    // A quiet day in between says nothing.
    expect(step(squad([{ id: "stays" }], watching([{ id: "stays" }])), MID)!.events).toEqual([]);
  });

  it("after a moment some say they are back, more after the second, and by camp's first day everybody has", () => {
    const men = crowd(600, {});
    const back = (t: OwnTiming) => {
      const r = step(squad(men, watching(men)), momentDay(t))!;
      const ended = of(r.events, "PLAYER_STANCE_ENDED");
      expect(ended.every((e) => e.payload.how === "WITHDRAWN")).toBe(true);
      expect(Object.keys(memoryOf(r.people).watches ?? {}).length).toBe(men.length - ended.length);
      return ended.length / men.length;
    };
    expect(back("IMMEDIATE")).toBeGreaterThan(RETIREMENT_WATCH.back[0] - 0.06);
    expect(back("IMMEDIATE")).toBeLessThan(RETIREMENT_WATCH.back[0] + 0.06);
    expect(back("SLOW")).toBeGreaterThan(RETIREMENT_WATCH.back[1] - 0.06);
    expect(back("SLOW")).toBeLessThan(RETIREMENT_WATCH.back[1] + 0.06);
    expect(back("LATE")).toBe(1);
  });

  it("talked round and still that team's, he practices less in camp, and only there; his rest is over with the preseason", () => {
    const men: Man[] = [{ id: "rests" }, { id: "elsewhere", team: TB }, { id: "waited" }, { id: "never" }];
    const people = squad(men, { watches: { rests: { team: A, answer: "TALK", stays: 1 }, elsewhere: { team: A, answer: "TALK", stays: 1 }, waited: { team: A, answer: "WAIT" } } });
    const camp = step(people, momentDay("LATE"))!.people;
    expect(memoryOf(camp).rest).toEqual({ rests: { team: A } });
    const practiced = (day: CalendarStamp) => {
      const weeks = playerWeeks(camp, ctxAt(day), []);
      return men.map((m) => weeks.get(m.id)!.practiced);
    };
    expect(practiced(at("TRAINING_CAMP", 2, 7, SEASON + 1))).toEqual([RETIREMENT_WATCH.rest, 1, 1, 1]);
    expect(practiced(at("PRESEASON", 1, 7, SEASON + 1))).toEqual([1, 1, 1, 1]);
    expect(restShare(memoryOf(camp), "rests", B, { phase: "TRAINING_CAMP" })).toBe(1);
    expect(restShare(undefined, "rests", A, { phase: "TRAINING_CAMP" })).toBe(1);
    const after = step(camp, at("PRESEASON", 1, 1, SEASON + 1))!;
    expect(after.events).toEqual([]);
    expect(memoryOf(after.people).rest).toBeUndefined();
  });
});

// ─── 5. What the teams make of it ─────────────────────────────────────────────────────────────────

describe("what the teams make of it (§7)", () => {
  const memory: Partial<PersonalityMemory> = { watches: { talked: { team: A, answer: "TALK", stays: 1 }, planned: { team: A, answer: "WAIT" } } };

  it("a team that has not talked to him counts his points over the replacement grade for less; his own, having talked, counts on him", () => {
    const people = squad([{ id: "talked" }, { id: "planned" }, { id: "sure" }], memory);
    const view = aheadView((p) => p.attributes.values["speed"]!, aheadOptionsOf({}));
    view.setToday({ at: at("OFF_RESET_FA", 1, 2), people, rules: RULES });
    const read = (team: Team | undefined, id: string) => view.rate(team?.id, get(people, id));
    const less = (team: Team | undefined) => read(team, "sure") - RETIREMENT_WATCH.leaving * (read(team, "sure") - REPLACEMENT_GRADE);
    expect(read(TA, "sure")).toBeGreaterThan(REPLACEMENT_GRADE + 1);
    expect(read(TA, "talked")).toBe(read(TA, "sure"));
    expect(read(TB, "talked")).toBeCloseTo(less(TB), 10);
    expect(read(undefined, "talked")).toBeCloseTo(less(undefined), 10);
    for (const t of [TA, TB, undefined]) expect(read(t, "planned")).toBeCloseTo(less(t), 10);
    expect(leavingShare(memoryOf(people), "sure", A)).toBe(0);
    expect(leavingShare(undefined, "planned", A)).toBe(0);
  });

  it("only a team planning for his exit does, and only for its own man", () => {
    const m = memoryOf(squad([], memory));
    expect(plansForExit(m, "planned", A)).toBe(true);
    expect(plansForExit(m, "planned", B)).toBe(false);
    expect(plansForExit(m, "talked", A)).toBe(false);
    expect(plansForExit(undefined, "planned", A)).toBe(false);
    expect(watchOf(m, "planned", A)).toEqual({ team: A, answer: "WAIT" });
    expect(watchOf(m, "planned", B)).toBeUndefined();
    expect(watchOf(m, "planned", undefined)).toBeUndefined();
  });

  it("and it drafts as if he were gone: a team planning for its one good passer's exit takes the class's more often", () => {
    const POSITIONS = Object.keys(WANTED) as Position[];
    const rated = (id: string, position: Position, rating: number, team?: Team): PlayerState => ({
      ...man({ id, age: team ? 35 : 21, team: team ?? null }),
      bio: { id: playerId(id), displayName: id, position, age: team ? 35 : 21, heightIn: 74, weightLb: 210, draft: team ? "UDFA" : "PROSPECT", creditedSeasons: team ? 12 : 0 },
      attributes: { kind: "true", values: { ovr: rating }, traits: new Set<string>() },
    });
    const veterans = POSITIONS.flatMap((pos) => Array.from({ length: WANTED[pos] }, (_, i) => rated(`${pos}-${i}`, pos, pos === "QB" && i > 0 ? 45 : 80 - i, TA)));
    const others = POSITIONS.flatMap((pos) => Array.from({ length: WANTED[pos] }, (_, i) => rated(`B-${pos}-${i}`, pos, 80 - i, TB)));
    const prospects = [rated("passer", "QB", 60), rated("tackle", "LT", 76)];
    const draftClass: DraftClass = { draft: SEASON + 1, prospects: prospects.map((p) => p.bio.id) } as unknown as DraftClass;
    const people = (watch: Partial<PersonalityMemory>): LeaguePeople => ({
      teams: [{ ...TA, roster: veterans.map((p) => p.bio.id), depthChart: {} }, { ...TB, roster: others.map((p) => p.bio.id), depthChart: {} }],
      players: [...veterans, ...others, ...prospects], picks: [], classes: [draftClass], freeAgents: [], contracts: [], deadMoney: [],
      playerMemory: { ...emptyMemory(), personality: { ...emptyPersonalityMemory(), retirementWatch: true, ...watch } },
    });
    const picks = [{ draft: SEASON + 1, round: 1, originalTeam: TA.id, owner: TA.id, kind: "REGULAR" as const, overall: 1 }];
    // Forty draft days, each with its own errors on the boards: whom the team takes, and whether its phones count him.
    const days = (watch: Partial<PersonalityMemory>) => Array.from({ length: 40 }, (_, i) => {
      let counted = false;
      const r = runDraftDay(people(watch), {
        draft: SEASON + 1, picks, seed: `watch-${i}`, rules: RULES, rate: (p) => p.attributes.values["ovr"]!, scouting: () => 99,
        onTheClock: (view) => { counted = view.rosterOf(TA.id).some((p) => String(p.bio.id) === "QB-0"); return undefined; },
      });
      return { taken: String(r.selections[0]!.player), counted };
    });
    const passers = (d: ReturnType<typeof days>) => d.filter((x) => x.taken === "passer").length;
    const none = days({}), waits = days({ watches: { "QB-0": { team: A, answer: "WAIT" } } });
    expect(passers(none)).toBeGreaterThan(0);
    expect(passers(waits)).toBeGreaterThan(passers(none) + 8);
    expect(none.every((x) => x.counted)).toBe(true);
    expect(waits.some((x) => x.counted)).toBe(false);
    expect(days({ watches: { "QB-0": { team: A, answer: "TALK", stays: 1 } } })).toEqual(none);
  });
});

// ─── 6. Beside the other steps ────────────────────────────────────────────────────────────────────

describe("beside the other steps", () => {
  it("a man on a watch does not ask for a trade, nor rehab his own way: one stance at a time (§3)", () => {
    const sour = { id: "x", age: 30, morale: -90 };
    const grudges = { x: { team: A, by: { coachingStyle: 40 }, low: TRADE_REQUEST.weeks } };
    const asks = (w: Partial<PersonalityMemory>) => {
      const people = squad([sour], { tradeRequests: true, grudges, ...w });
      return of(requestStep().run(people, ctxAt(at("REGULAR_SEASON", 6, 7)))?.events ?? [], "PLAYER_STANCE_TAKEN").length;
    };
    expect(asks({})).toBe(1);
    expect(asks(watching([sour]))).toBe(0);
    expect(asks(watching([sour], { team: B }))).toBe(1); // a watch from a team he has left
    const men = crowd(40, { morale: -100 });
    const day = at("OFF_RESET_FA", 2, 3);
    const hurt = (w: Partial<PersonalityMemory>) => {
      const people = squad(men, { rehabPlans: true, ...w });
      const injured = { ...people, players: people.players.map((p) => ({
        ...p, attributes: { ...p.attributes, values: { ...p.attributes.values, bodyControl: 100 } },
        condition: { ...p.condition, injury: { kind: "knee-mcl", weeksRemaining: 8, playable: false, setting: "PRACTICE" as const, band: "LONG" as const, since: day } },
      })) };
      const earlier: FranchiseEvent[] = men.map((m) => ({ type: "INJURY_OCCURRED", payload: { player: playerId(m.id), kind: "knee-mcl", weeks: 8, setting: "PRACTICE", band: "LONG" } }));
      return of(rehabStep().run(injured, ctxAt(day, { earlier }))!.events, "PLAYER_STANCE_TAKEN").length;
    };
    expect(hurt({})).toBeGreaterThan(5);
    expect(hurt(watching(men))).toBe(0);
  });

  it("the fans' and media's watch list hears it", () => {
    const people = squad([{ id: "torn" }]);
    const said: FranchiseEvent = { type: "PLAYER_STANCE_TAKEN", payload: { player: playerId("torn"), team: TA.id, stance: "RETIREMENT_WATCH", cause: "geography", public: true } };
    const r = moodSteps()[0]!.run(people, ctxAt(DAY, { earlier: [said] }))!;
    expect(Object.keys(r.people.playerMemory!.mood!.watch)).toEqual(["torn"]);
    const mood = r.people.teams.find((t) => t.id === TA.id)!.mood!;
    expect(mood.filter((x) => x.subject.kind === "PLAYER").flatMap((x) => x.causes)).toEqual(["RETIREMENT_WATCH", "RETIREMENT_WATCH"]);
  });

  it("runs right after the weekly mood step, only when asked", () => {
    const ids = (c: Parameters<typeof personalitySteps>[0]) => personalitySteps(c).map((s) => s.id);
    expect(ids({ retirement: true })).toEqual(["personality:week", "personality:watch"]);
    expect(ids({ retirement: true, holdouts: true, requests: true, rehab: true })[1]).toBe("personality:watch");
    expect(ids({ retirement: false })).toEqual(ids({}));
  });
});

// ─── 7. In the season's walk ──────────────────────────────────────────────────────────────────────

describe("in the season's walk", () => {
  // The players' test league, where football is little to every third man of a team.
  function walkPeople(): LeaguePeople {
    const start = startingPeople();
    return {
      ...start,
      players: start.players.map((p, i) => (i % 3 !== 0 ? p : {
        ...p, attributes: { ...p.attributes, values: { ...p.attributes.values, footballIdentity: 5 } }, condition: { ...p.condition, morale: -40 },
      })),
    };
  }
  const players = { development: true, injuries: true, retirement: "choice" as const };
  const walk = { league, season: WALK_SEASON, seed: league.seed, resolve, players, through: "YEAR" as const };
  const on = runSeason({ ...walk, personality: { retirement: true }, people: walkPeople() });
  const off = runSeason({ ...walk, personality: {}, people: walkPeople() });
  type Said = FranchiseEventEnvelope & { event: Taken | Answered | Ended };
  const stances = (events: readonly FranchiseEventEnvelope[]) => events.filter((e) => ["PLAYER_STANCE_TAKEN", "STANCE_ANSWERED", "PLAYER_STANCE_ENDED"].includes(e.event.type)) as Said[];
  const opened = stances(on.events).filter((e) => e.event.type === "PLAYER_STANCE_TAKEN");
  const next = runSeason({
    ...walk, season: WALK_SEASON + 1, personality: { retirement: true }, people: turnYear(on.people!, { season: WALK_SEASON + 1, rules: RULES }).people,
    stopAfter: at("TRAINING_CAMP", 1, 1, WALK_SEASON + 1),
  });

  it("men are heard only on the offseason's first day, each answered that day by his GM, and each watch ends once, all by camp's first day", () => {
    expect(opened.length).toBeGreaterThan(5);
    for (const e of opened) expect(e.at).toMatchObject({ season: WALK_SEASON, ...WATCH_DAY });
    const live = new Set<string>();
    const how = new Map<string, number>();
    for (const e of [...stances(on.events), ...stances(next.events)]) {
      const id = String(e.event.payload.player);
      expect(e.event.payload.stance).toBe("RETIREMENT_WATCH");
      if (e.event.type === "PLAYER_STANCE_TAKEN") { expect(live.has(id), id).toBe(false); live.add(id); continue; }
      expect(live.has(id), id).toBe(true);
      if (e.event.type === "STANCE_ANSWERED") { expect(e.event.payload).toMatchObject({ authority: "GM", decidedBy: "NPC" }); expect(e.at).toEqual(opened[0]!.at); continue; }
      live.delete(id);
      how.set(e.event.payload.how, (how.get(e.event.payload.how) ?? 0) + 1);
    }
    expect([...live]).toEqual([]);
    expect(memoryOf(next.people).watches).toBeUndefined();
    expect(how.get("WITHDRAWN")!).toBeGreaterThan(0);
    // A watch that ended with him retiring ended the day he did.
    for (const e of [...stances(on.events), ...stances(next.events)]) {
      if (e.event.type !== "PLAYER_STANCE_ENDED" || e.event.payload.how !== "RETIRED") continue;
      const id = String(e.event.payload.player);
      expect([...on.events, ...next.events].some((x) => x.event.type === "PLAYER_RETIRED" && String(x.event.payload.player) === id && compareStamps(x.at, e.at) === 0), id).toBe(true);
    }
  });

  it("stopped in the spring and carried on through a save gives the straight walk", () => {
    const first = runSeason({ ...walk, personality: { retirement: true }, people: walkPeople(), stopAfter: at("OFF_EVAL", 1, 3, WALK_SEASON) });
    const p = first.people!;
    expect(Object.keys(memoryOf(p).watches!).length).toBe(opened.length);
    const save = makeSave({
      league: { ...league, teams: p.teams }, calendar: first.calendar, season: first.state, createdBy: "test", players: p.players,
      development: {
        events: first.stepEvents!.filter((e) => e.step.startsWith(PLAYER_STEP_PREFIX) || e.step.startsWith(PERSONALITY_STEP_PREFIX)).map((e) => e.envelope),
        depthMemory: p.playerMemory!,
      },
    });
    const loaded = readSave(JSON.stringify(save, (_k, v: unknown) => (v instanceof Set ? [...v] : v)));
    expect(loaded.development!.people.playerMemory!.personality).toEqual(memoryOf(p));
    expect(loaded.development!.people.playerMemory!.personality!.retirementWatch).toBe(true);
    const second = runSeason({
      ...walk, personality: { retirement: true }, people: { ...p, ...loaded.development!.people, freeAgents: p.freeAgents, staff: p.staff! },
      resumeFrom: loaded.save.world.season!, stepsDoneThrough: loaded.save.calendar, resumeEvents: loaded.development!.events,
    });
    const said = (r: typeof on) => r.events.filter((e) => e.event.type === "PLAYER_RETIRED" || stances([e]).length > 0).map((e) => ({ at: e.at, event: e.event }));
    expect(said(on).length).toBeGreaterThan(opened.length * 2);
    expect(JSON.stringify(said(second))).toBe(JSON.stringify(said(on)));
    expect(memoryOf(second.people)).toEqual(memoryOf(on.people));
    expect(JSON.stringify(second.people!.players)).toBe(JSON.stringify(on.people!.players));
  });

  it("switched off, is today's walk, event for event, whether left out or set to false", () => {
    const no = runSeason({ ...walk, personality: { retirement: false }, people: walkPeople() });
    expect(JSON.stringify(no.events)).toBe(JSON.stringify(off.events));
    expect(JSON.stringify(no.people)).toBe(JSON.stringify(off.people));
    expect(stances(off.events)).toEqual([]);
    expect(memoryOf(off.people).retirementWatch).toBeUndefined();
  });

  it("needs players who retire by their own choice", () => {
    const go = (p: NonNullable<Parameters<typeof runSeason>[0]["players"]>) => () => runSeason({ ...walk, players: p, personality: { retirement: true }, people: walkPeople(), stopAfter: at("TRAINING_CAMP", 1, 2, WALK_SEASON) });
    expect(go({ development: true, injuries: true })).toThrow(/their own choice/);
    expect(go({ retirement: "choice" })).toThrow(/their own choice/);
  });
});
