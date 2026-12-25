/**
 * ADR-105 §9 (build step 1): moods keep moving out of the season, with `personality: { offseason: true }`:
 *  1. last season's winning score, its damper and the room's last reading fade through the spring, to
 *     nothing by the draft's last week;
 *  2. in the season's walk: every team read each week out of the season too, by the needs that have facts
 *     then (no playing time or spite with no games, last season's winning gone by the rookies' weeks), the
 *     room read only when the team is together (camp, the preseason), the units' acceptance moved only in
 *     the season, nothing but mood and the room changed, and the memory saying it ran;
 *  3. out of the season, a successor drafted high or a big signing at his position sours the men there (in
 *     the season the signing is left to his snaps and the depth chart);
 *  4. stopped in the spring and carried on through a save gives the straight walk;
 *  5. off (absent, or false), the walk is today's, event for event.
 */
import { describe, expect, it } from "vitest";
import {
  DEFAULT_LEAGUE_RULES,
  type CalendarPhase, type CalendarStamp, type DepthChartSituation, type FranchiseEvent, type FranchiseEventEnvelope, type PlayerContract,
  type PlayerState,
} from "@ff/contracts";
import {
  OFFSEASON_MOOD, PERSONALITY_STEP_PREFIX, PLAYER_STEP_PREFIX, buildStaff, makeSave, personalitySteps, readSave, runSeason, springFade,
  type LeaguePeople,
} from "../src/index.js";
import { PHASE_WEEKS } from "../src/calendar/clock.js";
import { MORALE_HIT } from "../src/players/depthChart.js";
import { SEASON, league, resolve, startingPeople } from "./playersWorld.js";

const both = { development: true, injuries: true } as const;
const base = { league, season: SEASON, seed: league.seed, resolve, through: "YEAR" as const };
const SITUATIONS = new Set<string>(Object.keys(MORALE_HIT) as DepthChartSituation[]);
const SPRING: readonly CalendarPhase[] = ["OFF_EVAL", "OFF_RESET_FA", "OFF_DRAFT"];
const SUMMER: readonly CalendarPhase[] = ["OFF_ROOKIES_OTAS", "OFF_SUMMER"];
const TOGETHER: readonly CalendarPhase[] = ["TRAINING_CAMP", "PRESEASON"];
const OUT = new Set<CalendarPhase>([...SPRING, ...SUMMER, ...TOGETHER]);

function coached(): LeaguePeople {
  const start = startingPeople();
  const built = buildStaff(league, { firstSeason: SEASON, historySeasons: 2, lineups: true });
  return { ...start, staff: built.world.staff, coaching: { world: built.world } };
}
// The coaches change after the playoffs (loyalty and coaching style move out of the season); the presidents
// stay off by name, as in step 3's own tests, since they read the room in their firings.
const world = { ...base, players: both, coaching: { president: false }, meeting: {} };
const off = runSeason({ ...world, personality: {}, people: coached() });
const on = runSeason({ ...world, personality: { offseason: true }, people: coached() });

type Room = Extract<FranchiseEvent, { type: "LOCKER_ROOM_READ" }>;
type Morale = Extract<FranchiseEvent, { type: "MORALE_CHANGED" }>;
type Envelope<E> = FranchiseEventEnvelope & { event: E };
const rooms = (events: readonly FranchiseEventEnvelope[]) => events.filter((e) => e.event.type === "LOCKER_ROOM_READ") as Envelope<Room>[];
/** The step's own mood reports (the depth chart's carry its situations as reasons). */
const weekly = (events: readonly FranchiseEventEnvelope[]) =>
  events.filter((e) => e.event.type === "MORALE_CHANGED" && !SITUATIONS.has(e.event.payload.reason)) as Envelope<Morale>[];
const isMood = (e: FranchiseEvent) => e.type === "LOCKER_ROOM_READ" || (e.type === "MORALE_CHANGED" && !SITUATIONS.has(e.payload.reason));

describe("last season fades through the spring (§9)", () => {
  it("reads all of it in the season, a share less each week from the offseason's first, and none from the rookies' weeks on", () => {
    const rules = DEFAULT_LEAGUE_RULES;
    const spring = SPRING.reduce((s, ph) => s + PHASE_WEEKS[ph as keyof typeof PHASE_WEEKS], 0);
    expect(OFFSEASON_MOOD.fadePhases).toEqual(SPRING);
    expect(springFade({ phase: "REGULAR_SEASON", week: 9 }, rules)).toBe(1);
    expect(springFade({ phase: "PLAYOFFS", week: 3 }, rules)).toBe(1);
    expect(springFade({ phase: "OFF_EVAL", week: 1 }, rules)).toBeCloseTo(1 - 1 / spring, 10);
    expect(springFade({ phase: "OFF_RESET_FA", week: 1 }, rules)).toBeCloseTo(1 - (PHASE_WEEKS.OFF_EVAL + 1) / spring, 10);
    expect(springFade({ phase: "OFF_DRAFT", week: PHASE_WEEKS.OFF_DRAFT }, rules)).toBe(0);
    for (const phase of [...SUMMER, ...TOGETHER]) expect(springFade({ phase, week: 1 }, rules), phase).toBe(0);
    // Each week reads less than the one before.
    let before = 1;
    for (const phase of SPRING) {
      for (let week = 1; week <= PHASE_WEEKS[phase as keyof typeof PHASE_WEEKS]; week++) {
        const now = springFade({ phase, week }, rules);
        expect(now, `${phase} ${week}`).toBeLessThan(before);
        before = now;
      }
    }
  });
});

describe("mood out of the season in the season's walk (§9)", () => {
  it("moves every team's men each week out of the season too, by the needs with facts then", () => {
    const outside = weekly(on.events).filter((e) => OUT.has(e.at.phase));
    expect(outside.length).toBeGreaterThan(300);
    expect(weekly(off.events).filter((e) => OUT.has(e.at.phase))).toEqual([]);
    for (const phase of [...SPRING, ...SUMMER]) expect(outside.some((e) => e.at.phase === phase), phase).toBe(true);
    const reasons = (phases: readonly CalendarPhase[]) => new Set(outside.filter((e) => phases.includes(e.at.phase)).map((e) => e.event.payload.reason));
    // No games: no playing time and no spite.
    for (const r of ["playingTime", "spite"]) expect(reasons([...OUT]).has(r), r).toBe(false);
    // Last season's winning is read through the spring and gone by the rookies' weeks; camp has no results yet.
    expect(reasons(SPRING).has("winning")).toBe(true);
    expect(reasons([...SUMMER, ...TOGETHER]).has("winning")).toBe(false);
    // The room's last reading fades with it, and is read again only once the team is together.
    expect(reasons(SUMMER).has("lockerRoom")).toBe(false);
  });

  it("reads the room only when the team is together: one a team a week at camp and in the preseason, none in the spring and summer", () => {
    const at = (events: readonly FranchiseEventEnvelope[], phase: CalendarPhase) => rooms(events).filter((e) => e.at.phase === phase);
    const teams = league.teams.length;
    expect(at(on.events, "TRAINING_CAMP")).toHaveLength(PHASE_WEEKS.TRAINING_CAMP * teams);
    expect(at(on.events, "PRESEASON")).toHaveLength(PHASE_WEEKS.PRESEASON * teams);
    for (const phase of [...SPRING, ...SUMMER]) expect(at(on.events, phase), phase).toEqual([]);
    // In the season and the playoffs as before; off, none out of the season, as today.
    for (const phase of ["REGULAR_SEASON", "PLAYOFFS"] as const) expect(at(on.events, phase), phase).toHaveLength(at(off.events, phase).length);
    for (const phase of TOGETHER) expect(at(off.events, phase), phase).toEqual([]);
  });

  it("moves the units' acceptance of their coaches only in the season: the year ends where the walk without it left them", () => {
    const acceptance = (run: typeof on) => run.people!.playerMemory!.personality!.acceptance;
    expect(Object.keys(acceptance(on)).length).toBe(league.teams.length);
    expect(acceptance(on)).toEqual(acceptance(off));
  });

  it("changes nothing but mood and the room: the rest of the year is the walk without it, event for event", () => {
    const rest = (run: typeof on) => JSON.stringify(run.events.filter((e) => !isMood(e.event)).map((e) => e.event));
    expect(rest(on)).toBe(rest(off));
    const noMood = (people: LeaguePeople) => people.players.map((p) => ({ ...p, condition: { ...p.condition, morale: 0 } }));
    expect(JSON.stringify(noMood(on.people!))).toBe(JSON.stringify(noMood(off.people!)));
    expect(JSON.stringify(on.people!.teams)).toBe(JSON.stringify(off.people!.teams));
    expect(JSON.stringify(on.people!.staff)).toBe(JSON.stringify(off.people!.staff));
    // The moods themselves differ: they kept moving.
    expect(JSON.stringify(on.people!.players.map((p) => p.condition.morale))).not.toBe(JSON.stringify(off.people!.players.map((p) => p.condition.morale)));
  });

  it("says in its memory that it ran, and off says nothing", () => {
    expect(on.people!.playerMemory!.personality!.offseason).toBe(true);
    expect("offseason" in off.people!.playerMemory!.personality!).toBe(false);
  });
});

describe("a successor or a big signing at his position (§9)", () => {
  // The walk stopped in the summer with the switch on, then one week's reading by hand.
  const summer = runSeason({ ...world, personality: { offseason: true }, people: coached(), stopAfter: { season: SEASON, phase: "OFF_SUMMER", week: 1, day: 7 } });
  const people = summer.people!;
  /** The league year the summer belongs to: its draft's class, and the deals signed since the spring. */
  const year = SEASON + 1;
  const team = people.teams[0]!;
  const [a, b, c] = (team.depthChart["WR"] ?? []).slice(0, 3).map(String);
  if (a === undefined || b === undefined || c === undefined) throw new Error("the team needs three receivers on its depth chart");
  const read = (ps: LeaguePeople, day: CalendarStamp, offseason = true) => {
    const r = personalitySteps({ offseason })[0]!.run(ps, { day, season: day.season, seed: league.seed, rules: DEFAULT_LEAGUE_RULES, state: summer.state, games: [] });
    if (r === undefined) throw new Error(`no reading on ${JSON.stringify(day)}`);
    return new Map(r.people.players.map((p) => [String(p.bio.id), p.condition.morale]));
  };
  const summerDay: CalendarStamp = { season: SEASON, phase: "OFF_SUMMER", week: 2, day: 7 };
  const withPlayer = (id: string, f: (p: PlayerState) => PlayerState) => people.players.map((p) => (String(p.bio.id) === id ? f(p) : p));

  it("sours the men at his position when his team drafted his successor high, and not the pick himself", () => {
    const drafted = (draftYear: number) => withPlayer(c, (p) => ({ ...p, bio: { ...p.bio, draft: { year: draftYear, round: 1, pick: 10 } } }));
    const successor = read({ ...people, players: drafted(year) }, summerDay);
    const veteran = read({ ...people, players: drafted(year - 3) }, summerDay);
    expect(successor.get(a)!).toBeLessThan(veteran.get(a)!);
    expect(successor.get(b)!).toBeLessThan(veteran.get(b)!);
    expect(successor.get(c)).toBe(veteran.get(c));
  });

  it("sours them for a teammate in his first league year here paid among his position's best, out of the season only", () => {
    const pay = new Map([[a, 4_000_000], [b, 2_000_000], [c, 20_000_000]]);
    const deal = (id: string, signed: number): PlayerContract => ({
      player: people.players.find((p) => String(p.bio.id) === id)!.bio.id, team: team.id,
      signedAt: { season: signed, phase: "OFF_RESET_FA", week: 1, day: 1 },
      years: [year, year + 1].map((season) => ({
        season, baseSalary: pay.get(id)!, signingBonusProration: 0, guarantees: { fullyGuaranteed: false }, capHit: pay.get(id)!,
      })),
    });
    // The same deals, pay and places; only when the best paid man signed differs.
    const signed = (cSigned: number): LeaguePeople => ({ ...people, contracts: [deal(a, SEASON - 3), deal(b, SEASON - 3), deal(c, cSigned)] });
    const newcomer = read(signed(SEASON), summerDay);
    const settled = read(signed(SEASON - 2), summerDay);
    expect(newcomer.get(a)!).toBeLessThan(settled.get(a)!);
    expect(newcomer.get(b)!).toBeLessThan(settled.get(b)!);
    // In the season of his first league year his snaps and the depth chart carry it: the reading is the same with the switch off.
    const inSeason: CalendarStamp = { season: year, phase: "REGULAR_SEASON", week: 5, day: 7 };
    expect(read(signed(SEASON), inSeason, true).get(a)).toBe(read(signed(SEASON), inSeason, false).get(a));
    // A signing paid below the line is no competition.
    pay.set(c, 1_000_000);
    expect(read(signed(SEASON), summerDay).get(a)).toBe(read(signed(SEASON - 2), summerDay).get(a));
  });
});

describe("stopped in the spring and carried on through a save", () => {
  it("gives the straight walk's moods and rooms, and the save says moods move out of the season", () => {
    // Players and personality only, as step 3's own save check: the coaches stay seated as they start.
    const plain = { ...base, players: both, personality: { offseason: true } };
    const whole = runSeason({ ...plain, people: startingPeople() });
    const first = runSeason({ ...plain, people: startingPeople(), stopAfter: { season: SEASON, phase: "OFF_DRAFT", week: 2, day: 7 } });
    const p = first.people!;
    const save = makeSave({
      league: { ...league, teams: p.teams }, calendar: first.calendar, season: first.state, createdBy: "test", players: p.players,
      development: {
        events: first.stepEvents!.filter((e) => e.step.startsWith(PLAYER_STEP_PREFIX) || e.step.startsWith(PERSONALITY_STEP_PREFIX)).map((e) => e.envelope),
        depthMemory: p.playerMemory!,
      },
    });
    const loaded = readSave(JSON.stringify(save, (_k, v: unknown) => (v instanceof Set ? [...v] : v)));
    expect(loaded.development!.people.playerMemory!.personality).toEqual(p.playerMemory!.personality);
    expect(loaded.development!.people.playerMemory!.personality!.offseason).toBe(true);
    const second = runSeason({
      ...plain, people: { ...loaded.development!.people, staff: p.staff! },
      resumeFrom: loaded.save.world.season!, stepsDoneThrough: loaded.save.calendar, resumeEvents: loaded.development!.events,
    });
    expect(weekly(whole.events).filter((e) => OUT.has(e.at.phase)).length).toBeGreaterThan(100);
    expect(JSON.stringify(rooms(second.events).map((e) => e.event))).toBe(JSON.stringify(rooms(whole.events).map((e) => e.event)));
    expect(JSON.stringify(weekly(second.events))).toBe(JSON.stringify(weekly(whole.events)));
    expect(JSON.stringify(second.people!.players.map((x) => x.condition.morale))).toBe(JSON.stringify(whole.people!.players.map((x) => x.condition.morale)));
    expect(second.people!.playerMemory!.personality).toEqual(whole.people!.playerMemory!.personality);
  });
});

describe("switched off", () => {
  it("is today's walk, event for event, whether left out or set to false", () => {
    const no = runSeason({ ...world, personality: { offseason: false }, people: coached() });
    expect(JSON.stringify(no.events)).toBe(JSON.stringify(off.events));
    expect(JSON.stringify(no.people)).toBe(JSON.stringify(off.people));
  });
});
