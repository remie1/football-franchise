/**
 * ADR-098 step S1: the host plays a season a week at a time, the same games the season command's
 * one run gives for the same seed (Iron Rule 4), and carries on from its own save.
 */
import { describe, expect, it } from "vitest";
import { compareStamps, DEFAULT_LEAGUE_RULES, type CalendarStamp, type GameId, type HostCommand, type SaveFile, type SeasonWeek, type TeamId, type WeekView } from "@ff/contracts";
import { DEFAULT_CALLER_VERSION, officiatingFor, runRealSeason, seasonAging, seasonPlayers, seasonToPlay } from "@ff/calibration/host";
import { buildLeague, buildStaff, makeSave } from "@ff/franchise";
import { createHost, nextStop, startingDuties, type Host } from "../src/index.js";
import { depthChartView, rosterView } from "../src/team.js";
import { hubView, scheduleView, weekView } from "../src/views.js";
import { expectNoRatings, franchise, loadedWith, look, ok, play, saveOf, SEED, team, textOf } from "./play.js";

describe("the game host plays a season (ADR-098 S1)", () => {
  // Played once and shared: a week costs about four seconds.
  const host = play(3);
  const save = saveOf(host);

  it("week by week gives the same season as one run of the season command to the same day, its men's injuries and growth too", () => {
    const season = seasonToPlay({ rosters: "generated" });
    const league = buildLeague(SEED);
    const on = { development: true, injuries: true };
    const { run } = runRealSeason({
      seed: SEED, season, callerVersion: DEFAULT_CALLER_VERSION, rosters: "generated", league,
      officiating: officiatingFor(undefined)!, stopAfter: { season, phase: "REGULAR_SEASON", week: 3, day: 7 },
      players: seasonPlayers({ loaded: false, ...on, aging: seasonAging({}, { load: false, ...on }) })!,
      coaching: { world: buildStaff(league, { firstSeason: season, lineups: true }).world }, userTeam: team,
    });
    const texts = (list: readonly unknown[]): string[] => list.map((x) => JSON.stringify(x, (_k, v: unknown) => (v instanceof Set ? [...v] : v)));
    expect(save.calendar).toEqual(run.calendar);
    expect(save.world.season!.results).toEqual(JSON.parse(JSON.stringify(run.state.results)));
    expect(save.world.season!.results.length).toBeGreaterThan(40);
    // Everything about the men but the numbers on their shirts, which the host hands out.
    const { players, teams, coaching } = run.people!;
    const theirs = texts(players);
    const mine = texts(save.world.players.map(({ bio: { number: _, ...bio }, ...p }) => ({ bio, ...p })));
    expect(save.world.players.filter((_, i) => mine[i] !== theirs[i]).map((p) => p.bio.id)).toEqual([]);
    expect(mine).toHaveLength(theirs.length);
    expect(save.world.players.filter((p) => p.condition.injury !== undefined).length).toBeGreaterThan(50);
    expect(save.world.teams.map((t) => [t.roster, t.depthChart])).toEqual(JSON.parse(JSON.stringify(teams.map((t) => [t.roster, t.depthChart]))));
    expect(texts(save.world.staff)).toEqual(texts(coaching!.world.staff));
  }, 120_000);

  it("the same seed and the same commands give the same save, byte for byte, saved and loaded on the way or not", () => {
    const loaded = loadedWith(textOf(play(1)));
    for (let i = 0; i < 2; i++) ok(loaded.handle({ kind: "ADVANCE" }));
    expect(textOf(loaded) === textOf(host)).toBe(true);
  }, 120_000);

  it("on the first day the schedule, the squad and the depth chart are there, and nothing is played", () => {
    const h = play(0);
    const first = saveOf(h);
    expect(first.calendar).toMatchObject({ phase: "PRESEASON", week: 1, day: 1 });
    expect(first.world.season!.results).toEqual([]);
    const s = h.handle({ kind: "VIEW", window: "SCHEDULE" });
    if (s.kind !== "VIEW" || s.view.window !== "SCHEDULE") throw new Error(JSON.stringify(s));
    expect(s.view.view.games).toHaveLength(17);
    expect(s.view.view.games.every((g) => g.result === undefined)).toBe(true);
    const hub = h.handle({ kind: "VIEW", window: "HUB" });
    if (hub.kind !== "VIEW" || hub.view.window !== "HUB") throw new Error(JSON.stringify(hub));
    expect(hub.view.view.nextGame).toEqual(s.view.view.games[0]);
    expect(hub.view.view.lastGame).toBeUndefined();
    const roster = h.handle({ kind: "VIEW", window: "ROSTER" });
    if (roster.kind !== "VIEW" || roster.view.window !== "ROSTER") throw new Error("no roster");
    expect(roster.view.view.players.length).toBeGreaterThanOrEqual(45);
    const depth = h.handle({ kind: "VIEW", window: "DEPTH_CHART" });
    if (depth.kind !== "VIEW" || depth.view.window !== "DEPTH_CHART") throw new Error("no depth chart");
    expect(depth.view.view.positions.find((p) => p.position === "QB")?.players.length).toBeGreaterThan(0);
    // The season it opens is the one the later weeks carry on.
    expect(first.world.season!.schedule).toEqual(save.world.season!.schedule);
  }, 60_000);

  it("every team a view names has its colors and its mark (ADR-099 D3)", () => {
    const label = { colors: { primary: expect.stringMatching(/^#[0-9a-f]{6}$/), secondary: expect.stringMatching(/^#[0-9a-f]{6}$/) }, mark: expect.stringMatching(/^[a-z0-9-]+\.png$/) };
    const list = createHost().handle({ kind: "LIST_TEAMS", seed: SEED });
    if (list.kind !== "TEAMS") throw new Error(JSON.stringify(list));
    for (const t of list.teams) expect(t).toMatchObject(label);
    const s = host.handle({ kind: "VIEW", window: "SCHEDULE" });
    if (s.kind !== "VIEW" || s.view.window !== "SCHEDULE") throw new Error(JSON.stringify(s));
    expect(s.view.view.team).toMatchObject(label);
    for (const g of s.view.view.games) expect(g.opponent).toMatchObject(label);
    const table = host.handle({ kind: "VIEW", window: "STANDINGS" });
    if (table.kind !== "VIEW" || table.view.window !== "STANDINGS") throw new Error(JSON.stringify(table));
    for (const d of table.view.view.divisions) for (const r of d.rows) expect(r.team).toMatchObject(label);
  });

  it("the save keeps the coach and his duties (H4)", () => {
    expect(save.campaign).toMatchObject({ mode: "HEAD_COACH", team, coachName: "Pat Doe", seats: ["COACH", "GM"] });
    expect(save.playedWith?.caller).toBe(DEFAULT_CALLER_VERSION);
  });

  it("the hub shows your record and next game, matching the schedule", () => {
    const r = host.handle({ kind: "VIEW", window: "HUB" });
    if (r.kind !== "VIEW" || r.view.window !== "HUB") throw new Error(JSON.stringify(r));
    const s = host.handle({ kind: "VIEW", window: "SCHEDULE" });
    if (s.kind !== "VIEW" || s.view.window !== "SCHEDULE") throw new Error(JSON.stringify(s));
    const played = s.view.view.games.filter((g) => g.result !== undefined);
    const wins = played.filter((g) => g.result!.outcome === "WIN").length;
    expect(r.view.view.record.wins).toBe(wins);
    expect(r.view.view.record.wins + r.view.view.record.losses + r.view.view.record.ties).toBe(played.length);
    expect(r.view.view.nextGame?.game).toBe(s.view.view.games.find((g) => g.result === undefined)?.game);
    expect(r.view.view.you.team.team).toBe(team);
  });

  it("the standings hold every team once, each division ranked", () => {
    const r = host.handle({ kind: "VIEW", window: "STANDINGS" });
    if (r.kind !== "VIEW" || r.view.window !== "STANDINGS") throw new Error(JSON.stringify(r));
    const teams = r.view.view.divisions.flatMap((d) => d.rows.map((x) => x.team.team));
    expect(new Set(teams).size).toBe(32);
    for (const d of r.view.view.divisions) expect(d.rows.map((x) => x.rank)).toEqual([1, 2, 3, 4]);
  });

  it("shows any team's schedule, roster and depth chart as they show when it is yours (H6)", () => {
    const other = save.world.teams.find((t) => t.id !== team)!.id;
    const theirs: SaveFile = { ...save, campaign: { ...save.campaign!, team: other } };
    const shown = { SCHEDULE: scheduleView(theirs), ROSTER: rosterView(theirs) };
    for (const window of ["SCHEDULE", "ROSTER"] as const) {
      const seen = look(host, window, { team: other });
      expect(seen.team.team).toBe(other);
      expect(seen).toEqual(shown[window]);
      expect(look(host, window, { team })).toEqual(look(host, window));
    }
    // Yours may be changed; nobody else's can be, whoever holds the duty, and nobody tells you what their coaches make of them.
    const chart = look(host, "DEPTH_CHART", { team: other });
    const { orders, ...rest } = depthChartView(theirs);
    expect(orders).toBeDefined();
    expect(chart).toEqual({ ...rest, editable: false });
    expect(look(host, "DEPTH_CHART").editable).toBe(true);
    const nobody = { kind: "ERROR", message: "There is no team T99 in this league." };
    for (const window of ["SCHEDULE", "ROSTER", "DEPTH_CHART"] as const) expect(host.handle({ kind: "VIEW", window, team: "T99" as TeamId })).toEqual(nobody);
  });

  it("shows every week around the league: each team once, playing or off, with the season's own scores (H7)", () => {
    const now = look(host, "WEEK");
    expect(now.week).toEqual({ kind: "REGULAR", week: 4 });
    expect(now.weeks).toEqual(Array.from({ length: 18 }, (_, i) => ({ kind: "REGULAR", week: i + 1 })));
    const results = new Map(save.world.season!.results.map((r) => [r.gameId, r]));
    let games = 0;
    for (const week of now.weeks) {
      const w = look(host, "WEEK", { week });
      expect(w.week).toEqual(week);
      expect(w.weeks).toEqual(now.weeks);
      const all = [...w.games.flatMap((g) => [g.away.team, g.home.team]), ...w.off.map((t) => t.team)];
      expect(all).toHaveLength(32);
      expect(new Set(all).size).toBe(32);
      expect(w.off.map((t) => t.team).sort()).toEqual(save.world.season!.schedule.byes.filter((b) => b.week === week.week).map((b) => b.team).sort());
      expect(w.out).toEqual([]);
      for (const g of w.games) {
        games++;
        const r = results.get(g.game);
        expect(g.result === undefined, `week ${week.week}`).toBe(week.week > 3);
        if (r === undefined) continue;
        expect(g.result).toMatchObject({ away: r.awayScore, home: r.homeScore });
        expect(g.result!.winner).toBe(r.homeScore === r.awayScore ? undefined : r.homeScore > r.awayScore ? g.home.team : g.away.team);
      }
    }
    expect(games).toBe(272);
    for (const week of [{ kind: "REGULAR", week: 19 }, { kind: "WILD_CARD", week: 1 }] as SeasonWeek[]) {
      expect(host.handle({ kind: "VIEW", window: "WEEK", week })).toEqual({ kind: "ERROR", message: "There are no games in that week." });
    }
    const bare = structuredClone(save);
    bare.world.season = null;
    delete bare.world.officiating;
    const early = loadedWith(bare);
    expect(early.handle({ kind: "VIEW", window: "WEEK" })).toEqual({ kind: "ERROR", message: "No season is laid out yet." });
  });

  it("calls a level game a tie, with no winner (H7)", () => {
    const level = structuredClone(save);
    const one = level.world.season!.results[0]!;
    one.awayScore = one.homeScore;
    const w = weekView(level, { kind: "REGULAR", week: 1 })!;
    expect(w.games.find((g) => g.game === one.gameId)!.result).toEqual({ away: one.homeScore, home: one.homeScore });
  });

  it("has no playoffs before the field is set (H8)", () => {
    const { conferences, rounds, champion } = look(host, "PLAYOFFS");
    expect(conferences.map((c) => c.name)).toEqual(save.world.league.conferences.map((c) => c.name));
    expect(conferences.every((c) => c.seeds.length === 0)).toBe(true);
    expect([rounds, champion]).toEqual([[], undefined]);
    expect(look(host, "HUB").playoffs).toBeUndefined();
  });

  /**
   * The same league at the end of week 17: weeks 4 to 17 get made-up scores, so that no test has to play them, and no
   * crews. It is a franchise begun before men grew and got hurt (ADR-109 D4), which goes on without.
   */
  function beforeTheLastWeek(): Host {
    const known = save.world.season!;
    const one = known.results[0]!;
    const madeUp = known.schedule.games.filter((g) => g.at.week > 3 && g.at.week < 18).map((g, i) => ({
      gameId: g.gameId, home: g.home, away: g.away, homeScore: 10 + ((i * 7) % 23), awayScore: 10 + ((i * 11) % 19), reason: "REGULATION" as const,
      seed: one.seed.replace(String(one.gameId), String(g.gameId)),
    }));
    const { league, rated, run } = runRealSeason({
      seed: SEED, season: known.season, callerVersion: DEFAULT_CALLER_VERSION, rosters: "generated", league: buildLeague(SEED),
      resumeFrom: { ...known, results: [...known.results, ...madeUp] }, stopAfter: { season: known.season, phase: "REGULAR_SEASON", week: 17, day: 7 },
    });
    return loadedWith(makeSave({
      league, calendar: run.calendar, season: run.state, createdBy: "an older game host", rules: DEFAULT_LEAGUE_RULES, playedWith: save.playedWith!,
      players: rated!.league.players, staff: { world: buildStaff(league, { firstSeason: known.season }).world }, campaign: save.campaign!,
    }));
  }

  /** And on the morning after its last week, which is played once. */
  let set: string | undefined;
  function afterTheLastWeek(): Host {
    if (set === undefined) {
      const h = beforeTheLastWeek();
      ok(h.handle({ kind: "ADVANCE" }));
      set = textOf(h);
    }
    return loadedWith(set);
  }

  it("after the last week every team knows whether it is in and whom it plays; a division winner without a game is a top seed", () => {
    const hubs = (of: SaveFile) => of.world.teams.map((t) => hubView({ ...of, campaign: { ...of.campaign!, team: t.id } }));
    const h = afterTheLastWeek();
    const set = saveOf(h);
    expect(set.calendar).toMatchObject({ phase: "PLAYOFFS", week: 1, day: 1 });
    expect(set.world.season!.results).toHaveLength(272);
    const { seeds } = set.world.season!.bracket!;
    const top = seeds.map((s) => s.teams[0]!);
    const playing = seeds.flatMap((s) => s.teams.slice(1));
    const winners = new Set(set.world.season!.standings.filter((r) => r.divisionRank === 1).map((r) => r.team));
    for (const hub of hubs(set)) {
      const { team } = hub.you.team;
      expect(hub.nextGame?.kind, String(team)).toBe(playing.includes(team) ? "WILD_CARD" : undefined);
      expect(winners.has(team) && hub.nextGame === undefined, String(team)).toBe(top.includes(team));
    }

    // The next Advance plays that round, and then the top seeds know whom they play too.
    ok(h.handle({ kind: "ADVANCE" }));
    const after = saveOf(h);
    expect(after.calendar).toMatchObject({ phase: "PLAYOFFS", week: 1, day: 7 });
    for (const hub of hubs(after).filter((x) => top.includes(x.you.team.team))) expect(hub.nextGame).toMatchObject({ kind: "DIVISIONAL", home: true });
  }, 60_000);

  it("a paper that came out before a game knows no score of it, and still knows none once it is played (ADR-111 H14)", () => {
    const h = afterTheLastWeek();
    const played = new Set(saveOf(h).world.season!.results.map((r) => r.gameId));
    const { editions } = look(h, "NEWS");
    // The playoff field, set the morning after, is in the last week's paper, which stays that week's.
    expect(editions.map((e) => [e.label, e.at.phase, e.at.week, e.at.day])).toEqual(Array.from({ length: 18 }, (_, i) => [`Week ${18 - i}`, "REGULAR_SEASON", 18 - i, 7]));
    expect(editions[0]!.pages).toHaveLength(2);
    let ahead = 0;
    for (const edition of editions) {
      for (const game of edition.pages.flatMap((p) => p.stories).flatMap((s) => s.games)) {
        expect(played.has(game.game)).toBe(true);
        const told = compareStamps(game.at, edition.at) <= 0;
        if (!told) ahead++;
        expect(game.result !== undefined, `${edition.label}: ${String(game.game)}`).toBe(told);
      }
    }
    expect(ahead).toBeGreaterThan(0);
  }, 60_000);

  it("follows the playoffs to the champion: the seeds, every round, who is off and who is out (H7, H8)", () => {
    const h = afterTheLastWeek();
    const places = (): Record<string, number> => {
      const of = saveOf(h);
      const counts: Record<string, number> = {};
      for (const t of of.world.teams) {
        const p = hubView({ ...of, campaign: { ...of.campaign!, team: t.id } }).playoffs!;
        counts[p] = (counts[p] ?? 0) + 1;
      }
      return counts;
    };
    const { conferences } = look(h, "PLAYOFFS");
    const { seeds } = saveOf(h).world.season!.bracket!;
    expect(conferences.map((c) => c.seeds.map((s) => s.team.team))).toEqual(seeds.map((s) => s.teams));
    for (const c of conferences) {
      expect(c.seeds.map((s) => [s.seed, s.firstRoundOff, s.out])).toEqual([1, 2, 3, 4, 5, 6, 7].map((n) => [n, n === 1, false]));
    }
    expect(places()).toEqual({ IN: 12, FIRST_ROUND_OFF: 2, OUT: 18 });

    // Round by round: the games, the teams still in when it begins, and those out when it is over.
    const ROUNDS = [["WILD_CARD", 1, 6, 2, 18], ["DIVISIONAL", 2, 4, 0, 24], ["CONFERENCE_FINAL", 3, 2, 0, 28], ["CHAMPIONSHIP", 5, 1, 0, 30]] as const;
    const asPlayed: WeekView[] = [];
    for (const [kind, week, games, off, out] of ROUNDS) {
      const before = look(h, "WEEK");
      expect(before.week).toEqual({ kind, week });
      expect([before.games.length, before.off.length, before.out.length], kind).toEqual([games, off, out]);
      expect(before.games.every((g) => g.result === undefined && g.neutral === (kind === "CHAMPIONSHIP"))).toBe(true);
      const { rounds } = look(h, "PLAYOFFS");
      expect(rounds.at(-1)).toEqual({ week: { kind, week }, games: before.games });
      if (kind === "CHAMPIONSHIP") {
        ok(h.handle({ kind: "ADVANCE" }));   // the week off before it changes nothing
        expect(look(h, "WEEK")).toEqual(before);
        expect(places()).toEqual({ IN: 2, OUT: 30 });
      }
      ok(h.handle({ kind: "ADVANCE" }));
      const after = look(h, "WEEK", { week: { kind, week } });
      asPlayed.push(after);
      expect([after.off, after.out.length], kind).toEqual([before.off, out + games]);
      const losers = after.games.map((g) => (g.result!.winner === g.home.team ? g.away.team : g.home.team));
      expect(losers.every((t) => after.out.includes(t) && !before.out.includes(t))).toBe(true);
      expect(places(), kind).toEqual({ IN: 32 - out - games, OUT: out + games });   // nobody has the first round off any more
      expect(look(h, "PLAYOFFS").conferences.flatMap((c) => c.seeds).filter((s) => s.out)).toHaveLength(out + games - 18);
    }
    const { champion } = look(h, "PLAYOFFS");
    const last = look(h, "WEEK");
    expect(last.week).toEqual({ kind: "CHAMPIONSHIP", week: 5 });
    expect(last.games[0]!.result!.winner).toBe(champion!.team);
    expect(last.weeks).toHaveLength(22);

    // An earlier week shows as it stood then: nobody is out in the regular season, and no loser before its last game.
    expect(look(h, "WEEK", { week: { kind: "REGULAR", week: 18 } }).out).toEqual([]);
    for (const then of asPlayed) expect(look(h, "WEEK", { week: then.week })).toEqual({ ...then, weeks: last.weeks });
    expectNoRatings(h, [{ kind: "VIEW", window: "PLAYOFFS" }, ...last.weeks.slice(-5).map((week) => ({ kind: "VIEW", window: "WEEK", week }) as const)]);
  }, 120_000);

  it("shows the games you played since you sat down, your last one unless another is named (H9)", () => {
    const yours = look(host, "SCHEDULE").games.filter((g) => g.result !== undefined);
    const last = look(host, "GAME");
    expect(last.yours).toBe(team);
    expect(last.game.game).toBe(yours.at(-1)!.game);
    for (const row of yours) {
      const { game, plays, lines, men } = look(host, "GAME", { game: row.game });
      expect(game).toEqual(look(host, "WEEK", { week: { kind: row.kind, week: row.at.week } }).games.find((g) => g.game === row.game));
      const { away, home } = plays.at(-1)!.end.score;
      expect({ away, home }).toEqual({ away: game.result!.away, home: game.result!.home });
      const squads = new Set(men.map((m) => m.player));
      expect(lines.length > 20 && lines.every((l) => squads.has(l.player))).toBe(true);
    }
  });

  it("says why there is no film of a game (H9)", () => {
    const h = createHost();
    const why = (game?: string): string => {
      const r = h.handle({ kind: "VIEW", window: "GAME", ...(game === undefined ? {} : { game: game as GameId }) });
      return r.kind === "ERROR" ? r.message : "film";
    };
    ok(h.handle({ kind: "NEW_FRANCHISE", franchise }));
    const next = String(look(h, "HUB").nextGame!.game);
    expect([why(), why(next), why("no such game")]).toEqual(["You have not played a game yet.", "That game has not been played yet.", "There is film of your own games, and of the last one your next opponent played."]);
    ok(h.handle({ kind: "LOAD", saveText: JSON.stringify(save) }));
    expect([why(), why(next)]).toEqual(Array(2).fill("That game was played before you sat down today, and its film is not kept."));
  });

  it("no view carries a player rating (ADR-098 §4)", () => {
    const other = save.world.teams.find((t) => t.id !== team)!.id;
    const asked: HostCommand[] = [
      ...(["HUB", "SCHEDULE", "STANDINGS", "ROSTER", "DEPTH_CHART", "WEEK", "PLAYOFFS"] as const).map((window) => ({ kind: "VIEW", window }) as const),
      ...(["SCHEDULE", "ROSTER", "DEPTH_CHART"] as const).map((window) => ({ kind: "VIEW", window, team: other }) as const),
      { kind: "VIEW", window: "GAME" },
    ];
    expectNoRatings(host, asked);
    const roster = host.handle({ kind: "VIEW", window: "ROSTER" });
    if (roster.kind !== "VIEW" || roster.view.window !== "ROSTER") throw new Error("no roster");
    expect(roster.view.view.players.filter((p) => p.status === "ACTIVE").length).toBeGreaterThanOrEqual(45);
  });
});

describe("the host's plain answers", () => {
  it("lists a seed's 32 teams before any franchise exists (H5), the same each time", () => {
    const r = createHost().handle({ kind: "LIST_TEAMS", seed: SEED });
    if (r.kind !== "TEAMS") throw new Error(JSON.stringify(r));
    expect(r.teams).toHaveLength(32);
    expect(new Set(r.teams.map((t) => t.team)).size).toBe(32);
    expect(r.teams.map((t) => t.team)).toContain(team);
    expect(createHost().handle({ kind: "LIST_TEAMS", seed: SEED })).toEqual(r);
    expect(r.teams.every((t) => t.division !== "" && t.conference !== "")).toBe(true);
  });

  it("asks for a franchise before anything else", () => {
    expect(createHost().handle({ kind: "ADVANCE" })).toEqual({ kind: "ERROR", message: "Start a new franchise or load a save first." });
  });

  it("refuses a team the league does not have, a blank name, and a franchise without the coach's seat", () => {
    const h = createHost();
    expect(h.handle({ kind: "NEW_FRANCHISE", franchise: { ...franchise, team: "T99" as typeof team } }).kind).toBe("ERROR");
    expect(h.handle({ kind: "NEW_FRANCHISE", franchise: { ...franchise, coachName: " " } }).kind).toBe("ERROR");
    expect(h.handle({ kind: "NEW_FRANCHISE", franchise: { ...franchise, seats: ["GM"] } }).kind).toBe("ERROR");
  });

  it("refuses a save with no coach in it, and a file that is not a save", () => {
    const h = createHost();
    const bare = saveOf(play(0));
    delete bare.campaign;
    expect(h.handle({ kind: "LOAD", saveText: JSON.stringify(bare) }).kind).toBe("ERROR");
    expect(h.handle({ kind: "LOAD", saveText: "not json" }).kind).toBe("ERROR");
  });

  it("says calls and choices come later rather than ignoring them", () => {
    const h = play(0);
    expect(h.handle({ kind: "SET", choice: { kind: "DUTY", duty: "MEDIA", holder: "YOU" } }).kind).toBe("ERROR");
    expect(h.handle({ kind: "CALL", answer: { game: "G" as never, play: 1, kind: "OFFENSE", choice: "x" } }).kind).toBe("ERROR");
  });
});

describe("the calendar and the duties", () => {
  it("advances a week at a time; the last regular week runs on to the day the playoff field is set", () => {
    const on = (phase: CalendarStamp["phase"], week: number, day: number): CalendarStamp => ({ season: 2027, phase, week, day });
    expect(nextStop(on("PRESEASON", 1, 1), 18)).toEqual(on("REGULAR_SEASON", 1, 7));
    expect(nextStop(on("REGULAR_SEASON", 16, 7), 18)).toEqual(on("REGULAR_SEASON", 17, 7));
    expect(nextStop(on("REGULAR_SEASON", 17, 7), 18)).toEqual(on("PLAYOFFS", 1, 1));
    expect(nextStop(on("PLAYOFFS", 1, 1), 18)).toEqual(on("PLAYOFFS", 1, 7));
    expect(nextStop(on("PLAYOFFS", 1, 7), 18)).toEqual(on("PLAYOFFS", 2, 7));
  });

  it("the training season opens only play-calling in week 1 (Spec #13, ruled 2026-12-03); head coach opens all", () => {
    const training = startingDuties({ ...franchise, mode: "TRAINING" });
    expect(training.unlocked).toEqual(["PLAY_CALLING"]);
    expect(training.duties.every((d) => d.holder === "STAFF")).toBe(true);
    expect(startingDuties(franchise).duties.every((d) => d.holder === "YOU")).toBe(true);
    expect(startingDuties({ ...franchise, mode: "TRAINING_OPEN" }).unlocked).toHaveLength(9);
  });
});
