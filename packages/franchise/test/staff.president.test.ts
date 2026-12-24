/**
 * ADR-102 step 5: the president's traits. Each rolls patience, hands-on and players' voice once and keeps
 * them; patience scales his firing chances against what he expected (the totals held), and players'
 * voice weighs the locker room in his own read of the head coach.
 */
import { describe, expect, it } from "vitest";
import type { CalendarStamp, StaffState, WinLossTie } from "@ff/contracts";
import {
  PRESIDENT, PRESIDENT_TRAITS, STAFF_STEP_PREFIX, buildLeague, buildStaff, drawPresidentTraits, holdPresidentTraits,
  holdPresidentTraitsWorld, holdsPresidentTraits, makeGm, patienceScale, patient, roomsOf, runMidseasonWeek, runStaffOffseason,
  runSeason, staffSteps, standInSeason, voiced, type LeaguePeople, type StaffWorld,
} from "../src/index.js";
import { SEASON, league as walkLeague, resolve, startingPeople } from "./playersWorld.js";

const SEED = "staff-president";
const league = buildLeague(SEED);
const built = buildStaff(league, { firstSeason: 2026, historySeasons: 6 });
const presidents = (w: StaffWorld) => w.staff.filter((s) => s.role === "PRESIDENT");

function withGms(world: StaffWorld): StaffWorld {
  const gms = world.teams.map((t) => {
    const gm = makeGm(t, SEED);
    gm.career = [{ ...gm.career[0]!, firstSeason: world.season }];
    return gm;
  });
  return { ...world, teams: world.teams.map((t, i) => ({ ...t, staff: [...t.staff, gms[i]!.id] })), staff: [...world.staff, ...gms] };
}

/** Every president given the same traits (stored, so they are read as they are). */
function setPresidents(world: StaffWorld, traits: Partial<Record<(typeof PRESIDENT_TRAITS)[number], number>>): StaffWorld {
  return { ...world, staff: world.staff.map((s) => (s.role === "PRESIDENT" ? { ...s, attributes: { ...s.attributes, ...traits } } : s)) };
}

describe("the traits (ADR-102 §4.3)", () => {
  it("rolls each president's three on his own fork: the same seed and man give the same traits, inside 1-99", () => {
    const pres = presidents(built.world);
    expect(pres).toHaveLength(built.world.teams.length);
    for (const p of pres) {
      const a = drawPresidentTraits(p, SEED);
      expect(drawPresidentTraits(p, SEED)).toEqual(a);
      for (const k of PRESIDENT_TRAITS) {
        expect(Number.isInteger(a[k])).toBe(true);
        expect(a[k]).toBeGreaterThanOrEqual(PRESIDENT.draw.min);
        expect(a[k]).toBeLessThanOrEqual(PRESIDENT.draw.max);
      }
    }
    // Different men, different traits.
    expect(new Set(pres.map((p) => JSON.stringify(drawPresidentTraits(p, SEED)))).size).toBeGreaterThan(pres.length - 2);
  });

  it("draws around 50 with the chosen spread, and keeps a trait he already holds", () => {
    const fake = (n: number): StaffState => ({ ...presidents(built.world)[0]!, id: `P${n}` as StaffState["id"] });
    const xs = Array.from({ length: 4000 }, (_, i) => drawPresidentTraits(fake(i), SEED).patience);
    const mean = xs.reduce((a, x) => a + x, 0) / xs.length;
    const sd = Math.sqrt(xs.reduce((a, x) => a + (x - mean) ** 2, 0) / xs.length);
    expect(mean).toBeGreaterThan(49);
    expect(mean).toBeLessThan(51);
    expect(sd).toBeGreaterThan(14);
    expect(sd).toBeLessThan(16);
    const held = { ...fake(1), attributes: { ...fake(1).attributes, patience: 12 } };
    expect(drawPresidentTraits(held, SEED).patience).toBe(12);
    expect(drawPresidentTraits(held, SEED).playersVoice).toBe(drawPresidentTraits(fake(1), SEED).playersVoice);
  });

  it("holds them for every president alone, in the people's staff and the coaching world alike, once", () => {
    const people = { teams: built.world.teams, players: [], picks: [], classes: [], freeAgents: [], staff: built.world.staff, coaching: { world: built.world } } as LeaguePeople;
    const held = holdPresidentTraits(people, SEED);
    expect(held).not.toBe(people);
    expect(held.staff).toBe(held.coaching!.world.staff);
    for (const s of held.staff!) {
      if (s.role === "PRESIDENT") {
        expect(holdsPresidentTraits(s)).toBe(true);
        expect(PRESIDENT_TRAITS.map((k) => s.attributes[k])).toEqual(PRESIDENT_TRAITS.map((k) => drawPresidentTraits(s, SEED)[k]));
      } else {
        expect(PRESIDENT_TRAITS.some((k) => s.attributes[k] !== undefined), String(s.id)).toBe(false);
      }
    }
    // Held already: nothing changes, whatever the seed (a walk's later seasons carry other seeds).
    expect(holdPresidentTraits(held, "another-season-seed")).toBe(held);
    expect(holdPresidentTraitsWorld(held.coaching!.world, SEED)).toBe(held.coaching!.world);
  });
});

describe("patience (ADR-102 §8)", () => {
  it("scales a firing chance by 1 at 50, more for an impatient president and less for a patient one", () => {
    const span = PRESIDENT.patience.span;
    expect(patienceScale(50)).toBe(1);
    expect(patienceScale(20)).toBeCloseTo(1 + 0.6 * span, 12);
    expect(patienceScale(80)).toBeCloseTo(1 - 0.6 * span, 12);
    expect(patienceScale(1)).toBeGreaterThan(patienceScale(20));
    expect(patienceScale(99)).toBeGreaterThanOrEqual(PRESIDENT.patience.least);
    const pres = presidents(setPresidents(built.world, { patience: 10 }))[0]!;
    expect(patient(0.9, pres)).toBe(1);
    expect(patient(0.1, pres)).toBeCloseTo(0.1 * patienceScale(10), 12);
  });

  it("averages 1 over the league's presidents as they are drawn, so the totals hold", () => {
    const fake = (n: number): StaffState => ({ ...presidents(built.world)[0]!, id: `Q${n}` as StaffState["id"] });
    const scales = Array.from({ length: 6000 }, (_, i) => patienceScale(drawPresidentTraits(fake(i), SEED).patience));
    expect(scales.reduce((a, x) => a + x, 0) / scales.length).toBeCloseTo(1, 2);
  });

  it("changes nothing at 50 with no room read: the offseason and a midseason week judge exactly as without it", () => {
    const world = withGms(setPresidents(built.world, { patience: 50, handsOn: 50, playersVoice: 50 }));
    const season = standInSeason(league, world, built.standIn, SEED);
    const plain = runStaffOffseason({ world, results: season.summaries, seed: SEED });
    const judged = runStaffOffseason({ world, results: season.summaries, seed: SEED, president: {} });
    expect(judged.events).toEqual(plain.events);
    expect(judged.world).toEqual(plain.world);
    const w2 = plain.world;
    const at = (week: number): CalendarStamp => ({ season: w2.season, phase: "REGULAR_SEASON", week, day: 7 });
    const records = new Map(w2.teams.map((t) => [String(t.id), { wins: 1, losses: 7, ties: 0 }]));
    for (const week of [6, 8, 10]) {
      const a = runMidseasonWeek({ world: w2, season: w2.season, week, weeks: 18, at: at(week), records, seed: SEED });
      const b = runMidseasonWeek({ world: w2, season: w2.season, week, weeks: 18, at: at(week), records, seed: SEED, president: {} });
      expect(b.events).toEqual(a.events);
    }
  });

  it("an impatient league fires more head coaches and GMs than a patient one, in the offseason and in season", () => {
    const count = (patience: number) => {
      let off = 0, mid = 0;
      for (const seed of ["p-1", "p-2", "p-3", "p-4", "p-5", "p-6"]) {
        const world = withGms(setPresidents(built.world, { patience, playersVoice: 50 }));
        const season = standInSeason(league, world, built.standIn, seed);
        const r = runStaffOffseason({ world, results: season.summaries, seed, president: {} });
        off += r.moves.filter((m) => m.seat === "HEAD_COACH" && m.reason === "FIRED").length + r.gmMoves.filter((m) => m.reason === "FIRED").length;
        const w2 = r.world;
        const records = new Map(w2.teams.map((t) => [String(t.id), { wins: 1, losses: 7, ties: 0 } as WinLossTie]));
        for (let week = 4; week <= 15; week++) {
          const m = runMidseasonWeek({ world: w2, season: w2.season, week, weeks: 18, at: { season: w2.season, phase: "REGULAR_SEASON", week, day: 7 }, records, seed, president: {} });
          mid += m.moves.filter((x) => x.kind === "DEPARTED").length + m.gmMoves.filter((x) => x.kind === "DEPARTED").length;
        }
      }
      return { off, mid };
    };
    const impatient = count(15);
    const patientLeague = count(85);
    expect(impatient.off).toBeGreaterThan(patientLeague.off);
    expect(impatient.mid).toBeGreaterThan(patientLeague.mid);
  });
});

describe("players' voice (ADR-102 §8)", () => {
  const pres = (voice: number) => presidents(setPresidents(built.world, { playersVoice: voice }))[0]!;

  it("heats the coach in a lost room and cools him in a united one, more as the president listens more", () => {
    const p = 0.2;
    expect(voiced(p, pres(60), undefined)).toBe(p);
    expect(voiced(p, pres(60), 0)).toBeCloseTo(p, 12);
    expect(voiced(p, pres(60), -60)).toBeGreaterThan(p);
    expect(voiced(p, pres(60), 60)).toBeLessThan(p);
    expect(voiced(p, pres(90), -60)).toBeGreaterThan(voiced(p, pres(30), -60));
    // In log-odds, a lost room and a united one move him the same way, each its own direction.
    const lo = (x: number) => Math.log(x / (1 - x));
    expect(lo(voiced(p, pres(60), -50)) - lo(p)).toBeCloseTo(lo(p) - lo(voiced(p, pres(60), 50)), 10);
    expect(lo(voiced(p, pres(100), -100)) - lo(p)).toBeCloseTo(PRESIDENT.voice.most, 10);
  });

  it("never touches a chance of 0 (a champion is never fired) or 1", () => {
    expect(voiced(0, pres(99), -100)).toBe(0);
    expect(voiced(1, pres(99), 100)).toBe(1);
  });

  it("reads each team's last room from the weekly step's memory, and the offseason fires more where rooms are lost", () => {
    expect(roomsOf({ playerMemory: undefined } as unknown as LeaguePeople).size).toBe(0);
    const people = { playerMemory: { personality: { rooms: { T01: { room: -55, groups: {} }, T02: { room: 30, groups: {} } } } } } as unknown as LeaguePeople;
    expect([...roomsOf(people)]).toEqual([["T01", -55], ["T02", 30]]);
    const fired = (room: number) => {
      let n = 0;
      for (const seed of ["v-1", "v-2", "v-3", "v-4", "v-5", "v-6"]) {
        const world = setPresidents(built.world, { patience: 50, playersVoice: 90 });
        const season = standInSeason(league, world, built.standIn, seed);
        const rooms = new Map(world.teams.map((t) => [String(t.id), room]));
        n += runStaffOffseason({ world, results: season.summaries, seed, president: { rooms } }).moves.filter((m) => m.seat === "HEAD_COACH" && m.reason === "FIRED").length;
      }
      return n;
    };
    expect(fired(-80)).toBeGreaterThan(fired(80));
  });
});

describe("the step (ADR-102 step 5)", () => {
  it("is added only with the switch, and holds every president's traits on the walk's first day", () => {
    expect(staffSteps({}).some((s) => s.id === `${STAFF_STEP_PREFIX}president`)).toBe(false);
    const step = staffSteps({ president: true }).find((s) => s.id === `${STAFF_STEP_PREFIX}president`)!;
    expect(step).toBeDefined();
    const people = { teams: built.world.teams, players: [], picks: [], classes: [], freeAgents: [], staff: built.world.staff, coaching: { world: built.world } } as LeaguePeople;
    const ctx = { day: { season: 2026, phase: "REGULAR_SEASON", week: 1, day: 1 }, season: 2026, seed: SEED } as Parameters<typeof step.run>[1];
    const r = step.run(people, ctx)!;
    expect(presidents(r.people.coaching!.world).every(holdsPresidentTraits)).toBe(true);
    expect(step.run(r.people, ctx)).toBeUndefined();
  });
});

describe("in the season's walk (runSeason)", () => {
  const coached = (): LeaguePeople => {
    const start = startingPeople();
    const b = buildStaff(walkLeague, { firstSeason: SEASON, historySeasons: 2 });
    return { ...start, staff: b.world.staff, coaching: { world: b.world } };
  };
  const walk = { league: walkLeague, season: SEASON, seed: walkLeague.seed, resolve, through: "YEAR" as const, stopAfter: { season: SEASON, phase: "PRESEASON" as const, week: 1, day: 2 } };

  it("turns on with the personality switch: every president holds his traits from the first day", () => {
    const r = runSeason({ ...walk, players: {}, coaching: {}, personality: {}, people: coached() });
    const pres = (r.people!.staff ?? []).filter((s) => s.role === "PRESIDENT");
    expect(pres.length).toBe(walkLeague.teams.length);
    expect(pres.every(holdsPresidentTraits)).toBe(true);
    expect(r.people!.staff).toBe(r.people!.coaching!.world.staff);
  });

  it("stays off without the switch, or when the coaching config names it off", () => {
    for (const r of [
      runSeason({ ...walk, players: {}, coaching: {}, people: coached() }),
      runSeason({ ...walk, players: {}, coaching: { president: false }, personality: {}, people: coached() }),
    ]) {
      expect((r.people!.staff ?? []).filter((s) => s.role === "PRESIDENT").some(holdsPresidentTraits)).toBe(false);
    }
  });

  it("turns on alone when the coaching config names it, with no weekly step (§11's checks of each part alone, step 6)", () => {
    const r = runSeason({ ...walk, players: {}, coaching: { president: true }, people: coached() });
    expect((r.people!.staff ?? []).filter((s) => s.role === "PRESIDENT").every(holdsPresidentTraits)).toBe(true);
    expect(r.people!.playerMemory?.personality).toBeUndefined();
    expect(r.events.some((e) => e.event.type === "LOCKER_ROOM_READ")).toBe(false);
  });
});
