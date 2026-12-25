/**
 * ADR-105 §6 (build step 4): rehab plans and rifts, with `personality: { rehab: true }` and the players' injuries:
 *  1. the chances move as §6 says: doubting the diagnosis by how much he cares about the medical staff and by the same
 *     injury before; his own way by his body control, his unhappiness and that doubt, less with a loyalty bond; a
 *     shared plan by his body control; his head coach agreeing by his culture, his edge, how much he needs the man and
 *     what the weeks may cost; giving in; going public; the labor deal's fines;
 *  2. the day he is hurt: a man out four weeks or more on a team's roster or reserve list, once; his own way is a
 *     stance, answered the same day by his head coach; a shared plan is quiet; no second stance beside a camp stance
 *     or a trade request;
 *  3. each week's end: a rift's fines (none with a second doctor behind him), giving in, going public by his
 *     volatility and surely once the doctors' date has passed; each plan's weeks past that date, drawn once;
 *  4. a plan ends when he is over the injury, or has left his team;
 *  5. the weekly mood step reads it: no sour note under a plan he trusts, a bigger one in a rift, and a leader's rift
 *     keeps its voice in the room;
 *  6. what a rift leaves: his team reads him lower this season and the next, by its GM's tolerance, and has no ties to
 *     him in a trade; no other team reads it;
 *  7. a man rehabbing his own way does not ask for a trade too; the watch list hears a public rift;
 *  8. in the season's walk: only on the day a man is hurt four weeks or more, every answer his head coach's by the
 *     computer, each stance ended at most once, nobody back before his team's date; stopped and carried on through a
 *     save, the straight walk; off (absent, or false), today's walk, event for event; and it needs the injuries.
 */
import { describe, expect, it } from "vitest";
import {
  ATTRIBUTE_REGISTRY_V1, DEFAULT_LEAGUE_RULES, compareStamps, playerId, staffId,
  type AttributeMap, type CalendarStamp, type FranchiseEvent, type FranchiseEventEnvelope, type Injury, type PlayerState, type SeasonState,
  type StaffState, type Team, type TeamStance,
} from "@ff/contracts";
import {
  PERSONALITY_STEP_PREFIX, PLAYER_STEP_PREFIX, REHAB, TOLERANCE_KEYS, TRADE_REQUEST, WEEKLY_MOOD, aheadOptionsOf, aheadView, agreeChance,
  buildLeague, doubtChance, emptyPersonalityMemory, gamesAtStake, holdsRift, injurySour, isRift, makeSave, moodSteps, ownWayChance, personalitySteps, readSave,
  rehabFine, rehabOf, rehabStep, requestStep, riftGiveInChance, riftPublicChance, riftShare, runSeason, sharedChance,
  type LeaguePeople, type PersonalityMemory, type RehabMemory, type StanceMemory,
} from "../src/index.js";
import { REPLACEMENT_GRADE } from "../src/draft/board.js";
import { bandFor, healWeek, weekNumber } from "../src/players/injuries.js";
import { emptyMemory, type PastInjury } from "../src/players/types.js";
import { SEASON as WALK_SEASON, league, resolve, startingPeople } from "./playersWorld.js";

const RULES = DEFAULT_LEAGUE_RULES;
const SEASON = 2026;
const at = (phase: CalendarStamp["phase"], week: number, day: number, season = SEASON): CalendarStamp => ({ season, phase, week, day });
const HURT_DAY = at("REGULAR_SEASON", 5, 7);
const weekEnd = (week: number) => at("REGULAR_SEASON", week, 7);
const MID_WEEK = at("REGULAR_SEASON", 6, 3);

type Taken = Extract<FranchiseEvent, { type: "PLAYER_STANCE_TAKEN" }>;
type Answered = Extract<FranchiseEvent, { type: "STANCE_ANSWERED" }>;
type Ended = Extract<FranchiseEvent, { type: "PLAYER_STANCE_ENDED" }>;
const of = <T extends FranchiseEvent["type"]>(events: readonly FranchiseEvent[], type: T) => events.filter((e) => e.type === type) as Extract<FranchiseEvent, { type: T }>[];
const who = (events: readonly { payload: { player: unknown } }[]) => events.map((e) => String(e.payload.player)).sort();
const mean = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

// ─── A small squad: one team's receivers, and a second team to go to ────────────────────────────

const ACTIVE = Object.values(ATTRIBUTE_REGISTRY_V1.attributes).filter((d) => d.status === "active").map((d) => String(d.id));
const [TA, TB] = buildLeague("rehab-world").teams as [Team, Team];
const A = String(TA.id), B = String(TB.id);

interface Man {
  id: string; team?: Team; control?: number; volatility?: number; leadership?: number; morale?: number; facilities?: number;
  /** Weeks left on an injury from `since` (the day he was hurt unless told). */
  out?: number; since?: CalendarStamp; kind?: string;
}
const injuryOf = (weeks: number, since: CalendarStamp, kind = "knee-mcl"): Injury =>
  ({ kind, weeksRemaining: weeks, playable: false, setting: "GAME", band: bandFor(weeks), since });
function man(m: Man): PlayerState {
  const values: AttributeMap = Object.fromEntries(ACTIVE.map((a) => [a, 60]));
  values["bodyControl"] = m.control ?? 50;
  values["volatility"] = m.volatility ?? 50;
  values["leadership"] = m.leadership ?? 20;
  return {
    bio: { id: playerId(m.id), displayName: m.id, position: "WR", age: 26, heightIn: 74, weightLb: 210, draft: "UDFA", creditedSeasons: 0 },
    attributes: { kind: "true", values, traits: new Set<string>() },
    condition: { stamina: 100, morale: m.morale ?? 0, ...(m.out !== undefined ? { injury: injuryOf(m.out, m.since ?? HURT_DAY, m.kind) } : {}) },
    personality: { needs: m.facilities === undefined ? {} : { facilities: m.facilities }, type: "quiet" },
    teamId: (m.team ?? TA).id,
  };
}
function coach(t: Team, role: "HEAD_COACH" | "GM", attributes: Record<string, number>): StaffState {
  return {
    id: staffId(`${role}-${String(t.id)}`), displayName: `${role} ${String(t.id)}`, role, age: 50, attributes, lineage: [],
    personalityType: "quiet", teamId: t.id, career: [{ level: "NFL", role, team: t.id, employer: String(t.id), firstSeason: 2020, seasons: [] }],
  };
}
interface Squad { stance?: TeamStance; culture?: number; edge?: number; doctors?: number; chart?: readonly string[]; squad?: readonly string[]; injuries?: Record<string, PastInjury[]> }
function squad(men: Man[], memory: Partial<PersonalityMemory> = {}, o: Squad = {}): LeaguePeople {
  const benched = new Set(o.squad ?? []);
  const onTeam = (t: Team) => men.filter((m) => (m.team ?? TA).id === t.id && !benched.has(m.id)).map((m) => playerId(m.id));
  return {
    teams: [TA, TB].map((t): Team => ({
      ...t, roster: onTeam(t), stance: t.id === TA.id ? o.stance ?? "HOLD" : "HOLD",
      depthChart: { WR: t.id === TA.id && o.chart ? o.chart.map((x) => playerId(x)) : onTeam(t) },
      ...(t.id === TA.id && benched.size > 0 ? { practiceSquad: [...benched].map((x) => playerId(x)) } : {}),
    })),
    players: men.map(man), picks: [], classes: [], freeAgents: [],
    staff: [
      coach(TA, "HEAD_COACH", { culture: o.culture ?? 50, edge: o.edge ?? 50 }), coach(TB, "HEAD_COACH", { culture: 50, edge: 50 }),
      coach(TA, "GM", o.doctors === undefined ? {} : { [TOLERANCE_KEYS.doctors]: o.doctors }),
    ],
    playerMemory: { ...emptyMemory(), ...(o.injuries ? { injuries: o.injuries } : {}), personality: { ...emptyPersonalityMemory(), rehabPlans: true, ...memory } },
  };
}
const occurred = (id: string, weeks: number): FranchiseEvent =>
  ({ type: "INJURY_OCCURRED", payload: { player: playerId(id), kind: "knee-mcl", weeks, setting: "GAME", band: bandFor(weeks) } });
const ctxAt = (day: CalendarStamp, o: { seed?: string; earlier?: FranchiseEvent[]; dayStart?: LeaguePeople } = {}) => ({
  day, season: day.season, seed: o.seed ?? "rehab", rules: RULES, state: { standings: [], results: [], schedule: { games: [] } } as unknown as SeasonState, games: [],
  ...(o.earlier ? { earlier: o.earlier } : {}), ...(o.dayStart ? { dayStart: o.dayStart } : {}),
});
const step = (people: LeaguePeople, day: CalendarStamp, o: Parameters<typeof ctxAt>[1] = {}) => rehabStep().run(people, ctxAt(day, o));
/** The step on the day every man with an injury from that day was hurt. */
const hurtToday = (people: LeaguePeople, day: CalendarStamp = HURT_DAY, o: Parameters<typeof ctxAt>[1] = {}) => step(people, day, {
  ...o, earlier: people.players.flatMap((p) => (p.condition.injury && compareStamps(p.condition.injury.since, day) === 0 ? [occurred(String(p.bio.id), p.condition.injury.weeksRemaining)] : [])),
});
const memoryOf = (people: LeaguePeople | undefined) => people!.playerMemory!.personality!;
const get = (people: LeaguePeople, id: string) => people.players.find((p) => String(p.bio.id) === id)!;
const crowd = (n: number, m: Omit<Man, "id">, prefix = "m"): Man[] => Array.from({ length: n }, (_, i) => ({ id: `${prefix}-${String(i).padStart(3, "0")}`, ...m }));
const plan = (r: Partial<RehabMemory> = {}): RehabMemory => ({ team: A, plan: "OWN", since: HURT_DAY, weeks: 0, answer: "INSIST", ...r });
/** Sure to go his own way: he trusts nobody but his own people, and he is as unhappy as can be. */
const ALONE = { control: 100, morale: -100, out: 6, facilities: 2 } as const;
/** `n` seeds' share of men who go their own way. */
const shareOf = (men: Man[], count: (r: NonNullable<ReturnType<typeof step>>) => number, o: Squad = {}, day = HURT_DAY): number =>
  count(hurtToday(squad(men, {}, o), day)!) / men.length;

// ─── 1. The chances ───────────────────────────────────────────────────────────────────────────────

describe("the chances (§6)", () => {
  it("doubting the diagnosis: more the more he cares about the medical staff, and when he was hurt the same way before", () => {
    expect(doubtChance({ facilities: 1, again: false })).toBeCloseTo(REHAB.doubt.chance, 10);
    expect(doubtChance({ facilities: 2, again: false })).toBeGreaterThan(doubtChance({ facilities: 1, again: false }));
    expect(doubtChance({ facilities: 1, again: true })).toBeGreaterThan(doubtChance({ facilities: 1, again: false }));
    expect(doubtChance({ facilities: 0, again: false })).toBe(0);
    expect(doubtChance({ facilities: 50, again: true })).toBe(1);
  });

  it("his own way: rare for a typical man, more with his body control, his unhappiness and his doubt, less with a loyalty bond", () => {
    const typical = { bodyControl: 40, mood: 0, doubts: false, bond: 0.05 };
    const p = ownWayChance(typical);
    expect(p).toBeGreaterThan(0);
    expect(p).toBeLessThan(0.005);
    expect(ownWayChance({ ...typical, bodyControl: 90 })).toBeGreaterThan(p);
    expect(ownWayChance({ ...typical, mood: -60 })).toBeGreaterThan(p);
    expect(ownWayChance({ ...typical, mood: 60 })).toBe(p); // a happy man is no less likely than a content one
    expect(ownWayChance({ ...typical, doubts: true })).toBeGreaterThan(p);
    expect(ownWayChance({ ...typical, bond: 0.5 })).toBeLessThan(p);
  });

  it("a shared plan: none low in body control, all high, a share between", () => {
    expect(sharedChance(REHAB.shared.from)).toBe(0);
    expect(sharedChance(REHAB.shared.to)).toBe(1);
    expect(sharedChance((REHAB.shared.from + REHAB.shared.to) / 2)).toBeCloseTo(0.5, 10);
    expect(sharedChance(0)).toBe(0);
    expect(sharedChance(100)).toBe(1);
  });

  it("agreeing: more a head coach of a strong culture, less an edgy one, more to a man he needs, more when the weeks cost no games, less in a playoff race", () => {
    const base = { culture: 50, edge: 50, importance: 0.5, games: true, race: false };
    const p = agreeChance(base);
    expect(agreeChance({ ...base, culture: 90 })).toBeGreaterThan(p);
    expect(agreeChance({ ...base, edge: 90 })).toBeLessThan(p);
    expect(agreeChance({ ...base, importance: 1 })).toBeGreaterThan(p);
    expect(agreeChance({ ...base, games: false })).toBeGreaterThan(p);
    expect(agreeChance({ ...base, race: true })).toBeLessThan(p);
  });

  it("giving in: less the more he trusts his own people, the unhappier and the more volatile he is, more with a loyalty bond and with his fines", () => {
    const base = { bodyControl: 60, mood: -20, volatility: 50, bond: 0.1, fines: 0 };
    const p = riftGiveInChance(base);
    expect(riftGiveInChance({ ...base, bodyControl: 95 })).toBeLessThan(p);
    expect(riftGiveInChance({ ...base, mood: -80 })).toBeLessThan(p);
    expect(riftGiveInChance({ ...base, volatility: 90 })).toBeLessThan(p);
    expect(riftGiveInChance({ ...base, bond: 0.5 })).toBeGreaterThan(p);
    expect(riftGiveInChance({ ...base, fines: 1 })).toBeGreaterThan(p);
  });

  it("going public: more the more volatile he is", () => {
    expect(riftPublicChance(90)).toBeGreaterThan(riftPublicChance(20));
    expect(riftPublicChance(20)).toBeGreaterThan(0);
  });

  it("the labor deal's fine: 40% of the year's most for a first offense, 70% for a second, all of it after; its last year's past its end", () => {
    expect([1, 2, 3, 4].map((n) => rehabFine(2026, n))).toEqual([6_794, 11_889, 16_984, 16_984]);
    expect(rehabFine(2020, 3)).toBe(14_650);
    expect(rehabFine(2030, 3)).toBe(19_117);
    expect(rehabFine(2041, 3)).toBe(19_117);
  });

  it("knows whether the weeks past the doctors' date could cost games", () => {
    // Hurt in week 5, out six weeks: back for week 12, and a rift could keep him out through week 15.
    expect(gamesAtStake(at("REGULAR_SEASON", 5, 7), 6, false, RULES)).toBe(true);
    // Hurt in week 13, out five: back once the season is over; a playoff team would miss him then.
    expect(gamesAtStake(at("REGULAR_SEASON", 13, 7), 5, false, RULES)).toBe(false);
    expect(gamesAtStake(at("REGULAR_SEASON", 13, 7), 5, true, RULES)).toBe(true);
    // Hurt in the spring, back in the summer: nothing to miss.
    expect(gamesAtStake(at("OFF_DRAFT", 1, 3), 8, true, RULES)).toBe(false);
    // Hurt in week 10 and out 40 weeks: back in the next preseason, and a rift could cost its first two games.
    expect(gamesAtStake(at("REGULAR_SEASON", 10, 7), 40, false, RULES)).toBe(true);
    expect(gamesAtStake(at("REGULAR_SEASON", 10, 7), 36, false, RULES)).toBe(false);
  });
});

// ─── 2. The day he is hurt ────────────────────────────────────────────────────────────────────────

describe("the day he is hurt (§6)", () => {
  it("a man out four weeks or more may go his own way: a stance over the medical staff, private, answered by his head coach that day", () => {
    const men = crowd(40, ALONE);
    const r = hurtToday(squad(men))!;
    const taken = of(r.events, "PLAYER_STANCE_TAKEN");
    expect(taken.length).toBeGreaterThan(20);
    for (const e of taken) expect(e.payload).toMatchObject({ team: TA.id, stance: "OWN_REHAB", cause: "facilities", public: false });
    const answers = of(r.events, "STANCE_ANSWERED");
    expect(who(answers)).toEqual(who(taken));
    for (const a of answers) expect(a.payload).toMatchObject({ team: TA.id, stance: "OWN_REHAB", authority: "COACH", decidedBy: "NPC" });
    expect(new Set(answers.map((a) => a.payload.answer))).toEqual(new Set(["AGREE_PLAN", "INSIST"]));
    const memory = memoryOf(r.people);
    for (const a of answers) {
      const id = String(a.payload.player);
      expect(memory.rehab![id]).toMatchObject({ team: A, plan: "OWN", since: HURT_DAY, weeks: 0, answer: a.payload.answer });
      expect(memory.rehab![id]!.public).toBeUndefined();
      // Agreeing lifts his mood; insisting is a rift, which his team remembers.
      const agreed = a.payload.answer === "AGREE_PLAN";
      expect(get(r.people, id).condition.morale).toBe(-100 + (agreed ? REHAB.mood.agreed : 0));
      expect(memory.rifts?.[id]).toEqual(agreed ? undefined : { team: A, season: SEASON });
    }
    expect(of(r.events, "MORALE_CHANGED").every((e) => e.payload.reason === "STANCE_SETTLED" && e.payload.delta === REHAB.mood.agreed)).toBe(true);
    // The rest share the plan, quietly: every man here trusts his own people.
    const shared = men.filter((m) => memory.rehab![m.id]!.plan === "SHARED");
    expect(shared.length).toBe(men.length - taken.length);
  });

  it("the more he trusts his own people, the unhappier he is, and with the same injury before, the more go their own way", () => {
    const own = (r: { events: FranchiseEvent[] }) => of(r.events, "PLAYER_STANCE_TAKEN").length;
    const typical = shareOf(crowd(200, { control: 40, out: 6 }), own);
    const proud = shareOf(crowd(200, { control: 90, morale: -40, out: 6 }), own);
    expect(typical).toBeLessThan(0.03);
    expect(proud).toBeGreaterThan(typical + 0.1);
    const men = crowd(200, { control: 80, morale: -30, out: 6 });
    const before: PastInjury = { kind: "knee-mcl", band: "LONG", at: at("REGULAR_SEASON", 3, 7, SEASON - 1), healed: at("REGULAR_SEASON", 9, 7, SEASON - 1) };
    expect(shareOf(men, own, { injuries: Object.fromEntries(men.map((m) => [m.id, [before]])) })).toBeGreaterThan(shareOf(men, own));
  });

  it("low in body control he takes the doctors' plan; in the middle some share it with their own people; neither says a word", () => {
    const low = hurtToday(squad(crowd(60, { control: 10, out: 6 })))!;
    expect(low.events).toEqual([]);
    expect(memoryOf(low.people).rehab).toBeUndefined();
    const middle = hurtToday(squad(crowd(60, { control: 50, morale: 50, facilities: 0, out: 6 })))!;
    const shared = Object.values(memoryOf(middle.people).rehab ?? {}).filter((r) => r.plan === "SHARED");
    expect(shared.length).toBeGreaterThan(15);
    expect(shared.length).toBeLessThan(45);
    expect(of(middle.events, "PLAYER_STANCE_TAKEN").length).toBeLessThan(5);
  });

  it("only four weeks or more, only on a team's roster or reserve list, and only over the injury he has", () => {
    const quiet = (people: LeaguePeople, o: Parameters<typeof ctxAt>[1] = {}) => {
      const r = hurtToday(people, HURT_DAY, o);
      expect(r?.events ?? []).toEqual([]);
      expect(memoryOf(r?.people ?? people).rehab).toBeUndefined();
    };
    quiet(squad(crowd(30, { ...ALONE, out: REHAB.weeks - 1 })));
    const men = crowd(30, ALONE);
    quiet(squad(men, {}, { squad: men.map((m) => m.id) })); // his practice squad's men are not read
    // An injury he had before today is none of today's.
    const older = squad(crowd(30, { ...ALONE, since: weekEnd(3) }));
    const r = step(older, HURT_DAY, { earlier: older.players.map((p) => occurred(String(p.bio.id), 6)) });
    expect(r?.events ?? []).toEqual([]);
    // On the reserve list he went to today, he is read.
    const listed = squad(men);
    const moved = { ...listed, teams: listed.teams.map((t) => (t.id === TA.id ? { ...t, reserve: t.roster, roster: [], depthChart: {} } : t)) };
    expect(of(hurtToday(moved, HURT_DAY, { dayStart: listed })!.events, "PLAYER_STANCE_TAKEN").length).toBeGreaterThan(15);
  });

  it("a man in a camp stance, or with a trade request standing, takes no second stance; he may still share the plan", () => {
    const men = crowd(30, ALONE);
    const stance: StanceMemory = { team: A, stance: "HOLD_IN", cause: "money", public: true, since: at("TRAINING_CAMP", 1, 1), weeks: 1, fines: 0 };
    const camp = hurtToday(squad(men, { stances: Object.fromEntries(men.map((m) => [m.id, stance])) }))!;
    const asked = hurtToday(squad(men, { requests: Object.fromEntries(men.map((m) => [m.id, { ...stance, stance: "TRADE_REQUEST" as const, public: false }])) }))!;
    for (const r of [camp, asked]) {
      expect(r.events).toEqual([]);
      expect(Object.values(memoryOf(r.people).rehab!).every((x) => x.plan === "SHARED")).toBe(true);
    }
  });

  it("his head coach agrees more with a strong culture and a soft edge, and when the weeks could cost no games", () => {
    const men = crowd(150, ALONE);
    const agreed = (o: Squad, day = HURT_DAY) => {
      const r = hurtToday(squad(men.map((m) => ({ ...m, since: day })), {}, o), day)!;
      const answers = of(r.events, "STANCE_ANSWERED");
      return answers.filter((a) => a.payload.answer === "AGREE_PLAN").length / answers.length;
    };
    expect(agreed({ culture: 95, edge: 5 })).toBeGreaterThan(agreed({ culture: 5, edge: 95 }) + 0.3);
    expect(agreed({}, at("OFF_DRAFT", 1, 7))).toBeGreaterThan(agreed({}) + 0.15);
    expect(agreed({ stance: "BUY" })).toBeLessThan(agreed({ stance: "HOLD" }));
    // Last season's stance says nothing in the spring.
    expect(agreed({ stance: "BUY" }, at("OFF_DRAFT", 1, 7))).toBe(agreed({ stance: "HOLD" }, at("OFF_DRAFT", 1, 7)));
  });

  it("remembers in a rift that he started, by the depth chart as the day began", () => {
    const men = crowd(20, ALONE);
    const before = squad(men, {}, { chart: men.map((m) => m.id) }); // the chart's first three start
    const after = { ...before, teams: before.teams.map((t) => ({ ...t, depthChart: {} })) }; // off it as they go on injured reserve
    const rifts = Object.entries(memoryOf(hurtToday(after, HURT_DAY, { dayStart: before })!.people).rehab!).filter(([, r]) => isRift(r));
    expect(rifts.length).toBeGreaterThan(3);
    for (const [id, r] of rifts) expect(r.starter === true, id).toBe(men.slice(0, 3).some((m) => m.id === id));
  });
});

// ─── 3. Each week's end ───────────────────────────────────────────────────────────────────────────

describe("each week's end (§6)", () => {
  const inRift = (n: number, m: Omit<Man, "id">, r: Partial<RehabMemory> = {}) => {
    const men = crowd(n, m);
    return squad(men, {
      rehab: Object.fromEntries(men.map((x) => [x.id, plan(r)])), rifts: Object.fromEntries(men.map((x) => [x.id, { team: A, season: SEASON }])),
    });
  };
  /** Sure not to give in. */
  const STUBBORN = { control: 100, volatility: 100, morale: -100 } as const;

  it("a team that insists fines him its first weeks, more each time, none with a second doctor behind him", () => {
    let people = inRift(4, { ...STUBBORN, out: 9 });
    people = { ...people, playerMemory: { ...people.playerMemory!, personality: { ...memoryOf(people), rehab: { ...memoryOf(people).rehab, "m-003": plan({ backed: true }) } } } };
    let fines = 0;
    for (let k = 1; k <= REHAB.press.weeks + 2; k++) {
      const r = step(people, weekEnd(5 + k))!;
      expect(of(r.events, "PLAYER_STANCE_ENDED")).toEqual([]);
      if (k <= REHAB.press.weeks) fines += rehabFine(SEASON, k);
      expect(memoryOf(r.people).rehab!["m-000"]).toMatchObject({ weeks: k, fines });
      expect(memoryOf(r.people).rehab!["m-003"]!.fines).toBeUndefined();
      people = r.people;
    }
    // The end event says what he paid.
    const traded = { ...people, players: people.players.map((p) => (["m-000", "m-003"].includes(String(p.bio.id)) ? { ...p, teamId: TB.id } : p)) };
    expect(of(step(traded, MID_WEEK)!.events, "PLAYER_STANCE_ENDED").map((e) => e.payload)).toEqual([
      { player: playerId("m-000"), team: TA.id, stance: "OWN_REHAB", how: "TRADED", fines },
      { player: playerId("m-003"), team: TA.id, stance: "OWN_REHAB", how: "TRADED" },
    ]);
  });

  it("he may give in while it presses him: back on the doctors' plan, his mood down, the rift forgotten; after its weeks neither moves", () => {
    const calm = { control: 0, volatility: 0, morale: 0 } as const;
    const r = step(inRift(40, { ...calm, out: 9 }), weekEnd(6))!;
    const ended = of(r.events, "PLAYER_STANCE_ENDED");
    expect(ended.length).toBeGreaterThan(15);
    expect(ended.every((e) => e.payload.how === "GAVE_IN" && e.payload.fines === rehabFine(SEASON, 1))).toBe(true);
    const gone = new Set(who(ended));
    const memory = memoryOf(r.people);
    for (const p of r.people.players) {
      const id = String(p.bio.id);
      expect(memory.rehab?.[id] === undefined, id).toBe(gone.has(id));
      expect(memory.rifts?.[id] === undefined, id).toBe(gone.has(id));
      expect(p.condition.morale).toBe(gone.has(id) ? -REHAB.mood.gaveIn : 0);
    }
    expect(who(of(r.events, "MORALE_CHANGED"))).toEqual([...gone].sort());
    const late = step(inRift(40, { ...calm, out: 9 }, { weeks: REHAB.press.weeks }), weekEnd(9))!;
    expect(of(late.events, "PLAYER_STANCE_ENDED")).toEqual([]);
    // An agreed or a shared plan is never pressed.
    for (const r2 of [{ answer: "AGREE_PLAN" as const }, { plan: "SHARED" as const }]) {
      const s = step(inRift(40, { ...calm, out: 9 }, r2), weekEnd(6))!;
      expect(s.events).toEqual([]);
      expect(Object.values(memoryOf(s.people).rehab!).every((x) => x.fines === undefined)).toBe(true);
    }
  });

  it("a rift goes public with his volatility, and surely once the doctors' date has passed without him; an agreed plan never does", () => {
    const publicIn = (volatility: number, r: Partial<RehabMemory> = {}) => {
      const s = step(inRift(200, { control: 100, morale: -100, volatility, out: 9 }, { weeks: REHAB.press.weeks, ...r }), weekEnd(9))!;
      const said = of(s.events, "PLAYER_STANCE_TAKEN");
      for (const e of said) {
        expect(e.payload).toMatchObject({ stance: "OWN_REHAB", cause: "facilities", public: true });
        expect(memoryOf(s.people).rehab![String(e.payload.player)]!.public).toBe(true);
        expect(memoryOf(s.people).rifts![String(e.payload.player)]!.public).toBe(true);
      }
      return said.length / 200;
    };
    expect(publicIn(95)).toBeGreaterThan(publicIn(10) + 0.1);
    expect(publicIn(10, { late: true })).toBe(1);
    expect(publicIn(95, { late: true, public: true })).toBe(0); // told once
    expect(publicIn(95, { late: true, answer: "AGREE_PLAN" })).toBe(0);
  });

  it("a week from the doctors' date, his plan's weeks past it go on his injury, once: shared the fewest, a rift the most", () => {
    const later = (r: Partial<RehabMemory>) => {
      const people = inRift(120, { ...STUBBORN, out: 1, since: weekEnd(1) }, { since: weekEnd(1), weeks: 4, ...r });
      const s = step(people, weekEnd(6))!;
      const weeks = s.people.players.map((p) => p.condition.injury!.weeksRemaining - 1);
      expect(Object.values(memoryOf(s.people).rehab!).every((x) => x.late === true)).toBe(true);
      // The next week's end draws nothing more.
      const again = step(s.people, weekEnd(7))!;
      expect(again.people.players.map((p) => p.condition.injury!.weeksRemaining - 1)).toEqual(weeks);
      return weeks;
    };
    const shared = later({ plan: "SHARED" }), agreed = later({ answer: "AGREE_PLAN" }), rift = later({ answer: "INSIST" });
    const spread = (xs: number[]) => [Math.min(...xs), Math.max(...xs)];
    expect(spread(shared)).toEqual([...REHAB.later.shared]);
    expect(spread(agreed)).toEqual([...REHAB.later.agreed]);
    expect(spread(rift)).toEqual([...REHAB.later.rift]);
    expect(mean(shared)).toBeLessThan(mean(agreed));
    expect(mean(agreed)).toBeLessThan(mean(rift));
    // With more than a week to go, nothing is drawn yet; his band stays what it was.
    const early = step(inRift(20, { ...STUBBORN, out: 2 }), weekEnd(6))!;
    expect(early.people.players.every((p) => p.condition.injury!.weeksRemaining === 2)).toBe(true);
    expect(Object.values(memoryOf(early.people).rehab!).every((x) => x.late === undefined)).toBe(true);
  });

  it("with the week's healing, brings him back exactly those weeks after the doctors' date", () => {
    const weeks = 5;
    let people = hurtToday(squad(crowd(30, { ...ALONE, control: 100, volatility: 100, out: weeks })))!.people;
    const back = new Map<string, number>();
    const plans = structuredClone(memoryOf(people).rehab!);
    const gaveIn = new Set<string>();
    for (let week = 6; week <= 18; week++) {
      const healed = healWeek({ at: weekEnd(week), players: people.players, history: {} });
      people = { ...people, players: healed.players };
      for (const p of people.players) if (p.condition.injury === undefined && !back.has(String(p.bio.id))) back.set(String(p.bio.id), week);
      const r = step(people, weekEnd(week));
      for (const e of of(r?.events ?? [], "PLAYER_STANCE_ENDED")) {
        const id = String(e.payload.player);
        if (e.payload.how === "GAVE_IN") gaveIn.add(id);
        else expect({ id, how: e.payload.how, week }).toEqual({ id, how: "BACK", week: back.get(id) });
      }
      people = r?.people ?? people;
    }
    // Out for five weeks from week 5's end, the doctors' plan has him healed at week 10's end.
    for (const [id, r] of Object.entries(plans)) {
      const [from, to] = gaveIn.has(id) ? [0, 0] : REHAB.later[r.plan === "SHARED" ? "shared" : r.answer === "INSIST" ? "rift" : "agreed"];
      expect(back.get(id)!, id).toBeGreaterThanOrEqual(5 + weeks + from);
      expect(back.get(id)!, id).toBeLessThanOrEqual(5 + weeks + to);
    }
    expect(memoryOf(people).rehab).toBeUndefined();
  });
});

// ─── 4. A plan ends ───────────────────────────────────────────────────────────────────────────────

describe("a plan ends (§6)", () => {
  const four = [{ id: "well" }, { id: "dealt", out: 5, team: TB }, { id: "cut", out: 5 }, { id: "kept", out: 5 }, { id: "again", out: 6, since: weekEnd(6) }];
  const live = (r: Partial<RehabMemory>) => {
    const people = squad(four, { rehab: Object.fromEntries([...four.map((m) => m.id), "gone"].map((id) => [id, plan(r)])), rifts: { gone: { team: A, season: SEASON } } });
    return { ...people, players: people.players.map((p) => (String(p.bio.id) === "cut" ? (({ teamId: _t, ...rest }) => rest)(p) : p)) as PlayerState[] };
  };
  it("the day he is over that injury, or has left his team: traded, released or retired", () => {
    const r = step(live({}), MID_WEEK)!;
    expect(of(r.events, "PLAYER_STANCE_ENDED").map((e) => [String(e.payload.player), e.payload.how])).toEqual([
      ["again", "BACK"], ["cut", "RELEASED"], ["dealt", "TRADED"], ["gone", "RETIRED"], ["well", "BACK"],
    ]);
    expect(Object.keys(memoryOf(r.people).rehab!)).toEqual(["kept"]);
    expect(memoryOf(r.people).rifts).toBeUndefined(); // a retired man's rift goes with him
  });

  it("a shared plan ends without a word", () => {
    const r = step(live({ plan: "SHARED" }), MID_WEEK)!;
    expect(r.events).toEqual([]);
    expect(Object.keys(memoryOf(r.people).rehab!)).toEqual(["kept"]);
  });

  it("does nothing on a quiet day, and marks the walk's memory on its first", () => {
    const people = squad([{ id: "kept", out: 5 }], { rehab: { kept: plan() } });
    expect(step(people, MID_WEEK)).toBeUndefined();
    const fresh = squad([{ id: "x" }], {});
    const { rehabPlans: _r, ...unmarked } = memoryOf(fresh);
    const first = step({ ...fresh, playerMemory: { ...fresh.playerMemory!, personality: unmarked } }, MID_WEEK)!;
    expect(first.events).toEqual([]);
    expect(memoryOf(first.people)).toEqual({ ...unmarked, rehabPlans: true });
    // Before the weekly step has started the memory there is nothing to read.
    expect(step({ ...fresh, playerMemory: emptyMemory() }, MID_WEEK)).toBeUndefined();
  });

  it("draws by the season seed, each man on his own fork: the same seed gives the same plans", () => {
    const men = crowd(30, ALONE);
    const run = (list: Man[], seed: string) => hurtToday(squad(list), HURT_DAY, { seed })!;
    expect(JSON.stringify(run(men, "one").events)).toBe(JSON.stringify(run(men, "one").events));
    expect(JSON.stringify(run(men, "one").events)).not.toBe(JSON.stringify(run(men, "two").events));
    const fewer = new Set(men.slice(0, 10).map((m) => m.id));
    const mine = (r: ReturnType<typeof run>) => r.events.filter((e) => fewer.has(String((e.payload as { player: unknown }).player)));
    expect(JSON.stringify(mine(run(men, "one")))).toBe(JSON.stringify(run(men.slice(0, 10), "one").events));
  });
});

// ─── 5. The weekly mood step reads it ─────────────────────────────────────────────────────────────

describe("the weekly mood step (ADR-102 §5, §6)", () => {
  const week = personalitySteps()[0]!;
  const read = (r: Partial<RehabMemory> | undefined, m: Partial<Man> = {}) => {
    const people = squad([{ id: "hurt", control: 80, out: 5, ...m }, { id: "other" }], r === undefined ? {} : { rehab: { hurt: plan(r) } }, { chart: ["other"] });
    return week.run(people, ctxAt(weekEnd(6)))!;
  };
  const moodAfter = (r: Partial<RehabMemory> | undefined) => get(read(r).people, "hurt").condition.morale;

  it("a long injury's sour note stops under a plan he trusts, and grows in a rift", () => {
    const calm = moodAfter({ plan: "SHARED" }); // the week's other needs alone
    const sour = WEEKLY_MOOD.rate * (WEEKLY_MOOD.volatilityBase + 0.5) * injurySour(80);
    expect(sour).toBeLessThan(-3);
    expect(moodAfter(undefined)).toBeCloseTo(calm + sour, 2); // the doctors' plan
    expect(moodAfter({ answer: "AGREE_PLAN" })).toBe(calm);
    expect(moodAfter({ answer: "INSIST" })).toBeCloseTo(calm + REHAB.sour * sour, 2);
    // A plan with a team he has left says nothing.
    expect(moodAfter({ answer: "INSIST", team: B })).toBe(moodAfter(undefined));
  });

  it("a leader's rift reaches the room: his voice is a starter's still, and not cut for being away", () => {
    const leader = { leadership: 95, morale: -90 } as const;
    const room = (r: Partial<RehabMemory> | undefined) => of(read(r, leader).events, "LOCKER_ROOM_READ")[0]!.payload.room;
    expect(room({ answer: "INSIST", starter: true })).toBeLessThan(room({ answer: "INSIST" }));
    expect(room({ answer: "INSIST" })).toBeLessThan(room(undefined));
  });
});

// ─── 6. What a rift leaves ────────────────────────────────────────────────────────────────────────

describe("what a rift leaves (§6)", () => {
  const rate = (p: PlayerState) => p.attributes.values["speed"]!;
  const people = (o: Squad = {}) => squad([{ id: "at-odds" }, { id: "fine" }], { rifts: { "at-odds": { team: A, season: SEASON } } }, o);
  const reads = (o: Squad, day: CalendarStamp) => {
    const league = people(o);
    const view = aheadView(rate, aheadOptionsOf({}));
    view.setToday({ at: day, people: league, rules: RULES });
    return { own: view.rate(TA.id, get(league, "at-odds")), other: view.rate(TB.id, get(league, "at-odds")), teammate: view.rate(TA.id, get(league, "fine")) };
  };

  it("his team reads him lower this season and the next: a rift's weeks fewer of his points over the replacement grade", () => {
    const share = REHAB.read.weeks / RULES.weeksPerSeason;
    for (const day of [weekEnd(12), at("OFF_RESET_FA", 1, 2), at("REGULAR_SEASON", 9, 1, SEASON + 1)]) {
      const r = reads({}, day);
      expect(r.own).toBeCloseTo(60 - share * (60 - REPLACEMENT_GRADE), 10);
      expect(r.other).toBe(60);
      expect(r.teammate).toBe(60);
    }
    expect(reads({}, at("OFF_EVAL", 1, 1, SEASON + 1)).own).toBe(60); // two seasons on, forgotten
    const memory = memoryOf(people());
    expect(holdsRift(memory, "at-odds", A, SEASON)).toBe(true);
    expect(holdsRift(memory, "at-odds", A, SEASON + REHAB.read.seasons)).toBe(true);
    expect(holdsRift(memory, "at-odds", A, SEASON + REHAB.read.seasons + 1)).toBe(false);
    expect(holdsRift(memory, "at-odds", B, SEASON)).toBe(false);
    expect(holdsRift(memory, "fine", A, SEASON)).toBe(false);
  });

  it("more with a GM who will not have men who trust their own doctors, less with one who does not mind", () => {
    const strict = reads({ doctors: 0 }, weekEnd(12)).own, easy = reads({ doctors: 100 }, weekEnd(12)).own, middle = reads({ doctors: 50 }, weekEnd(12)).own;
    expect(strict).toBeLessThan(middle);
    expect(easy).toBeGreaterThan(middle);
    expect(easy).toBeLessThan(60);
    expect(middle).toBe(reads({}, weekEnd(12)).own); // none held yet: the middle
    expect(riftShare(undefined, RULES.weeksPerSeason)).toBeCloseTo(REHAB.read.weeks / RULES.weeksPerSeason, 10);
    expect(riftShare(undefined, 1)).toBe(1);
  });

  it("the GMs hold their tolerances from the day a rift begins", () => {
    const gm = (p: LeaguePeople) => p.staff!.find((s) => s.role === "GM")!.attributes[TOLERANCE_KEYS.doctors];
    const r = hurtToday(squad(crowd(20, ALONE)))!;
    expect(Object.keys(memoryOf(r.people).rifts!).length).toBeGreaterThan(0);
    expect(gm(r.people)).toBeGreaterThanOrEqual(0);
    const quiet = hurtToday(squad(crowd(20, { control: 0, facilities: 0, morale: 100, out: 6 })))!;
    expect(memoryOf(quiet.people).rifts).toBeUndefined();
    expect(gm(quiet.people)).toBeUndefined();
  });

  it("is forgotten once no team reads it", () => {
    const old = squad([{ id: "x", out: 5 }], { rifts: { x: { team: A, season: SEASON - 2 } }, rehab: { x: plan({ plan: "SHARED" }) } });
    expect(memoryOf(step(old, weekEnd(6))!.people).rifts).toBeUndefined();
  });
});

// ─── 7. Beside the other steps ────────────────────────────────────────────────────────────────────

describe("beside the other steps", () => {
  it("a man rehabbing his own way does not ask for a trade too (one stance at a time, §3); one sharing the plan may", () => {
    const asks = (r: Partial<RehabMemory> | undefined) => {
      const people = squad([{ id: "x", morale: -90, volatility: 90, out: 5 }], {
        tradeRequests: true, grudges: { x: { team: A, by: { coachingStyle: 40 }, low: TRADE_REQUEST.weeks } }, ...(r ? { rehab: { x: plan(r) } } : {}),
      });
      return of(requestStep().run(people, ctxAt(weekEnd(6)))?.events ?? [], "PLAYER_STANCE_TAKEN").length;
    };
    expect(asks(undefined)).toBe(1);
    expect(asks({ plan: "SHARED" })).toBe(1);
    expect(asks({ answer: "AGREE_PLAN" })).toBe(0);
    expect(asks({ answer: "INSIST" })).toBe(0);
    expect(asks({ answer: "INSIST", team: B })).toBe(1); // a plan with a team he has left
  });

  it("the fans' and media's watch list hears a rift gone public", () => {
    const people = squad([{ id: "loud" }, { id: "hushed" }]);
    const said = (p: string, isPublic: boolean): FranchiseEvent =>
      ({ type: "PLAYER_STANCE_TAKEN", payload: { player: playerId(p), team: TA.id, stance: "OWN_REHAB", cause: "facilities", public: isPublic } });
    const r = moodSteps()[0]!.run(people, ctxAt(MID_WEEK, { earlier: [said("loud", true), said("hushed", false)] }))!;
    expect(Object.keys(r.people.playerMemory!.mood!.watch)).toEqual(["loud"]);
    const mood = r.people.teams.find((t) => t.id === TA.id)!.mood!;
    expect(mood.filter((x) => x.subject.kind === "PLAYER").flatMap((x) => x.causes)).toEqual(["REHAB_RIFT", "REHAB_RIFT"]);
  });

  it("runs last of the personality's steps, only when asked", () => {
    const ids = (c: Parameters<typeof personalitySteps>[0]) => personalitySteps(c).map((s) => s.id);
    expect(ids({ rehab: true })).toEqual(["personality:week", "personality:rehab"]);
    expect(ids({ rehab: true, requests: true, holdouts: true }).at(-1)).toBe("personality:rehab");
    expect(ids({ rehab: false })).toEqual(ids({}));
    expect(rehabOf(undefined, "x", A)).toBeUndefined();
    expect(rehabOf({ ...emptyPersonalityMemory(), rehab: { x: plan() } }, "x", undefined)).toBeUndefined();
  });
});

// ─── 8. In the season's walk ──────────────────────────────────────────────────────────────────────

describe("in the season's walk", () => {
  // The players' test league, where every third man of a team trusts only his own people and is unhappy.
  function walkPeople(): LeaguePeople {
    const start = startingPeople();
    const players = start.players.map((p, i) => (i % 3 !== 0 ? p : {
      ...p, attributes: { ...p.attributes, values: { ...p.attributes.values, bodyControl: 100 } }, condition: { ...p.condition, morale: -80 },
      personality: { ...p.personality, needs: { facilities: 2 } },
    }));
    return { ...start, players };
  }
  const walk = { league, season: WALK_SEASON, seed: league.seed, resolve, players: { development: true, injuries: true } };
  const STOP: CalendarStamp = { season: WALK_SEASON, phase: "REGULAR_SEASON", week: 14, day: 7 };
  const MID: CalendarStamp = { season: WALK_SEASON, phase: "REGULAR_SEASON", week: 6, day: 3 };
  const on = runSeason({ ...walk, personality: { rehab: true }, people: walkPeople(), stopAfter: STOP });
  const off = runSeason({ ...walk, personality: {}, people: walkPeople(), stopAfter: STOP });
  type Said = FranchiseEventEnvelope & { event: Taken | Answered | Ended };
  const rehab = (r: typeof on) => r.events.filter((e) => ["PLAYER_STANCE_TAKEN", "STANCE_ANSWERED", "PLAYER_STANCE_ENDED"].includes(e.event.type)) as Said[];
  const same = (a: CalendarStamp, b: CalendarStamp) => compareStamps(a, b) === 0;

  it("takes a plan only the day a man is hurt four weeks or more, answers it the same day by his head coach, and ends it at most once", () => {
    const said = rehab(on);
    const taken = said.filter((e): e is Said & { event: Taken } => e.event.type === "PLAYER_STANCE_TAKEN" && !e.event.payload.public);
    expect(taken.length).toBeGreaterThan(20);
    const injuries = on.events.filter((e) => e.event.type === "INJURY_OCCURRED") as (FranchiseEventEnvelope & { event: Extract<FranchiseEvent, { type: "INJURY_OCCURRED" }> })[];
    const live = new Set<string>();
    for (const e of said) {
      const id = String(e.event.payload.player);
      expect(e.event.payload.stance).toBe("OWN_REHAB");
      if (e.event.type === "PLAYER_STANCE_TAKEN" && !e.event.payload.public) {
        expect(live.has(id), id).toBe(false);
        live.add(id);
        const injury = injuries.find((x) => String(x.event.payload.player) === id && same(x.at, e.at))!;
        expect(injury.event.payload.weeks).toBeGreaterThanOrEqual(REHAB.weeks);
        const answers = said.filter((x) => x.event.type === "STANCE_ANSWERED" && String(x.event.payload.player) === id && same(x.at, e.at));
        expect(answers.map((x) => x.event.payload)).toMatchObject([{ authority: "COACH", decidedBy: "NPC" }]);
      } else {
        expect(live.has(id), id).toBe(true);
        if (e.event.type === "PLAYER_STANCE_ENDED") live.delete(id);
      }
    }
    const plans = Object.entries(on.people!.playerMemory!.personality!.rehab ?? {});
    expect(plans.filter(([, r]) => r.plan === "OWN").map(([id]) => id).sort()).toEqual([...live].sort());
    expect(plans.some(([, r]) => r.plan === "SHARED")).toBe(true);
  });

  it("brings nobody back before his team's date, and a man in a rift at least a week after it", () => {
    const answers = new Map(rehab(on).filter((e) => e.event.type === "STANCE_ANSWERED").map((e) => [String(e.event.payload.player), e as Said & { event: Answered }]));
    const weeksOut = (id: string, from: CalendarStamp) => {
      const injury = on.events.find((x) => x.event.type === "INJURY_OCCURRED" && String(x.event.payload.player) === id && same(x.at, from))!;
      return (injury.event.payload as { weeks: number }).weeks;
    };
    let rifts = 0;
    for (const e of rehab(on)) {
      if (e.event.type !== "PLAYER_STANCE_ENDED" || e.event.payload.how !== "BACK") continue;
      const id = String(e.event.payload.player);
      const answer = answers.get(id)!;
      const later = weekNumber(e.at, RULES) - weekNumber(answer.at, RULES) - weeksOut(id, answer.at);
      const rift = answer.event.payload.answer === "INSIST";
      if (rift) rifts++;
      const [from, to] = REHAB.later[rift ? "rift" : "agreed"];
      expect(later, id).toBeGreaterThanOrEqual(from);
      expect(later, id).toBeLessThanOrEqual(to);
    }
    expect(rifts).toBeGreaterThan(0);
  });

  it("stopped mid-season and carried on through a save gives the straight walk", () => {
    const first = runSeason({ ...walk, personality: { rehab: true }, people: walkPeople(), stopAfter: MID });
    const p = first.people!;
    expect(Object.keys(p.playerMemory!.personality!.rehab ?? {}).length).toBeGreaterThan(0);
    const save = makeSave({
      league: { ...league, teams: p.teams }, calendar: first.calendar, season: first.state, createdBy: "test", players: p.players,
      development: {
        events: first.stepEvents!.filter((e) => e.step.startsWith(PLAYER_STEP_PREFIX) || e.step.startsWith(PERSONALITY_STEP_PREFIX)).map((e) => e.envelope),
        depthMemory: p.playerMemory!,
      },
    });
    const loaded = readSave(JSON.stringify(save, (_k, v: unknown) => (v instanceof Set ? [...v] : v)));
    expect(loaded.development!.people.playerMemory!.personality).toEqual(p.playerMemory!.personality);
    expect(loaded.development!.people.playerMemory!.personality!.rehabPlans).toBe(true);
    const second = runSeason({
      ...walk, personality: { rehab: true }, people: { ...p, ...loaded.development!.people, freeAgents: p.freeAgents, staff: p.staff! },
      resumeFrom: loaded.save.world.season!, stepsDoneThrough: loaded.save.calendar, resumeEvents: loaded.development!.events, stopAfter: STOP,
    });
    const said = (r: typeof on) => rehab(r).map((e) => ({ at: e.at, event: e.event }));
    expect(JSON.stringify(said(second))).toBe(JSON.stringify(said(on)));
    expect(second.people!.playerMemory!.personality).toEqual(on.people!.playerMemory!.personality);
    expect(JSON.stringify(second.people!.players)).toBe(JSON.stringify(on.people!.players));
  });

  it("switched off, is today's walk, event for event, whether left out or set to false", () => {
    const no = runSeason({ ...walk, personality: { rehab: false }, people: walkPeople(), stopAfter: STOP });
    expect(JSON.stringify(no.events)).toBe(JSON.stringify(off.events));
    expect(JSON.stringify(no.people)).toBe(JSON.stringify(off.people));
    expect(rehab(off)).toEqual([]);
    expect(off.people!.playerMemory!.personality!.rehabPlans).toBeUndefined();
  });

  it("needs the players' injuries", () => {
    expect(() => runSeason({ ...walk, players: { development: true }, personality: { rehab: true }, people: walkPeople(), stopAfter: MID })).toThrow(/injuries/);
  });
});
