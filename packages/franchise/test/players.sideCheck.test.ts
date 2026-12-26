import { describe, it, expect } from "vitest";
import { DEFAULT_LEAGUE_RULES, gameId, type PlayerState, type Position, type SeasonState, type Team } from "@ff/contracts";
import { runSeason, type DayStep, type DayStepContext, type LeaguePeople } from "../src/index.js";
import { playerSteps, PLAYER_STEP_PREFIX } from "../src/players/steps.js";
import { SEASON, league, resolve, startingPeople } from "./playersWorld.js";

// ADR-086 §16: with the players' switches off, a team the offseason left unable to field a side
// still signs a man before its next game (the side check); a league where every team can play is unchanged.
// Amended 2026-12-19: the check runs on every day of a game week, so a man who leaves in the week (a
// trade) is replaced before the week's game; with either switch on, on the days between the weeks' last days.

const base = { league, season: SEASON, seed: league.seed, resolve, through: "YEAR" as const };
/** The lineup rule: a team needs a fit quarterback on its depth chart. */
const noQb = (t: Team, available: ReadonlySet<string>, players: ReadonlyMap<string, PlayerState>): Position | undefined =>
  (t.depthChart.QB ?? []).some((id) => available.has(String(id)) && players.get(String(id))!.bio.position === "QB") ? undefined : "QB";

/** The people with a team's quarterbacks let go to the street. */
function letQuarterbacksGo(people: LeaguePeople, team: Team["id"]): LeaguePeople {
  const qbs = new Set((people.teams.find((t) => t.id === team)!.depthChart.QB ?? []).map(String));
  return {
    ...people,
    teams: people.teams.map((t) => t.id !== team ? t
      : { ...t, roster: t.roster.filter((id) => !qbs.has(String(id))), depthChart: { ...t.depthChart, QB: [] } }),
    players: people.players.map((p) => {
      if (!qbs.has(String(p.bio.id))) return p;
      const { teamId: _t, ...rest } = p;
      return rest;
    }),
    freeAgents: [...people.freeAgents, ...qbs].map((id) => people.players.find((p) => String(p.bio.id) === String(id))!.bio.id),
  };
}

/** The starting league with the first team's quarterbacks let go to the street. */
function withoutQuarterbacks(): { people: LeaguePeople; team: Team } {
  const people = startingPeople();
  const team = people.teams[0]!;
  return { team, people: letQuarterbacksGo(people, team.id) };
}

describe("the side check with the players' switches off (ADR-086 §16)", () => {
  it("is the one step with both switches off when the runner brings its lineup rule, and none without it", () => {
    expect(playerSteps({ unfilled: noQb }).map((s) => s.id)).toEqual([`${PLAYER_STEP_PREFIX}side-check`]);
    expect(playerSteps({ development: false, injuries: false, unfilled: noQb })).toHaveLength(1);
    expect(playerSteps({ development: false, injuries: false })).toEqual([]);
  });

  it("comes last with either switch on when the runner brings its lineup rule, and not without it", () => {
    const ids = (config: Parameters<typeof playerSteps>[0]) => playerSteps(config).map((s) => s.id.slice(PLAYER_STEP_PREFIX.length));
    expect(ids({ injuries: true, unfilled: noQb })).toEqual(["orders", "week", "unsigned", "side-check"]);
    expect(ids({ development: true, retirement: "choice", unfilled: noQb })).toEqual(["orders", "week", "retire", "unsigned", "side-check"]);
    expect(ids({ injuries: true })).toEqual(["orders", "week", "unsigned"]);
  });

  it("changes nothing when every team can field a side", () => {
    const withRule = runSeason({ ...base, people: startingPeople(), players: { unfilled: noQb } });
    const without = runSeason({ ...base, people: startingPeople() });
    expect(JSON.stringify(withRule.events)).toBe(JSON.stringify(without.events));
    expect(JSON.stringify(withRule.people)).toBe(JSON.stringify(without.people));
  });

  it("has a team with no quarterback sign one off the street before its first game, and nobody else sign", () => {
    const { people, team } = withoutQuarterbacks();
    const run = runSeason({ ...base, people, players: { unfilled: noQb } });
    const signed = run.events.filter((e) => e.event.type === "CONTRACT_SIGNED");
    expect(signed).toHaveLength(1);
    const payload = signed[0]!.event.payload as { player: string; team: string; kind: string; years: number };
    expect(payload.team).toBe(team.id);
    expect(payload.kind).toBe("MINIMUM");
    expect(payload.years).toBe(1);
    // Before the team's first game: the last day of the week before it.
    const first = run.state.schedule.games.filter((g) => g.home === team.id || g.away === team.id)
      .sort((a, b) => a.at.week - b.at.week)[0]!;
    expect(signed[0]!.at.phase).toBe("PRESEASON");
    expect(signed[0]!.at.day).toBe(7);
    expect(first.at.phase).toBe("REGULAR_SEASON");
    // He is on the roster and the depth chart at quarterback, off the street.
    const after = run.people!.teams.find((t) => t.id === team.id)!;
    expect(after.roster.map(String)).toContain(String(payload.player));
    expect((after.depthChart.QB ?? []).map(String)).toEqual([String(payload.player)]);
    expect(run.people!.freeAgents.map(String)).not.toContain(String(payload.player));
    expect(run.people!.players.find((p) => String(p.bio.id) === String(payload.player))!.teamId).toBe(team.id);
  });

  it("keeps the 53: a team the signing puts over the limit lets its weakest man at its deepest spot go to the street", () => {
    const { people, team } = withoutQuarterbacks();
    // The team is at the limit once its quarterbacks are gone, so the one it signs puts it a man over.
    const limit = people.teams.find((t) => t.id === team.id)!.roster.length;
    const run = runSeason({ ...base, people, rules: { ...DEFAULT_LEAGUE_RULES, rosterLimit: limit }, players: { unfilled: noQb } });
    const signed = run.events.filter((e) => e.event.type === "CONTRACT_SIGNED");
    const released = run.events.filter((e) => e.event.type === "PLAYER_RELEASED");
    expect(signed).toHaveLength(1);
    expect(released).toHaveLength(1);
    expect(released[0]!.at).toEqual(signed[0]!.at);
    const out = released[0]!.event.payload as { player: string; team: string };
    const quarterback = (signed[0]!.event.payload as { player: string }).player;
    expect(out.team).toBe(team.id);
    expect(String(out.player)).not.toBe(String(quarterback));
    // Every spot but quarterback holds its wanted number, so the deepest is the biggest room (CB and WR, six
    // each; CB by name).
    const man = run.people!.players.find((p) => String(p.bio.id) === String(out.player))!;
    expect(man.bio.position).toBe("CB");
    expect(man.teamId).toBeUndefined();
    expect(run.people!.freeAgents.map(String)).toContain(String(out.player));
    const after = run.people!.teams.find((t) => t.id === team.id)!;
    expect(after.roster).toHaveLength(limit);
    expect(after.roster.map(String)).not.toContain(String(out.player));
    expect((after.depthChart.CB ?? []).map(String)).not.toContain(String(out.player));
    expect(after.depthChart.CB).toHaveLength(5);
    expect((after.depthChart.QB ?? []).map(String)).toEqual([String(quarterback)]);
  });

  it("is the same for the same seed", () => {
    const a = runSeason({ ...base, people: withoutQuarterbacks().people, players: { unfilled: noQb } });
    const b = runSeason({ ...base, people: withoutQuarterbacks().people, players: { unfilled: noQb } });
    expect(JSON.stringify(a.events)).toBe(JSON.stringify(b.events));
  });
});

describe("the side check on every day of a game week (ADR-086 §16, amended 2026-12-19)", () => {
  const WEEK = 2;
  /** Through the regular season's second week, its game day included. */
  const stopAfter = { season: SEASON, phase: "REGULAR_SEASON" as const, week: WEEK, day: 7 };
  /** The home team of the second week's first game, as the schedule draws it. */
  const playingInWeek2 = (): Team["id"] => runSeason({ ...base, people: startingPeople(), stopAfter }).state.schedule.games
    .filter((g) => g.at.phase === "REGULAR_SEASON" && g.at.week === WEEK)
    .sort((a, b) => String(a.gameId).localeCompare(String(b.gameId)))[0]!.home;
  /** A day step that lets a team's quarterbacks go on the second week's second day, as a trade takes a man in the week. */
  const midWeekLoss = (team: Team["id"]): DayStep => ({
    id: "test:mid-week-loss",
    run: (people, ctx) => ctx.day.phase === "REGULAR_SEASON" && ctx.day.week === WEEK && ctx.day.day === 2
      ? { people: letQuarterbacksGo(people, team), events: [] } : undefined,
  });

  it.each([
    ["off", {}],
    ["on", { development: true, injuries: true }],
  ] as const)("with the switches %s, a team that loses its quarterbacks in the week signs one that day, before the week's game", (_, switches) => {
    const team = playingInWeek2();
    const run = runSeason({ ...base, people: startingPeople(), stopAfter, daySteps: [midWeekLoss(team)], players: { ...switches, unfilled: noQb } });
    // The only signing on a day before a week's last: the side check acts only for a team that cannot field a side.
    const inTheWeek = run.events.filter((e) => e.event.type === "CONTRACT_SIGNED" && e.at.day !== 7);
    expect(inTheWeek).toHaveLength(1);
    expect(inTheWeek[0]!.at).toMatchObject({ phase: "REGULAR_SEASON", week: WEEK, day: 2 });
    const payload = inTheWeek[0]!.event.payload as { player: string; team: string; kind: string };
    expect(payload.team).toBe(team);
    expect(payload.kind).toBe("MINIMUM");
    const signed = run.people!.players.find((p) => String(p.bio.id) === String(payload.player))!;
    expect(signed.teamId).toBe(team);
    expect(signed.bio.position).toBe("QB");
    // He is on the team's 53 for the week's game.
    expect(run.people!.teams.find((t) => t.id === team)!.roster.map(String)).toContain(String(payload.player));
  });

  it("leaves the week's last day to the players' week when either switch is on, and takes it with both off", () => {
    const { people, team } = withoutQuarterbacks();
    // The team plays on the last day of this week and of the next.
    const state: SeasonState = {
      season: SEASON, results: [], standings: [],
      schedule: {
        season: SEASON, byes: [],
        games: [WEEK, WEEK + 1].map((week) => ({
          gameId: gameId(`side-${week}`), season: SEASON, kind: "REGULAR", neutralSite: false,
          at: { season: SEASON, phase: "REGULAR_SEASON", week, day: 7 }, home: team.id, away: people.teams[1]!.id,
        })),
      },
    };
    const ctx = (day: number): DayStepContext => ({
      day: { season: SEASON, phase: "REGULAR_SEASON", week: WEEK, day }, season: SEASON, seed: "side", rules: DEFAULT_LEAGUE_RULES, games: [],
      state,
    });
    const signs = (step: DayStep, day: number) => (step.run(people, ctx(day))?.events ?? []).filter((e) => e.type === "CONTRACT_SIGNED").length;
    const off = playerSteps({ unfilled: noQb })[0]!;
    const on = playerSteps({ injuries: true, unfilled: noQb }).at(-1)!;
    expect(on.id).toBe(`${PLAYER_STEP_PREFIX}side-check`);
    for (const day of [1, 4, 6]) {
      expect(signs(off, day), `off, day ${day}`).toBe(1);
      expect(signs(on, day), `on, day ${day}`).toBe(1);
    }
    expect(signs(off, 7)).toBe(1);
    expect(on.run(people, ctx(7))).toBeUndefined();
  });
});
