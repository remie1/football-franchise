import { describe, it, expect } from "vitest";
import { compareStamps, createRng, SAVE_FORMAT_VERSION, storylineId, type CalendarStamp, type PlayerState, type Position, type SaveFile, type StaffMeeting, type Team } from "@ff/contracts";
import {
  buildLeague, buildStaff, makeSave, readSave, runSeason, runStaffOffseason, seatRelationships, summariseSeason, SaveError, peopleFromSave,
  type DayStep, type GameResolver, type LeaguePeople,
} from "../src/index.js";
import { league as steps, resolve as played, startingPeople } from "./playersWorld.js";

const fake: GameResolver = (game, seed) => {
  const rng = createRng(seed, "fake-game");
  const homeScore = rng.int(0, 5) * 7;
  const awayScore = rng.int(0, 5) * 7;
  return { gameId: game.gameId, home: game.home, away: game.away, homeScore, awayScore, reason: homeScore === awayScore ? "TIE" : "REGULATION", seed };
};

const league = buildLeague("world-1");
const base = { league, season: 2027, seed: league.seed, resolve: fake } as const;
const straight = runSeason(base);
const week9: CalendarStamp = { season: 2027, phase: "REGULAR_SEASON", week: 9, day: 7 };
const half = runSeason({ ...base, stopAfter: week9 });
const saveOf = (run: typeof half) => makeSave({ league, calendar: run.calendar, season: run.state, createdBy: "test" });
/** Round-trip through JSON text, as a file on disk would. */
const onDisk = (s: SaveFile) => JSON.stringify(s, null, 2);
const edited = (f: (s: SaveFile) => void): SaveFile => { const s = JSON.parse(onDisk(saveOf(half))) as SaveFile; f(s); return s; };

describe("a league without contracts, carried on from a save", () => {
  // Every player at team `n`'s quarterback spot goes to the street on the day, so the side check must sign one.
  const loses = (id: string, week: number, n: number): DayStep => ({
    id,
    run: (people, ctx) => {
      if (ctx.day.phase !== "REGULAR_SEASON" || ctx.day.week !== week || ctx.day.day !== 1) return undefined;
      const team = people.teams[n]!;
      const gone = new Set((team.depthChart.QB ?? []).map(String));
      return {
        people: {
          ...people,
          teams: people.teams.map((t) => (t.id !== team.id ? t
            : { ...t, roster: t.roster.filter((x) => !gone.has(String(x))), depthChart: { ...t.depthChart, QB: [] } })),
          players: people.players.map((p) => {
            if (!gone.has(String(p.bio.id))) return p;
            const { teamId: _t, ...rest } = p;
            return rest;
          }),
          freeAgents: [...people.freeAgents, ...team.depthChart.QB!],
        },
        events: [],
      };
    },
  });
  const start = startingPeople();
  const built = buildStaff(steps, { firstSeason: 2027, historySeasons: 4, lineups: true });
  const walk = {
    league: steps, season: 2027, seed: steps.seed, resolve: played, through: "YEAR" as const,
    coaching: {}, meeting: { headCoach: false }, daySteps: [loses("early", 2, 0), loses("late", 12, 1)],
    players: {
      unfilled: (t: Team, available: ReadonlySet<string>, players: ReadonlyMap<string, PlayerState>): Position | undefined =>
        (t.depthChart.QB ?? []).some((id) => available.has(String(id)) && players.get(String(id))!.bio.position === "QB") ? undefined : "QB",
    },
  };
  const people: LeaguePeople = { ...start, staff: built.world.staff, coaching: { world: built.world } };

  it("holds the straight run's meetings and directions", () => {
    const whole = runSeason({ ...walk, people: structuredClone(people) });
    const stop: CalendarStamp = { season: 2027, phase: "REGULAR_SEASON", week: 9, day: 7 };
    const part = runSeason({ ...walk, people: structuredClone(people), stopAfter: stop });
    const signings = (run: typeof whole) => run.events.filter((e) => e.event.type === "CONTRACT_SIGNED");
    expect(signings(part).length).toBeGreaterThan(0);
    expect(signings(whole).length).toBeGreaterThan(signings(part).length);
    expect(whole.people!.contracts).toBeUndefined();

    const loaded = readSave(onDisk(makeSave({
      league: { ...steps, teams: part.people!.teams }, calendar: part.calendar, season: part.state, createdBy: "test",
      players: part.people!.players, staff: part.people!.coaching!,
    }))).save;
    const { contracts: _, ...kept } = structuredClone(part.people!);
    const { contracts } = peopleFromSave(loaded);
    const rest = runSeason({
      ...walk, people: { ...kept, ...(contracts ? { contracts } : {}) }, resumeFrom: loaded.world.season!,
      stepsDoneThrough: loaded.calendar, resumeEvents: (part.stepEvents ?? []).map((e) => e.envelope),
    });
    const held = (run: typeof whole) => run.events
      .filter((e) => e.event.type === "STAFF_MEETING_HELD" || e.event.type === "TEAM_DIRECTION_SET").map((e) => e.event);
    expect(held(whole).length).toBeGreaterThan(32);
    expect(held(rest)).toEqual(held(whole));
  });
});

describe("makeSave / readSave (save and load L2)", () => {
  it("writes the shared save shape with empty roster slots", () => {
    const s = saveOf(half);
    expect(s.formatVersion).toBe(SAVE_FORMAT_VERSION);
    expect(s.worldSeed).toBe("world-1");
    expect(s.calendar).toEqual(week9);
    expect(s.world.teams).toHaveLength(32);
    expect(s.world.players).toEqual([]);
    expect(s.world.season!.results.length).toBeGreaterThan(0);
  });

  it("saved at week 9, read back from JSON text and carried on, gives the straight season", () => {
    const loaded = readSave(onDisk(saveOf(half)));
    expect(loaded.league).toEqual(league);
    const rest = runSeason({ league: loaded.league, season: loaded.save.calendar.season, seed: loaded.save.worldSeed, rules: loaded.rules, resolve: fake, resumeFrom: loaded.save.world.season! });
    expect(JSON.stringify(rest)).toBe(JSON.stringify(straight));
  });

  it("reads saves from camp, the playoffs, and the end of the season", () => {
    for (const stop of [
      { season: 2027, phase: "TRAINING_CAMP", week: 1, day: 1 },
      { season: 2027, phase: "PLAYOFFS", week: 2, day: 7 },
    ] as CalendarStamp[]) expect(() => readSave(onDisk(saveOf(runSeason({ ...base, stopAfter: stop }))))).not.toThrow();
    expect(() => readSave(onDisk(saveOf(straight)))).not.toThrow();
    expect(() => readSave(makeSave({ league, calendar: { season: 2027, phase: "TRAINING_CAMP", week: 1, day: 1 }, season: null, createdBy: "test" }))).not.toThrow();
  });

  it("ADR-100 S1 and S2: keeps narrative's storylines and the league's past seasons, and a save without them has none", () => {
    const team = league.teams[0]!.id;
    const storyline = {
      id: storylineId("COACH_HOT_SEAT/x/2027-REGULAR_SEASON-6"), template: "COACH_HOT_SEAT",
      cast: { teams: [team], staff: [], players: [] }, stage: "hot", heat: 60, opened: week9, changed: week9,
    };
    const record = { season: 2026, champion: team, teams: [{ team, wins: 12, losses: 5, ties: 0, pointsFor: 400, pointsAgainst: 300, divisionRank: 1, playoffSeed: 2, playoffWins: 3 }] };
    const kept = readSave(onDisk(makeSave({ league, calendar: half.calendar, season: half.state, createdBy: "test", storylines: [storyline], seasons: [record] }))).save;
    expect(kept.world.narrativeState).toEqual({ storylines: [storyline] });
    expect(kept.history.seasons).toEqual([record]);
    const none = saveOf(half);
    expect(none.world.narrativeState).toBeNull();
    expect(none.history.seasons).toEqual([]);
  });

  it("records what played the games when told (E1), and reads saves without it", () => {
    const s = makeSave({ league, calendar: half.calendar, season: half.state, createdBy: "test", playedWith: { caller: "v5" } });
    expect(readSave(onDisk(s)).save.playedWith).toEqual({ caller: "v5" });
    expect(readSave(onDisk(saveOf(half))).save.playedWith).toBeUndefined();
  });

  it("carries the engine rules name when told (ADR-089 P1), and a save without one loads with it absent, read as legacy", () => {
    // A non-legacy rules name carries its overlay digest after "@" (ADR-089 K18); the file keeps it as given.
    const pocket = makeSave({ league, calendar: half.calendar, season: half.state, createdBy: "test", playedWith: { caller: "v7", engineRules: "pocket-1.s1@fnv1a:0123abcd" } });
    expect(readSave(onDisk(pocket)).save.playedWith).toEqual({ caller: "v7", engineRules: "pocket-1.s1@fnv1a:0123abcd" });
    // A legacy save (and every save made before P1) names only its caller: the field stays absent,
    // which the season command reads as `legacy`, and the file has no rules key at all.
    const legacy = makeSave({ league, calendar: half.calendar, season: half.state, createdBy: "test", playedWith: { caller: "v7" } });
    const loaded = readSave(onDisk(legacy)).save.playedWith!;
    expect(loaded).toEqual({ caller: "v7" });
    expect("engineRules" in loaded).toBe(false);
    expect(onDisk(legacy)).not.toContain("engineRules");
  });

  it("carries the rostered players when given them (ADR-079), and refuses rosters without them", () => {
    const team = league.teams[0]!;
    const pid = "p:T01:QB0" as never;
    const player = {
      bio: { id: pid, displayName: "Test Player", position: "QB", age: 25, heightIn: 75, weightLb: 220, draft: "UDFA" },
      attributes: { kind: "true", values: { accuracy: 70 }, traits: new Set<string>() },
      condition: { stamina: 100, morale: 0 },
      personality: { needs: {}, type: "quiet" },
      teamId: team.id,
    } as const;
    const rostered = { ...league, teams: league.teams.map((t, i) => (i === 0 ? { ...t, roster: [pid], depthChart: { QB: [pid] } } : t)) };
    const s = makeSave({ league: rostered, calendar: half.calendar, season: half.state, createdBy: "test", players: [player as never] });
    const text = JSON.stringify(s, (_k, v) => (v instanceof Set ? [...v] : v), 2);
    const loaded = readSave(text);
    expect(loaded.save.world.players.map((p) => String(p.bio.id))).toEqual(["p:T01:QB0"]);
    expect(loaded.league.teams[0]!.roster).toEqual([pid]);
    expect(() => makeSave({ league: rostered, calendar: half.calendar, season: half.state, createdBy: "test" })).toThrow(/not in the save/);
  });

  it("a save is plain data: the same season saves to the same text", () => {
    expect(onDisk(saveOf(half))).toBe(onDisk(saveOf(runSeason({ ...base, stopAfter: week9 }))));
  });

  const broken: [string, () => unknown, RegExp][] = [
    ["not JSON", () => "{ nope", /not valid JSON/],
    ["not a save", () => ({ hello: 1 }), /not a save file/],
    ["a newer format", () => edited((s) => { s.formatVersion = SAVE_FORMAT_VERSION + 1; }), /newer version/],
    ["a newer ratings list", () => edited((s) => { s.registrySchemaVersion = 99; }), /ratings list is version 99/],
    ["a bad date", () => edited((s) => { s.calendar = { ...s.calendar, week: 40 }; }), /not a real league date/],
    ["a missing team", () => edited((s) => { s.world.teams.pop(); s.leagueRules.teamCount = 31; }), /team that does not exist/],
    ["a team in two divisions", () => edited((s) => { s.world.league.divisions[1]!.teams[0] = s.world.league.divisions[0]!.teams[0]!; }), /two divisions/],
    ["a changed score", () => edited((s) => { s.world.season!.results[0]!.homeScore += 3; }), /standings don't match/],
    ["a missing result", () => edited((s) => { s.world.season!.results.splice(5, 1); }), /missing the result/],
    ["a result after its date", () => edited((s) => { s.calendar = { season: 2027, phase: "REGULAR_SEASON", week: 4, day: 7 }; }), /did not reach/],
    ["another seed", () => edited((s) => { s.worldSeed = "world-2"; }), /another league's dice/],
    ["a roster player who isn't there", () => edited((s) => { s.world.teams[0]!.roster.push("P-ghost" as never); }), /not in the save/],
    ["a damaged played-with note", () => edited((s) => { (s as { playedWith?: unknown }).playedWith = { caller: 5 }; }), /what played the games is damaged/],
    ["a damaged engine rules name (ADR-089 P1)", () => edited((s) => { (s as { playedWith?: unknown }).playedWith = { caller: "v5", engineRules: 5 }; }), /what played the games is damaged/],
    ["an empty engine rules name (ADR-089 P1)", () => edited((s) => { (s as { playedWith?: unknown }).playedWith = { caller: "v5", engineRules: "" }; }), /what played the games is damaged/],
    ["edited standings", () => edited((s) => { s.world.season!.standings[0]!.overall.wins += 1; }), /standings don't match/],
  ];
  it.each(broken)("refuses %s with a plain reason", (_, file, why) => {
    expect(() => readSave(file())).toThrow(SaveError);
    expect(() => readSave(file())).toThrow(why);
  });
});

describe("saves keep the coaching staff (ADR-080, ADR-084)", () => {
  const built = buildStaff(league, { firstSeason: 2027, historySeasons: 5 });
  const views = seatRelationships(built.world);
  const staff = { world: built.world, relationships: views };
  const staffSave = (run: typeof half, s: typeof staff = staff) =>
    makeSave({ league, calendar: run.calendar, season: run.state, createdBy: "test", staff: s });
  const editedStaff = (f: (s: SaveFile) => void): SaveFile => { const s = JSON.parse(onDisk(staffSave(half))) as SaveFile; f(s); return s; };

  it("keeps every coach, their contracts, each team's staff and the views, and hands back the same world", () => {
    const s = staffSave(half);
    expect(s.world.staff).toHaveLength(built.world.staff.length);
    expect(s.world.staffContracts).toHaveLength(built.world.contracts.length);
    expect(s.world.relationships).toHaveLength(views.length);
    const loaded = readSave(onDisk(s));
    expect(loaded.staff!.world).toEqual(built.world);
    expect(loaded.staff!.relationships).toEqual(views);
  });

  it("saved at week 9 and carried on, gives the straight season, and the same offseason after it", () => {
    const loaded = readSave(onDisk(staffSave(half)));
    const rest = runSeason({ league: loaded.league, season: 2027, seed: loaded.save.worldSeed, rules: loaded.rules, resolve: fake, resumeFrom: loaded.save.world.season! });
    expect(JSON.stringify(rest.state)).toBe(JSON.stringify(straight.state));
    const offseason = (w: typeof built.world, v: typeof views) =>
      runStaffOffseason({ world: w, results: summariseSeason(straight.state), seed: league.seed, relationships: { views: v } });
    expect(JSON.stringify(offseason(loaded.staff!.world, loaded.staff!.relationships!))).toBe(JSON.stringify(offseason(built.world, views)));
  });

  it("reads a save made after the carousel, with the staffs set for next season", () => {
    const after = runStaffOffseason({ world: built.world, results: summariseSeason(straight.state), seed: league.seed, relationships: { views } });
    const loaded = readSave(onDisk(staffSave(straight, { world: after.world, relationships: after.relationships! })));
    expect(loaded.staff!.world.season).toBe(2028);
    expect(loaded.staff!.world).toEqual(after.world);
  });

  it("keeps coaches without their views, and older saves without coaches load with none", () => {
    const loaded = readSave(onDisk(staffSave(half, { world: built.world } as typeof staff)));
    expect(loaded.staff!.relationships).toBeUndefined();
    expect(readSave(onDisk(saveOf(half))).staff).toBeUndefined();
  });

  const brokenStaff: [string, () => unknown, RegExp][] = [
    ["a coach twice", () => editedStaff((s) => { s.world.staff.push(s.world.staff[0]!); }), /appears twice/],
    ["a staff list naming a missing coach", () => editedStaff((s) => { s.world.teams[0]!.staff.push("S-ghost" as never); }), /not in the save/],
    ["a seated coach missing from his staff list", () => editedStaff((s) => { s.world.teams[0]!.staff.pop(); }), /whose staff list doesn't have him/],
    ["a contract for a missing coach", () => editedStaff((s) => { s.world.staffContracts![0]!.staff = "S-ghost" as never; }), /contract is for a coach who is not in the save/],
    ["coaches without contracts", () => editedStaff((s) => { delete s.world.staffContracts; }), /no contracts list/],
    ["a view lost", () => editedStaff((s) => { s.world.relationships!.pop(); }), /views don't match/],
    ["coaches from another year", () => editedStaff((s) => { s.calendar = { ...s.calendar, season: 2030 }; s.world.season!.season = 2030; }), /set for 2027/],
  ];
  it.each(brokenStaff)("refuses %s with a plain reason", (_, file, why) => {
    expect(() => readSave(file())).toThrow(SaveError);
    expect(() => readSave(file())).toThrow(why);
  });
});

describe("a save knows whose team it is (ADR-098 H4)", () => {
  const built = buildStaff(league, { firstSeason: 2027, historySeasons: 2 });
  const team = league.teams[0]!.id;
  const campaign: NonNullable<SaveFile["campaign"]> = {
    mode: "HEAD_COACH", team, coachName: "Test Coach", seats: ["COACH", "GM"], duties: [], unlocked: [], flags: {},
  };
  const rookie = { ...campaign, mode: "TRAINING" as const };
  const people: LeaguePeople = {
    teams: league.teams, players: [], picks: [], classes: [], freeAgents: [],
    staff: built.world.staff, coaching: { world: built.world },
  };
  const walk = { ...base, people, coaching: { context: { userTeam: team } }, through: "YEAR" as const };
  // Early enough that no president has fired anyone yet.
  const part = runSeason({ ...walk, stopAfter: { season: 2027, phase: "REGULAR_SEASON", week: 3, day: 7 } });
  const save = (c?: typeof campaign) => makeSave({
    league, calendar: part.calendar, season: part.state, createdBy: "test",
    staff: part.people!.coaching!, ...(c ? { campaign: c } : {}),
  });

  it("keeps the campaign, and carried on gives the straight season", () => {
    const whole = runSeason(walk);
    expect(part.events.map((e) => e.event.type)).not.toContain("STAFF_DEPARTED");
    const loaded = readSave(onDisk(save(campaign)));
    expect(loaded.save.campaign).toEqual(campaign);
    const { world, relationships } = loaded.staff!;
    const rest = runSeason({
      ...walk, league: loaded.league, seed: loaded.save.worldSeed, rules: loaded.rules,
      people: { ...people, teams: loaded.league.teams, staff: world.staff, coaching: { world, relationships: relationships! } },
      resumeFrom: loaded.save.world.season!, stepsDoneThrough: loaded.save.calendar,
    });
    expect(rest.state).toEqual(whole.state);
    expect(rest.people!.coaching).toEqual(whole.people!.coaching);
  });

  it("refuses the player's views with a rookie-season campaign, or with none", () => {
    const s = save(campaign);
    expect(() => readSave({ ...s, campaign: rookie })).toThrow(/views don't match/);
    expect(() => readSave({ ...s, campaign: { ...campaign, mode: "TRAINING_OPEN" } })).toThrow(/views don't match/);
    expect(() => save(rookie)).toThrow(/views don't match/);
    expect(() => save()).toThrow(/views don't match/);
  });

  it("loads a rookie-season save with ordinary views", () => {
    const s = makeSave({
      league, calendar: half.calendar, season: half.state, createdBy: "test", campaign: rookie,
      staff: { world: built.world, relationships: seatRelationships(built.world) },
    });
    expect(readSave(onDisk(s)).save.campaign).toEqual(rookie);
  });

  it("loads a campaign with no views", () => {
    const s = makeSave({ league, calendar: half.calendar, season: half.state, createdBy: "test", campaign, staff: { world: built.world } });
    expect(readSave(onDisk(s)).staff!.relationships).toBeUndefined();
    expect(readSave(onDisk({ ...saveOf(half), campaign })).save.campaign).toEqual(campaign);
  });

  it("refuses a campaign for a team that does not exist", () => {
    expect(() => readSave({ ...saveOf(half), campaign: { ...campaign, team: "T-ghost" as never } })).toThrow(SaveError);
    expect(() => readSave({ ...saveOf(half), campaign: { ...campaign, team: "T-ghost" as never } })).toThrow(/team that does not exist \(T-ghost\)/);
  });
});

describe("a save made after a midseason firing (ADR-094 Q13 a)", () => {
  // A league whose presidents fire in the season's first weeks.
  const league = buildLeague("staff-walk");
  const built = buildStaff(league, { firstSeason: 2027, historySeasons: 6 });
  const people: LeaguePeople = {
    teams: league.teams, players: [], picks: [], classes: [], freeAgents: [],
    staff: built.world.staff, coaching: { world: built.world },
  };
  const walk = { ...base, league, seed: league.seed, people, coaching: {}, through: "YEAR" as const };
  const whole = runSeason(walk);
  const saveAt = (run: typeof whole) => makeSave({
    league, calendar: run.calendar, season: run.state, createdBy: "test", staff: run.people!.coaching!,
  });
  const midseasonFirings = (run: typeof whole) =>
    run.events.filter((e) => e.event.type === "STAFF_DEPARTED" && e.at.phase === "REGULAR_SEASON");

  it("reads the staffs' season as the save's own, and carried on gives the straight season", () => {
    const fired = midseasonFirings(whole)[0]!;
    const stop: CalendarStamp = { ...fired.at, week: fired.at.week + 1 };
    const part = runSeason({ ...walk, stopAfter: stop });
    expect(midseasonFirings(part).length).toBeGreaterThan(0);
    const loaded = readSave(onDisk(saveAt(part)));
    const { world, relationships } = loaded.staff!;
    expect(world.season).toBe(2027);
    expect(world).toEqual(part.people!.coaching!.world);
    const rest = runSeason({
      ...walk, league: loaded.league, seed: loaded.save.worldSeed, rules: loaded.rules,
      people: { ...people, teams: loaded.league.teams, staff: world.staff, coaching: { world, relationships: relationships! } },
      resumeFrom: loaded.save.world.season!, stepsDoneThrough: loaded.save.calendar,
    });
    expect(rest.state).toEqual(whole.state);
    // Not `seq`: the resumed run does not send the steps' events from before the stop again.
    const afterStop = (run: typeof whole) =>
      run.events.filter((e) => compareStamps(e.at, stop) > 0).map((e) => ({ at: e.at, event: e.event }));
    expect(afterStop(rest)).toEqual(afterStop(whole));
    expect(rest.people!.coaching).toEqual(whole.people!.coaching);
  });

  it("still reads as the next season once the carousel has run", () => {
    expect(midseasonFirings(whole).length).toBeGreaterThan(0);
    expect(readSave(onDisk(saveAt(whole))).staff!.world.season).toBe(2028);
  });
});

describe("saves keep the staff meetings (ADR-081 G2)", () => {
  const built = buildStaff(league, { firstSeason: 2027, historySeasons: 2 });
  const team = league.teams[0]!;
  const speaker = built.world.staff.find((x) => x.teamId === team.id)!.id;
  const meeting: StaffMeeting = {
    team: team.id, season: 2027, at: { season: 2027, phase: "REGULAR_SEASON", week: 9, day: 7 },
    takes: [{ speaker, claim: { point: "LUCK", verdict: "EVEN" }, grade: "CLOSE", certainty: 60, volunteered: true }], clashes: [],
  };
  const withMeeting = (m: StaffMeeting) => JSON.parse(onDisk({
    ...makeSave({ league, calendar: half.calendar, season: half.state, createdBy: "test", staff: { world: built.world } }),
  })) as SaveFile;

  it("keeps each team's last meeting", () => {
    const s = makeSave({ league, calendar: half.calendar, season: half.state, createdBy: "test", staff: { world: built.world }, meetings: [meeting] });
    expect(readSave(onDisk(s)).save.world.meetings).toEqual([meeting]);
  });

  it("refuses a meeting that quotes someone not in the save", () => {
    const s = withMeeting(meeting);
    s.world.meetings = [{ ...meeting, takes: [{ ...meeting.takes[0]!, speaker: "S-ghost" as never }] }];
    expect(() => readSave(s)).toThrow(/quotes someone who is not in the save/);
  });
});

