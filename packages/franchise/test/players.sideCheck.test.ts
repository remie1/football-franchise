import { describe, it, expect } from "vitest";
import { DEFAULT_LEAGUE_RULES, type PlayerState, type Position, type Team } from "@ff/contracts";
import { runSeason, type LeaguePeople } from "../src/index.js";
import { playerSteps, PLAYER_STEP_PREFIX } from "../src/players/steps.js";
import { SEASON, league, resolve, startingPeople } from "./playersWorld.js";

// ADR-086 §16: with the players' switches off, a team the offseason left unable to field a side
// still signs a man before its next game (the side check); a league where every team can play is unchanged.

const base = { league, season: SEASON, seed: league.seed, resolve, through: "YEAR" as const };
/** The lineup rule: a team needs a fit quarterback on its depth chart. */
const noQb = (t: Team, available: ReadonlySet<string>, players: ReadonlyMap<string, PlayerState>): Position | undefined =>
  (t.depthChart.QB ?? []).some((id) => available.has(String(id)) && players.get(String(id))!.bio.position === "QB") ? undefined : "QB";

/** The starting league with the first team's quarterbacks let go to the street. */
function withoutQuarterbacks(): { people: LeaguePeople; team: Team } {
  const people = startingPeople();
  const team = people.teams[0]!;
  const qbs = new Set((team.depthChart.QB ?? []).map(String));
  return {
    team,
    people: {
      ...people,
      teams: people.teams.map((t) => t.id !== team.id ? t
        : { ...t, roster: t.roster.filter((id) => !qbs.has(String(id))), depthChart: { ...t.depthChart, QB: [] } }),
      players: people.players.map((p) => {
        if (!qbs.has(String(p.bio.id))) return p;
        const { teamId: _t, ...rest } = p;
        return rest;
      }),
      freeAgents: [...people.freeAgents, ...qbs].map((id) => people.players.find((p) => String(p.bio.id) === String(id))!.bio.id),
    },
  };
}

describe("the side check with the players' switches off (ADR-086 §16)", () => {
  it("is the one step with both switches off when the runner brings its lineup rule, and none without it", () => {
    expect(playerSteps({ unfilled: noQb }).map((s) => s.id)).toEqual([`${PLAYER_STEP_PREFIX}side-check`]);
    expect(playerSteps({ development: false, injuries: false, unfilled: noQb })).toHaveLength(1);
    expect(playerSteps({ development: false, injuries: false })).toEqual([]);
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
