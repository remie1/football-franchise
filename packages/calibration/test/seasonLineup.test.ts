/**
 * CAN THIS TEAM FIELD A SIDE? (ADR-087 §5.3) The season runner's answer, which franchise's emergency
 * signings act on: nothing when the team can play, else the position it cannot fill.
 */
import { describe, expect, it } from "vitest";
import type { PlayerState, Position } from "@ff/contracts";
import { buildLeague } from "@ff/franchise";
import { buildGeneratedLeague } from "../src/season/generatedLeague.js";
import { unfilledPosition } from "../src/season/lineup.js";
import { buildTeamSnapshot, indexLeague, nextLineup, type LineupPick } from "../src/league/snapshot.js";

const league = buildLeague("lineup-test");
const rated = buildGeneratedLeague(league, { season: 2027 });
const team = rated.league.teams[0]!;
const players = new Map(rated.league.players.map((p) => [String(p.bio.id), p]));
/** Everyone fit except the players at these positions. */
const without = (...positions: Position[]) =>
  new Set(team.roster.map(String).filter((id) => !positions.includes(players.get(id)!.bio.position)));

describe("unfilledPosition", () => {
  it("is nothing for a full roster", () => {
    expect(unfilledPosition(rated, team, new Set(team.roster.map(String)), players)).toBeUndefined();
  });

  it("names the quarterback when every quarterback is out (no position covers for him)", () => {
    expect(unfilledPosition(rated, team, without("QB"), players)).toBe("QB");
  });

  it("wants a kicker when the kicker is out and a punter when the punter is (not a second punter to kick), the kicker first when both are", () => {
    expect(unfilledPosition(rated, team, without("K"), players)).toBe("K");
    expect(unfilledPosition(rated, team, without("P"), players)).toBe("P");
    expect(unfilledPosition(rated, team, without("K", "P"), players)).toBe("K");
  });

  it("names the position a personnel group runs short of, when the eleven a side can still be found", () => {
    // No receivers and one tight end: the base eleven is found (backs and the fullback cover), but
    // four-receiver and empty sets are not.
    const tes = team.depthChart.TE!.map(String);
    const available = without("WR");
    for (const id of tes.slice(1)) available.delete(id);
    expect(unfilledPosition(rated, team, available, players)).toBe("WR");
  });

  it("plays a backup center at right guard when no guard is left for it, and names a hole once he is gone too", () => {
    // The trade market's crash (2026-12-19): a team with two centers, one left guard and no right guard
    // fields its side (the backup center plays guard), so the market's counts by listed position let
    // it trade him; the side it was left could not be fielded. The market now asks this test first.
    const ids = (pos: Position) => (team.depthChart[pos] ?? []).map(String);
    expect(ids("C").length).toBeGreaterThanOrEqual(2);
    const available = without("RG");
    for (const id of ids("LG").slice(1)) available.delete(id);
    expect(unfilledPosition(rated, team, available, players)).toBeUndefined();
    available.delete(ids("C")[1]!);
    expect(["LG", "C", "RG"]).toContain(unfilledPosition(rated, team, available, players));
  });
});

describe("nextLineup (ADR-109)", () => {
  const starter = team.depthChart.QB![0]!;
  const next = team.depthChart.QB![1]!;
  const hurt = (playable: boolean, ids: readonly string[]): PlayerState[] =>
    rated.league.players.map((p) => (ids.includes(String(p.bio.id))
      ? { ...p, condition: { ...p.condition, injury: { kind: "ankle", weeksRemaining: 1, playable, setting: "GAME" as const, band: "SHORT" as const, since: { season: 2027, phase: "REGULAR_SEASON" as const, week: 1, day: 7 } } } }
      : p));
  const at = (picks: readonly LineupPick[], spot: LineupPick["spot"]) => picks.filter((p) => p.spot === spot);

  it("lists the board's spots in order", () => {
    expect(nextLineup(team, rated.league.players).map((p) => p.spot).join(" "))
      .toBe("LT LG C RG RT TE QB RB WR WR WR DE DE DT DT OLB MLB CB CB CB FS SS K P KR");
  });

  it("gives a hurt starter's spot to the next man, and leaves it to a man who plays hurt", () => {
    expect(at(nextLineup(team, hurt(false, [String(starter)])), "QB")[0]!.player).toBe(next);
    expect(at(nextLineup(team, hurt(true, [String(starter)])), "QB")[0]!.player).toBe(starter);
  });

  it("leaves a spot empty when nobody is left for it, where the snapshot still refuses", () => {
    const qbs = team.depthChart.QB!.map(String);
    const picks = nextLineup(team, hurt(false, qbs));
    expect(at(picks, "QB")).toStrictEqual([{ unit: "OFFENSE", spot: "QB", fillsIn: false }]);
    expect(picks.filter((p) => p.player === undefined)).toHaveLength(1);
    const available = new Set(team.roster.map(String).filter((id) => !qbs.includes(id)));
    expect(() => buildTeamSnapshot(indexLeague(rated), { team: team.id, season: 2027, week: 1, available, source: "SEASON_AVAILABILITY", unavailableCount: qbs.length }))
      .toThrow(`${String(team.id)} cannot field a quarterback: tried QB, 0 players already placed.`);
  });

  it("asks each spot's own men first, and another's of the same job without a word", () => {
    const first = (position: Position) => team.depthChart[position]![0]!;
    const healthy = nextLineup(team, rated.league.players);
    for (const spot of ["OLB", "MLB", "FS", "SS"] as const) expect(at(healthy, spot).map((p) => p.player), spot).toEqual([first(spot)]);
    const picks = nextLineup(team, hurt(false, (team.depthChart.SS ?? []).map(String)));
    expect(at(picks, "SS")).toStrictEqual([{ unit: "DEFENSE", spot: "SS", player: team.depthChart.FS![1]!, fillsIn: false }]);
  });

  it("says who fills in from another position, and never of the returner", () => {
    const rgs = (team.depthChart.RG ?? []).map(String);
    expect(at(nextLineup(team, rated.league.players), "RG")[0]!.fillsIn).toBe(false);
    const picks = nextLineup(team, hurt(false, rgs));
    expect(at(picks, "RG")[0]!.player).toBeDefined();
    expect(at(picks, "RG")[0]!.fillsIn).toBe(true);
    expect(at(picks, "KR")[0]!.fillsIn).toBe(false);
  });
});
