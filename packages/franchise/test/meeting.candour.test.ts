/**
 * ADR-081 F1 (c): candour. Every GM overrates the players he brought in, on his wrong reads only.
 */
import { describe, expect, it } from "vitest";
import { createRng, type PlayerContract, type StaffContract, type StaffState } from "@ff/contracts";
import { broughtInBy, gmReport, gmSince, leagueTruth, makeGm, runSeason, type GameResolver } from "../src/index.js";
import { startingPeople } from "./playersWorld.js";

const at = (season: number, phase: "OFF_EVAL" | "OFF_RESET_FA" | "REGULAR_SEASON" = "OFF_EVAL") => ({ season, phase, week: 1, day: 1 } as const);
const deal = (player: string, team: string, season: number, phase?: "OFF_EVAL" | "OFF_RESET_FA" | "REGULAR_SEASON"): PlayerContract =>
  ({ player, team, signedAt: at(season, phase), years: [] } as unknown as PlayerContract);

describe("who the GM brought in", () => {
  const people = startingPeople();
  const team = people.teams[0]!;
  const base = makeGm(team, "candour");
  const gm: StaffState = { ...base, career: [{ ...base.career[0]!, firstSeason: 2026 }] };

  it("dates him from his job, or from an earlier GM contract with the team", () => {
    expect(gmSince(gm, [])).toEqual({ season: 2026, phase: "TRAINING_CAMP", week: 0, day: 0 });
    const hired: StaffContract = { staff: gm.id, team: team.id, role: "GM", firstSeason: 2027, lastSeason: 2030, salary: 1, signedAt: at(2025, "OFF_RESET_FA") };
    expect(gmSince(gm, [hired])).toEqual(at(2025, "OFF_RESET_FA"));
    // Another team's contract, or another man's, does not count.
    expect(gmSince(gm, [{ ...hired, team: people.teams[1]!.id }, { ...hired, staff: "X" as never }])).toEqual(gmSince(gm, []));
    const { teamId: _t, ...unseated } = gm;
    expect(gmSince(unseated, [])).toBeUndefined();
  });

  it("counts a player by his first deal with the team", () => {
    const t = String(team.id), other = String(people.teams[1]!.id);
    const contracts = [
      deal("old", t, 2024), deal("old", t, 2027), // re-signed on his watch: still not his
      deal("new", t, 2026, "OFF_RESET_FA"), // signed in his first offseason
      deal("pick", t, 2028), // drafted on his watch
      deal("elsewhere", other, 2027), // another team's man
    ];
    expect([...broughtInBy(gm, contracts, [])].sort()).toEqual(["new", "pick"]);
  });
});

describe("the bias", async () => {
  const people = startingPeople();
  const fake: GameResolver = (game, seed) => {
    const rng = createRng(seed, "candour-game");
    const homeScore = rng.int(0, 6) * 7 + rng.int(0, 3), awayScore = rng.int(0, 6) * 7 + rng.int(0, 3);
    return { gameId: game.gameId, home: game.home, away: game.away, homeScore, awayScore, reason: homeScore === awayScore ? "TIE" : "REGULATION", seed };
  };
  const { league } = await import("./playersWorld.js");
  const run = runSeason({ league, season: 2027, seed: "candour", resolve: fake });
  const contracts: PlayerContract[] = people.players.filter((p) => p.teamId !== undefined).map((p) => {
    const last = 2027 + createRng("deal", String(p.bio.id)).int(0, 3);
    return {
      player: p.bio.id, team: p.teamId!, signedAt: at(2026),
      years: Array.from({ length: last - 2025 }, (_, i) => ({ season: 2026 + i, baseSalary: 1e6, signingBonusProration: 0, guarantees: { fullyGuaranteed: false }, capHit: 1e6 })),
    };
  });
  const truths = leagueTruth({ teams: people.teams, players: people.players, contracts, state: run.state });

  it("leaves his own men off a wrong decline list, adds them to a wrong growth list, and never touches a sharp read", () => {
    let ownDecline = 0, ownDeclineBias = 0, ownGrowth = 0, ownGrowthBias = 0, sharp = 0;
    for (const truth of truths) {
      // His men: every other player on the books (the decline list and the young among them).
      const own = new Set(truth.projection.change.map((c) => String(c.player.bio.id)).filter((_, k) => k % 2 === 0));
      for (let i = 0; i < 40; i++) {
        const gm = makeGm(people.teams.find((t) => t.id === truth.team)!, `candour-${i}`);
        const plain = gmReport({ gm, truth, seed: `s${i}` });
        const biased = gmReport({ gm, truth, seed: `s${i}`, broughtIn: own });
        for (const [a, b] of plain.map((t, k) => [t, biased[k]!] as const)) {
          expect(b.grade).toBe(a.grade); // the bias never changes the grade
          if (a.grade === "SHARP") { expect(b.claim).toEqual(a.claim); sharp++; continue; }
          const count = (xs?: readonly unknown[]) => (xs ?? []).filter((x) => own.has(String(x))).length;
          if (a.claim.point === "DECLINE") { ownDecline += count(a.claim.players); ownDeclineBias += count(b.claim.players); }
          if (a.claim.point === "GROWTH") { ownGrowth += count(a.claim.players); ownGrowthBias += count(b.claim.players); }
        }
      }
    }
    expect(sharp).toBeGreaterThan(0);
    expect(ownDeclineBias).toBeLessThan(ownDecline * 0.6);
    expect(ownGrowthBias).toBeGreaterThan(ownGrowth);
  });
});
