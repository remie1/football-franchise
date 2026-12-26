/**
 * ADR-087 §10 through the real sim: a season with the players' switches on plays with the people as
 * they are each week, and carrying on from a stop gives exactly the straight run. Two regular-season
 * weeks keep it quick.
 *
 * ADR-093 step 1: the straight run and the stopped one are asked for their crews, and the run carried
 * on from the stop takes the stopped run's crews as they stand, so the players' path (the season with
 * the people) hands back the straight run's crews and each game's crew.
 */
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { isTruthLayerEvent, teamId, type CalendarStamp, type GameParticipation, type MatchEvent, type PlayStartSnap, type TeamId } from "@ff/contracts";
import type { SpecialTeamsPersonnel } from "@ff/engine";
import { buildLeague, buildStaff } from "@ff/franchise";
import { nextLineup } from "../src/league/snapshot.js";
import { peopleResolver, reservePool, runRealSeason } from "../src/season/realSeason.js";
import { buildGeneratedLeague } from "../src/season/generatedLeague.js";
import { forSwitches, readStandInFile, rolledVolatility } from "../src/season/standInLeague.js";
import { withoutPersonality } from "./personalityStrip.js";

/** The committed stand-in league, with its growth records (ADR-087 §2.5), named rather than "the newest". */
const STANDIN_FILE = join(__dirname, "..", "..", "attributes", "leagues", "standin-2026-10-23.json");

/**
 * The stand-in file's players with the records off, by sha256 of their JSON (ADR-089 P19: re-recorded when A2
 * gave the file Pocket Feel; ADR-102 step 2: again when every man gained the three personality ratings and his
 * rolled sheet, read with personality off, so each leaned man has his rolled volatility).
 */
const PLAYERS_BEFORE_RECORDS_SHA256 = "86060051f8259066781f3dcdcd95dd39efe4f5889c7d7c8abf3e3132545a5a5a";
/** ADR-088 R7 moved it once more (measured skills); putting back the file's `provenance.skills.before` gives the value before. */
const R7_PLAYERS_BEFORE_RECORDS_SHA256 = "ba1c708360c1d24e32dcf9b4f0f631fda7423a2f17ffe6bf8a6d1c6e826c29e7";
/** The value before ADR-102 step 2, which taking the ratings and the sheets off must give back. */
const P19_PLAYERS_BEFORE_RECORDS_SHA256 = "49dec08290c8a3e35bb78505a9acb12d152541e4ae72155514b2b728e3b73bbb";
/** The value before A2, which then stripping `pocketFeel` must give back. */
const OLD_PLAYERS_BEFORE_RECORDS_SHA256 = "b080396cca79b579bc1a4e1d0547c046f89d14f4e9256c9095a9dbcd09844450";

const seed = "players-real-test";
const season = 2027;
const base = buildLeague(seed);
const { world } = buildStaff(base, { firstSeason: season, historySeasons: 0, lineups: true });
const { staff } = world;
const players = { development: true, injuries: true } as const;
const week = (n: number): CalendarStamp => ({ season, phase: "REGULAR_SEASON", week: n, day: 7 });

describe("a real-sim season with the players' switches on", () => {
  const week2: { events: readonly { readonly event: MatchEvent }[]; home: TeamId; away: TeamId; kicking: Map<TeamId, SpecialTeamsPersonnel> }[] = [];
  const straight = runRealSeason({
    seed, season, players, staff, stopAfter: week(2), officiating: { kind: "NEW" },
    onGame: ({ events }, game, { home, away }) => {
      if (game.at.week !== 2) return;
      week2.push({ events, home: home.team, away: away.team, kicking: new Map([home, away].map((s) => [s.team, s.specialTeams])) });
    },
  });
  const first = runRealSeason({ seed, season, players, staff, stopAfter: week(1), officiating: { kind: "NEW" } });

  it("plays its games, grows and hurts players, and labels the players' steps' events", () => {
    const types = new Set(straight.run.events.map((e) => e.event.type));
    for (const t of ["GAME_COMPLETED", "RATINGS_CHANGED", "INJURY_OCCURRED"]) expect(types.has(t as never), t).toBe(true);
    expect(straight.run.stepEvents!.length).toBeGreaterThan(0);
    expect(straight.run.events.some((e) => isTruthLayerEvent(e.event))).toBe(true);
  });

  it("starts with a pool of street free agents who are nobody's, and none of the league's own players", () => {
    const pool = reservePool(base, season, true);
    expect(pool.length).toBeGreaterThan(60);
    const league = new Set(straight.rated!.league.players.map((p) => String(p.bio.id)));
    for (const p of pool) {
      expect(p.teamId).toBeUndefined();
      expect(league.has(String(p.bio.id))).toBe(false);
    }
  });

  it("keeps the reserve squads' lone specialists, so the street has a kicker, a punter and a long snapper", () => {
    const pool = reservePool(base, season, true);
    for (const position of ["K", "P", "LS"]) expect(pool.some((p) => p.bio.position === position), position).toBe(true);
  });

  it("says after week 1 who takes the field for every team in its week-2 game (nextLineup, ADR-109)", () => {
    // The eleven a side sends out the most, from the plays' own snap pictures: three receivers with a tight end and a back; the nickel.
    expect(week2.length).toBeGreaterThan(10);
    for (const { events, home, away, kicking } of week2) {
      for (const side of [home, away]) {
        const team = first.run.people!.teams.find((t) => t.id === side)!;
        const picks = nextLineup(team, first.run.people!.players);
        for (const [unit, has] of [["OFFENSE", true], ["DEFENSE", false]] as const) {
          const packages = new Map<string, number>();
          for (const { event } of events) {
            if (event.type !== "PLAY_START") continue;
            const { offense, snap } = event.payload as PlayStartSnap & { readonly offense?: { readonly team: TeamId } };
            if (snap === undefined || (offense?.team === side) !== has) continue;
            const eleven = snap[has ? "offense" : "defense"].map((m) => String(m.player)).sort().join(" ");
            packages.set(eleven, (packages.get(eleven) ?? 0) + 1);
          }
          const most = [...packages].sort((x, y) => y[1] - x[1])[0]![0];
          expect(picks.filter((p) => p.unit === unit).map((p) => String(p.player)).sort().join(" "), `${String(side)} ${unit}`).toBe(most);
        }
        const { kicker, punter, returner } = kicking.get(side)!;
        expect(picks.filter((p) => p.unit === "SPECIAL_TEAMS").map((p) => p.player), String(side)).toEqual([kicker, punter, returner]);
      }
    }
  });

  it("carried on from week 1 with the people, the steps' events, the day and the crews, gives the straight run, crews included", () => {
    const second = runRealSeason({
      seed, season, players, staff, stopAfter: week(2), resumeFrom: first.run.state,
      resume: { people: first.run.people!, events: first.run.stepEvents!.map((e) => e.envelope), through: first.run.calendar },
      officiating: { kind: "STANDING", crews: first.run.officiating!.crews, assignments: first.run.officiating!.assignments },
    });
    expect(JSON.stringify(second.run.events)).toBe(JSON.stringify(straight.run.events));
    expect(JSON.stringify(second.run.people)).toBe(JSON.stringify(straight.run.people));
    // ADR-093 step 1: the crews too, and every game of the two weeks has one (16 a week).
    expect(JSON.stringify(second.run.officiating)).toBe(JSON.stringify(straight.run.officiating));
    expect(first.run.officiating!.assignments).toHaveLength(16);
    expect(straight.run.officiating!.assignments).toHaveLength(32);
  });

  it("plays the same weeks with the whole coaching world (ADR-084 step 1), its views moved only by the weekly course arguments", () => {
    const world = buildStaff(base, { firstSeason: season, historySeasons: 0, lineups: true }).world;
    const coached = runRealSeason({ seed, season, players, coaching: { world }, stopAfter: week(2) });
    expect(JSON.stringify(coached.run.state)).toBe(JSON.stringify(straight.run.state));
    expect(JSON.stringify(coached.run.people!.players)).toBe(JSON.stringify(straight.run.people!.players));
    // The same coaches, and (ADR-081 G1) a GM seated on every team.
    const after = coached.run.people!.coaching!.world;
    expect(after.staff.filter((s) => s.role !== "GM")).toEqual(world.staff);
    expect(after.staff.filter((s) => s.role === "GM")).toHaveLength(world.teams.length);
    // Seated at rest, the views drift nowhere; only the GM and head coach's weekly arguments move them (ADR-094 §6).
    const causes = new Set(coached.run.events.flatMap((e) => (e.event.type === "RELATIONSHIP_CHANGED" ? [e.event.payload.cause] : [])));
    for (const c of causes) expect(["POLITE_DISAGREEMENT", "OPEN_ARGUMENT", "OVERRULED_ON_COURSE"]).toContain(c);
  });

  it("knows the user's team (ADR-109): views of him, none of the head coach he stands in for, and carried on only when told again", () => {
    const userTeam = base.teams[0]!.id;
    const coaching = () => ({ world: buildStaff(base, { firstSeason: season, historySeasons: 0, lineups: true }).world });
    const whole = runRealSeason({ seed, season, players, coaching: coaching(), userTeam, stopAfter: week(2) });
    const views = whole.run.people!.coaching!.relationships!;
    const mine = whole.run.people!.coaching!.world.staff.filter((s) => s.teamId === userTeam);
    const hc = mine.find((s) => s.role === "HEAD_COACH")!.id;
    const holders = views.filter((v) => "user" in v.of).map((v) => String(v.from)).sort();
    expect(holders).toEqual(mine.filter((s) => s.id !== hc && ["OC", "DC", "STC", "GM"].includes(s.role)).map((s) => String(s.id)).sort());
    expect(views.some((v) => v.from === hc || ("staff" in v.of && v.of.staff === hc))).toBe(false);

    const stopped = runRealSeason({ seed, season, players, coaching: coaching(), userTeam, stopAfter: week(1) });
    const carried = runRealSeason({
      seed, season, players, userTeam, stopAfter: week(2), resumeFrom: stopped.run.state,
      resume: { people: stopped.run.people!, events: stopped.run.stepEvents!.map((e) => e.envelope), through: stopped.run.calendar },
    });
    expect(JSON.stringify(carried.run.events)).toBe(JSON.stringify(whole.run.events));
    expect(JSON.stringify(carried.run.people)).toBe(JSON.stringify(whole.run.people));
  });

  it("refuses a user team without the players' switches, and one that is not in the league", () => {
    expect(() => runRealSeason({ seed, season, userTeam: base.teams[0]!.id })).toThrow(/a user team needs the players' switches/);
    expect(() => runRealSeason({ seed, season, players, userTeam: teamId("NOPE") })).toThrow(/user team NOPE is not in this league/);
  });

  it("refuses the flat league, which has no squads", () => {
    expect(() => runRealSeason({ seed, season, players, rosters: "flat" })).toThrow(/need squads/);
  });

  describe("with personality on (ADR-102 step 3)", () => {
    const withPersonality = { ...players, personality: true } as const;
    const on = runRealSeason({ seed, season, players: withPersonality, staff, stopAfter: week(2), officiating: { kind: "NEW" } });
    const listTraits = (_k: string, v: unknown): unknown => (v instanceof Set ? [...v] : v);

    it("reads every team's room each week and moves moods, the games and every other part of the players the same", () => {
      expect(on.run.events.filter((e) => e.event.type === "LOCKER_ROOM_READ")).toHaveLength(2 * 32);
      expect(straight.run.events.some((e) => e.event.type === "LOCKER_ROOM_READ")).toBe(false);
      expect(on.run.events.some((e) => e.event.type === "MORALE_CHANGED" && !/^[A-Z_]+$/.test(e.event.payload.reason))).toBe(true);
      // Mood never touches play (§5): the same games.
      expect(JSON.stringify(on.run.state)).toBe(JSON.stringify(straight.run.state));
      const calm = (r: typeof on) => JSON.stringify(r.run.people!.players.map((p) => ({ ...p, condition: { ...p.condition, morale: 0 } })), listTraits);
      expect(calm(on)).toBe(calm(straight));
      expect(on.run.people!.playerMemory!.personality).toBeDefined();
      expect(straight.run.people!.playerMemory!.personality).toBeUndefined();
    });

    it("carried on from week 1 with the people and the steps' events gives the straight run", () => {
      const first = runRealSeason({ seed, season, players: withPersonality, staff, stopAfter: week(1), officiating: { kind: "NEW" } });
      const second = runRealSeason({
        seed, season, players: withPersonality, staff, stopAfter: week(2), resumeFrom: first.run.state,
        resume: { people: first.run.people!, events: first.run.stepEvents!.map((e) => e.envelope), through: first.run.calendar },
        officiating: { kind: "STANDING", crews: first.run.officiating!.crews, assignments: first.run.officiating!.assignments },
      });
      expect(JSON.stringify(second.run.events)).toBe(JSON.stringify(on.run.events));
      expect(JSON.stringify(second.run.people, listTraits)).toBe(JSON.stringify(on.run.people, listTraits));
    });

    it("refuses personality without the players' switches", () => {
      expect(() => runRealSeason({ seed, season, players: { personality: true } })).toThrow(/personality needs the players' switches/);
    });

    it("with mood out of the season (ADR-105 step 1) reads the room at camp and in the preseason too, the games the same", () => {
      const out = runRealSeason({ seed, season, players: { ...withPersonality, offseasonMood: true }, staff, stopAfter: week(2), officiating: { kind: "NEW" } });
      const rooms = (r: typeof on, phase: string) => r.run.events.filter((e) => e.event.type === "LOCKER_ROOM_READ" && e.at.phase === phase).length;
      // Camp's and the preseason's three weeks each, then the season's two, one reading a team a week.
      expect(rooms(out, "TRAINING_CAMP")).toBe(3 * 32);
      expect(rooms(out, "PRESEASON")).toBe(3 * 32);
      expect(rooms(out, "REGULAR_SEASON")).toBe(2 * 32);
      expect(rooms(on, "TRAINING_CAMP")).toBe(0);
      expect(out.run.people!.playerMemory!.personality!.offseason).toBe(true);
      expect(on.run.people!.playerMemory!.personality!.offseason).toBeUndefined();
      expect(JSON.stringify(out.run.state)).toBe(JSON.stringify(on.run.state));
      expect(() => runRealSeason({ seed, season, players: { ...players, offseasonMood: true } })).toThrow(/mood out of the season needs personality/);
    });

    it("refuses camp stances (ADR-105 step 2): they need contracts and the league year, which the cap check's walk plays", () => {
      expect(() => runRealSeason({ seed, season, players: { ...withPersonality, holdouts: true } })).toThrow(/camp stances \(holdouts\) need contracts and the league year/);
    });

    it("refuses trade requests (ADR-105 step 3): his team shops him through the trade market, which the cap check's walk plays", () => {
      expect(() => runRealSeason({ seed, season, players: { ...withPersonality, tradeRequests: true } })).toThrow(/trade requests need the trade market/);
    });

    it("refuses signings by the whole sheet and the GMs' tolerances (ADR-105 step 6): the league year is the cap check's walk's", () => {
      expect(() => runRealSeason({ seed, season, players: { ...withPersonality, wholeSheet: true } })).toThrow(/signings by the whole sheet need contracts and the league year/);
      expect(() => runRealSeason({ seed, season, players: { ...withPersonality, gmTolerances: true } })).toThrow(/the GMs' tolerances outside the draft need contracts and the league year/);
    });

    it("with rehab plans (ADR-105 step 4) the men badly hurt since camp choose whose plan they follow, and the memory says it ran", () => {
      const out = runRealSeason({ seed, season, players: { ...withPersonality, rehabPlans: true }, staff, stopAfter: week(2), officiating: { kind: "NEW" } });
      const memory = out.run.people!.playerMemory!.personality!;
      expect(memory.rehabPlans).toBe(true);
      const plans = Object.entries(memory.rehab ?? {});
      expect(plans.length).toBeGreaterThan(5);
      const hurt = new Map(out.run.people!.players.map((p) => [String(p.bio.id), p.condition.injury]));
      for (const [id, plan] of plans) expect(hurt.get(id)?.since, id).toEqual(plan.since);
      expect(on.run.people!.playerMemory!.personality!.rehabPlans).toBeUndefined();
      expect(on.run.people!.playerMemory!.personality!.rehab).toBeUndefined();
      expect(() => runRealSeason({ seed, season, players: { ...players, rehabPlans: true } })).toThrow(/rehab plans need personality/);
      expect(() => runRealSeason({ seed, season, players: { development: true, personality: true, rehabPlans: true } })).toThrow(/rehab plans need the players' injuries/);
    });

    it("with the retirement watch (ADR-105 step 5) the season's memory says it runs, and nobody is heard before the offseason", () => {
      const choice = { ...withPersonality, retirement: "choice" as const };
      const out = runRealSeason({ seed, season, players: { ...choice, retirementWatch: true }, staff, stopAfter: week(1), officiating: { kind: "NEW" } });
      const memory = out.run.people!.playerMemory!.personality!;
      expect(memory.retirementWatch).toBe(true);
      expect(memory.watches).toBeUndefined();
      expect(out.run.events.some((e) => e.event.type === "PLAYER_STANCE_TAKEN")).toBe(false);
      expect(on.run.people!.playerMemory!.personality!.retirementWatch).toBeUndefined();
      expect(() => runRealSeason({ seed, season, players: { ...players, retirement: "choice", retirementWatch: true } })).toThrow(/the retirement watch needs personality/);
      expect(() => runRealSeason({ seed, season, players: { ...withPersonality, retirementWatch: true } })).toThrow(/the retirement watch needs players who retire by their own choice/);
    });

    it("with units' complaints (ADR-105 step 7) the memory counts every unit's weeks against its coordinator, from the first day", () => {
      const out = runRealSeason({ seed, season, players: { ...withPersonality, unitComplaints: true }, coaching: { world }, stopAfter: week(2), officiating: { kind: "NEW" } });
      const { units } = out.run.people!.playerMemory!.personality!;
      expect(Object.keys(units!)).toHaveLength(32);
      const seated = new Map(out.run.people!.staff!.map((s) => [`${String(s.teamId)}|${s.role}`, String(s.id)]));
      for (const [team, u] of Object.entries(units!)) expect([u.OC!.coach, u.DC!.coach], team).toEqual([seated.get(`${team}|OC`), seated.get(`${team}|DC`)]);
      expect(on.run.people!.playerMemory!.personality!.units).toBeUndefined();
      expect(() => runRealSeason({ seed, season, players: { ...players, unitComplaints: true } })).toThrow(/units' complaints about their coordinators need personality/);
    });

    it("with the president's hand (ADR-105 step 8) the memory is marked and every head coach has a view of his president, from the first day", () => {
      const out = runRealSeason({ seed, season, players: { ...withPersonality, presidentsHand: true }, coaching: { world }, stopAfter: week(1), officiating: { kind: "NEW" } });
      expect(out.run.people!.playerMemory!.personality!.presidentsHand).toBe(true);
      const presidents = new Set(out.run.people!.staff!.filter((s) => s.role === "PRESIDENT").map((s) => String(s.id)));
      const headCoaches = out.run.people!.staff!.filter((s) => s.role === "HEAD_COACH" && s.teamId !== undefined).map((s) => String(s.id));
      expect(headCoaches).toHaveLength(32);
      const from = new Set(out.run.people!.coaching!.relationships!.filter((v) => "staff" in v.of && presidents.has(String(v.of.staff))).map((v) => String(v.from)));
      expect(headCoaches.filter((id) => !from.has(id))).toEqual([]);
      expect(on.run.people!.playerMemory!.personality!.presidentsHand).toBeUndefined();
      expect(() => runRealSeason({ seed, season, players: { ...players, presidentsHand: true } })).toThrow(/the president's hand needs personality/);
    });

    it("with off-field marks (ADR-105 step 10) the memory is marked, every man has a hidden risk and every GM a tolerance for it, from the first day", () => {
      const risks = (r: typeof on) => r.run.people!.players.map((p) => p.attributes.values["offFieldRisk"]);
      const gms = (r: typeof on) => r.run.people!.staff!.filter((s) => s.role === "GM" && s.teamId !== undefined).map((s) => s.attributes["toleranceOffField"]);
      const out = runRealSeason({ seed, season, players: { ...withPersonality, offField: true }, coaching: { world }, stopAfter: week(1), officiating: { kind: "NEW" } });
      expect(out.run.people!.playerMemory!.personality!.offField).toBe(true);
      expect(risks(out).every((x) => x !== undefined && x >= 1 && x <= 99)).toBe(true);
      expect(new Set(risks(out)).size).toBeGreaterThan(50);
      expect(gms(out)).toHaveLength(32);
      expect(gms(out).every((x) => x !== undefined)).toBe(true);
      expect(on.run.people!.playerMemory!.personality!.offField).toBeUndefined();
      expect(risks(on).every((x) => x === undefined)).toBe(true);
      expect(gms(on).every((x) => x === undefined)).toBe(true);
      expect(() => runRealSeason({ seed, season, players: { ...players, offField: true } })).toThrow(/off-field marks need personality/);
    });

    it("plays the stand-ins' leaned volatility (the loader's own switch; off, their rolled one: standInDevelopment.test.ts)", () => {
      const file = readStandInFile(readFileSync(STANDIN_FILE, "utf8"));
      const rolled = rolledVolatility(file);
      const stopAfter: CalendarStamp = { season: file.season, phase: "REGULAR_SEASON", week: 1, day: 7 };
      const leaned = runRealSeason({ seed, players: withPersonality, rosters: "standin", standIn: file, stopAfter });
      const volatility = (r: typeof leaned) => new Map(r.rated!.league.players.map((p) => [String(p.bio.id), p.attributes.values["volatility"]]));
      const onValues = volatility(leaned);
      const filed = new Map(file.league.players.map((p) => [String(p.bio.id), p.attributes.values["volatility"]]));
      const differ = [...rolled].filter(([id, before]) => filed.get(id) !== before);
      expect(differ.length).toBe(rolled.size);
      for (const [id] of differ) expect(onValues.get(id), id).toBe(filed.get(id));
      expect(leaned.run.events.some((e) => e.event.type === "LOCKER_ROOM_READ")).toBe(true);
    }, 600_000);
  });

  it("refuses growth on a stand-in league file without growth records, and plays one that has them, the same for the same seed", () => {
    const file = readStandInFile(readFileSync(STANDIN_FILE, "utf8"));
    // The file as it was before `standin-development`: no records on anyone (commit e23bf69's players, by their JSON's sha256).
    const rolled = rolledVolatility(file);
    const old = { ...file, league: { ...file.league, players: file.league.players.map((p) => forSwitches(p, undefined, rolled.get(String(p.bio.id)))) } };
    const oldJson = JSON.stringify(old.league.players, (_k, v) => (v instanceof Set ? [...v] : v));
    const sha = (t: string) => createHash("sha256").update(t).digest("hex");
    expect(sha(oldJson)).toBe(PLAYERS_BEFORE_RECORDS_SHA256);
    // ADR-088 R7: with the measured skills put back to the values the file keeps, the value before R7.
    const skillsBefore = (JSON.parse(readFileSync(STANDIN_FILE, "utf8")) as { league: { provenance: { skills: { before: Record<string, Record<string, number>> } } } })
      .league.provenance.skills.before;
    const r7 = old.league.players.map((p) => {
      const was = skillsBefore[String(p.bio.id)];
      return was === undefined ? p : { ...p, attributes: { ...p.attributes, values: { ...p.attributes.values, ...was } } };
    });
    expect(sha(JSON.stringify(r7, (_k, v) => (v instanceof Set ? [...v] : v)))).toBe(R7_PLAYERS_BEFORE_RECORDS_SHA256);
    // ADR-102 step 2: with the three ratings and the sheets taken off, the P19 value.
    const p19 = withoutPersonality(r7);
    expect(sha(JSON.stringify(p19, (_k, v) => (v instanceof Set ? [...v] : v)))).toBe(P19_PLAYERS_BEFORE_RECORDS_SHA256);
    // ADR-089 P19 (A2): with `pocketFeel` taken off every player's ratings too, the old value (commit e23bf69's players).
    const stripped = p19.map((p) => { const { pocketFeel: _f, ...values } = p.attributes.values; return { ...p, attributes: { ...p.attributes, values } }; });
    expect(sha(JSON.stringify(stripped, (_k, v) => (v instanceof Set ? [...v] : v)))).toBe(OLD_PLAYERS_BEFORE_RECORDS_SHA256);
    const growth = { development: true } as const;
    expect(() => runRealSeason({ seed, players: growth, rosters: "standin", standIn: old })).toThrow(/no growth records; run standin-development/);
    const stopAfter: CalendarStamp = { season: file.season, phase: "REGULAR_SEASON", week: 1, day: 7 };
    // Both switches on (growth and the copied injuries), played twice: the same seed, the same events (Iron Rule 4).
    const play = () => runRealSeason({ seed, players, rosters: "standin", standIn: file, stopAfter });
    const played = play();
    const again = play();
    expect(JSON.stringify(again.run.events)).toBe(JSON.stringify(played.run.events));
    expect(JSON.stringify(again.run.people, (_k, v) => (v instanceof Set ? [...v] : v))).toBe(JSON.stringify(played.run.people, (_k, v) => (v instanceof Set ? [...v] : v)));
    expect(played.run.state.results.length).toBe(16);
    // The replay covers practice-squad call-ups (ADR-087 §11): some team called up one of its own.
    const squads = (file.league.provenance as { practiceSquad: Record<string, string[]> }).practiceSquad;
    expect(played.run.events.some((e) => e.event.type === "CONTRACT_SIGNED" &&
      (squads[String(e.event.payload.team)] ?? []).includes(String(e.event.payload.player)))).toBe(true);
    const standIns = new Set(file.league.players.map((p) => String(p.bio.id)));
    const moved = played.run.events.flatMap((e) => (e.event.type === "RATINGS_CHANGED" ? e.event.payload.changes : [])).filter((c) => standIns.has(String(c.player)));
    expect(moved.length).toBeGreaterThan(100);
  });
});

describe("peopleResolver", () => {
  const rated = buildGeneratedLeague(base, { season, development: true });
  const people = { teams: rated.league.teams, players: rated.league.players, picks: [], classes: [], freeAgents: [] };
  const [home, away] = rated.league.teams;
  const game = { gameId: "g-test" as never, season, home: home!.id, away: away!.id, at: week(1), kind: "REGULAR" as never };
  const resolve = peopleResolver(rated);

  it("hands back the who-played report beside the result, the same for the same seed", () => {
    const a = resolve(game as never, "s1", people);
    expect("result" in a).toBe(true);
    const report = (a as { extras: { participation: GameParticipation[] } }).extras.participation;
    expect(report.length).toBeGreaterThan(40);
    expect(resolve(game as never, "s1", people)).toEqual(a);
  });

  it("never fields a player who is out, and fields one playing hurt", () => {
    const qb = home!.depthChart.QB![0]!;
    const out = { ...people, players: people.players.map((p) => (p.bio.id === qb ? { ...p, condition: { ...p.condition, injury: { kind: "knee", weeksRemaining: 2, playable: false, setting: "GAME" as const, band: "SHORT" as const, since: week(1) } } } : p)) };
    const report = (resolve(game as never, "s1", out) as { extras: { participation: GameParticipation[] } }).extras.participation;
    expect(report.some((r) => r.player === qb)).toBe(false);
    const sore = { ...people, players: people.players.map((p) => (p.bio.id === qb ? { ...p, condition: { ...p.condition, injury: { kind: "ankle", weeksRemaining: 0, playable: true, inGamePenalty: { speed: -6 }, setting: "GAME" as const, band: "DAY_TO_DAY" as const, since: week(1) } } } : p)) };
    const played = (resolve(game as never, "s1", sore) as { extras: { participation: GameParticipation[] } }).extras.participation;
    expect(played.some((r) => r.player === qb && r.snaps.offense > 0)).toBe(true);
  });

  it("refuses to play without the people", () => {
    expect(() => resolve(game as never, "s1")).toThrow(/none came/);
  });

  it("counts every rating rolled only when asked (ADR-087 G2, the growth curve), the same game beside it", () => {
    const plain = (resolve(game as never, "s1", people) as { extras: { participation: GameParticipation[] } }).extras.participation;
    const asked = (peopleResolver(rated, { uses: true })(game as never, "s1", people) as { extras: { participation: GameParticipation[] } }).extras.participation;
    expect(plain.every((r) => !("uses" in r))).toBe(true);
    expect(asked.map(({ uses: _uses, ...rest }) => rest)).toEqual(plain);
    expect(asked.reduce((n, r) => n + (r.uses ?? []).reduce((m, u) => m + u.n, 0), 0)).toBeGreaterThan(1000);
  });
});

describe("a season under the growth curve (ADR-087 §12.13)", () => {
  it("records the curve, and plays other weeks than today's growth on the ability path", () => {
    const week1 = { season, phase: "REGULAR_SEASON", week: 1, day: 7 } as const;
    const curve = { development: true, injuries: false, aging: "ability", growth: "curve" } as const;
    const a = runRealSeason({ seed: "curve-made-up", season, players: curve, stopAfter: week1 }).run;
    expect(a.people!.playerMemory!.switches).toStrictEqual(curve);
    const today = runRealSeason({ seed: "curve-made-up", season, players: { development: true, injuries: false, aging: "ability" }, stopAfter: week1 }).run;
    expect(today.people!.playerMemory!.switches).toStrictEqual({ development: true, injuries: false, aging: "ability" });
    const ratings = (r: typeof a) => JSON.stringify(r.people!.players.map((p) => [String(p.bio.id), p.attributes.values]));
    expect(ratings(a)).not.toBe(ratings(today));
  }, 600_000);
});
