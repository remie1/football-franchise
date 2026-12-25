/**
 * ADR-098 step S1: the host plays a season a week at a time, the same games the season command's
 * one run gives for the same seed (Iron Rule 4), and carries on from its own save.
 */
import { describe, expect, it } from "vitest";
import type { HostReply, NewFranchise, SaveFile } from "@ff/contracts";
import { DEFAULT_CALLER_VERSION, officiatingFor, runRealSeason, seasonToPlay } from "@ff/calibration/host";
import { buildLeague } from "@ff/franchise";
import { createHost, nextStop, startingDuties, type Host } from "../src/index.js";

const SEED = "host-s1";
const team = buildLeague(SEED).teams[2]!.id;
const franchise: NewFranchise = { seed: SEED, mode: "HEAD_COACH", team, coachName: "Pat Doe", seats: ["COACH", "GM"] };

function ok(r: HostReply): Extract<HostReply, { kind: "OK" }> {
  if (r.kind !== "OK") throw new Error(`expected OK, got ${JSON.stringify(r)}`);
  return r;
}
function saveOf(h: Host): SaveFile {
  const r = h.handle({ kind: "SAVE" });
  if (r.kind !== "SAVED") throw new Error(JSON.stringify(r));
  return JSON.parse(r.saveText) as SaveFile;
}
function play(weeks: number, h = createHost()): Host {
  ok(h.handle({ kind: "NEW_FRANCHISE", franchise }));
  for (let i = 0; i < weeks; i++) ok(h.handle({ kind: "ADVANCE" }));
  return h;
}

describe("the game host plays a season (ADR-098 S1)", () => {
  // Played once and shared: each week costs about two seconds.
  const host = play(3);
  const save = saveOf(host);

  it("week by week gives the same games as one run of the season command to the same day", () => {
    const season = seasonToPlay({ rosters: "generated" });
    const { run } = runRealSeason({
      seed: SEED, season, callerVersion: DEFAULT_CALLER_VERSION, rosters: "generated", league: buildLeague(SEED),
      officiating: officiatingFor(undefined)!, stopAfter: { season, phase: "REGULAR_SEASON", week: 3, day: 7 },
    });
    expect(save.calendar).toEqual(run.calendar);
    expect(save.world.season!.results).toEqual(JSON.parse(JSON.stringify(run.state.results)));
    expect(save.world.season!.results.length).toBeGreaterThan(40);
  }, 120_000);

  it("the same seed and the same commands give the same save, byte for byte", () => {
    const again = play(3);
    const a = host.handle({ kind: "SAVE" });
    const b = again.handle({ kind: "SAVE" });
    expect(b).toEqual(a);
  }, 120_000);

  it("a loaded save carries on with the same games as playing straight through", () => {
    const early = play(1);
    const text = (early.handle({ kind: "SAVE" }) as Extract<HostReply, { kind: "SAVED" }>).saveText;
    const loaded = createHost();
    ok(loaded.handle({ kind: "LOAD", saveText: text }));
    ok(loaded.handle({ kind: "ADVANCE" }));
    ok(loaded.handle({ kind: "ADVANCE" }));
    expect(saveOf(loaded).world.season!.results).toEqual(save.world.season!.results);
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

  it("no view carries a player rating (ADR-098 §4)", () => {
    for (const window of ["HUB", "SCHEDULE", "STANDINGS", "ROSTER", "DEPTH_CHART"] as const) {
      const r = host.handle({ kind: "VIEW", window });
      expect(r.kind).toBe("VIEW");
      expect(JSON.stringify(r)).not.toMatch(/"attributes"|"rating|"true[A-Z]/);
    }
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
    const text = (play(0).handle({ kind: "SAVE" }) as Extract<HostReply, { kind: "SAVED" }>).saveText;
    const bare = JSON.parse(text) as SaveFile;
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
  it("advances a week at a time, into the playoffs after the last regular week", () => {
    expect(nextStop({ season: 2027, phase: "PRESEASON", week: 1, day: 1 }, 18)).toEqual({ season: 2027, phase: "REGULAR_SEASON", week: 1, day: 7 });
    expect(nextStop({ season: 2027, phase: "REGULAR_SEASON", week: 17, day: 7 }, 18)).toEqual({ season: 2027, phase: "REGULAR_SEASON", week: 18, day: 7 });
    expect(nextStop({ season: 2027, phase: "REGULAR_SEASON", week: 18, day: 7 }, 18)).toEqual({ season: 2027, phase: "PLAYOFFS", week: 1, day: 7 });
    expect(nextStop({ season: 2027, phase: "PLAYOFFS", week: 2, day: 7 }, 18)).toEqual({ season: 2027, phase: "PLAYOFFS", week: 3, day: 7 });
  });

  it("the training season opens only play-calling in week 1 (Spec #13, ruled 2026-12-03); head coach opens all", () => {
    const training = startingDuties({ ...franchise, mode: "TRAINING" });
    expect(training.unlocked).toEqual(["PLAY_CALLING"]);
    expect(training.duties.every((d) => d.holder === "STAFF")).toBe(true);
    expect(startingDuties(franchise).duties.every((d) => d.holder === "YOU")).toBe(true);
    expect(startingDuties({ ...franchise, mode: "TRAINING_OPEN" }).unlocked).toHaveLength(9);
  });
});
