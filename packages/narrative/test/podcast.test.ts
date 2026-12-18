/**
 * THE PODCAST'S RUNDOWN AND TAKES (ADR-096 step 3). The two checks the ADR names: every fact in a
 * rundown comes from the season, and GO_GET names only a man who could really be had. Then the
 * takes' football-possible conditions, the episodes, determinism and the command.
 */
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { parsePodcastArgs, runPodcast } from "../src/cli/podcastCli.js";
import { formatRundown } from "../src/podcast/format.js";
import { episodes, rundown, toneOf, type Rundown } from "../src/podcast/rundown.js";
import { readPodcastSeason, type PodcastSeasonFile } from "../src/podcast/season.js";
import { liveTakes, playoffChance, type Fact, type Take } from "../src/podcast/takes.js";
import { podcastFile, WEEKS } from "./podcastFixture.js";

const file = podcastFile();
const season = readPodcastSeason(file);
const all = episodes(season, "A1").map((r) => rundown(season, r));
const factsOf = (r: Rundown): Fact[] => [...r.points.flatMap((p) => [...p.facts, ...(p.take?.facts ?? [])]), ...r.takes.flatMap((t) => t.facts)];
const take = (r: Rundown, kind: Take["kind"]) => r.takes.find((t) => t.kind === kind);
const fact = (facts: readonly Fact[], key: string) => facts.find((f) => f.key === key)?.value;

describe("episodes", () => {
  it("one after each of the team's games and one at the offseason moment, in order", () => {
    const refs = episodes(season, "A1");
    expect(refs.map((r) => r.kind)).toEqual([...Array(WEEKS).fill("GAME"), "OFFSEASON"]);
    expect(refs.filter((r) => r.kind === "GAME").map((r) => r.week)).toEqual([1, 2, 3, 4]);
    expect(episodes(season, "A2")).toEqual([]); // no mood, no show: a local show is one team's
  });

  it("the same file gives the same rundowns", () => {
    const again = readPodcastSeason(podcastFile());
    expect(episodes(again, "A1").map((r) => rundown(again, r))).toEqual(all);
  });

  it("refuses a season played without mood", () => {
    const { events, ...rest } = file;
    expect(() => readPodcastSeason({ ...rest, events: events!.filter((e) => e.event.type !== "PUBLIC_MOOD_UPDATED") })).toThrow(/--mood/);
    expect(() => readPodcastSeason(rest as PodcastSeasonFile)).toThrow(/no event list/);
  });
});

describe("every fact in a rundown comes from the season", () => {
  const names = new Set([
    ...(file.players as unknown as { bio: { displayName: string } }[]).map((p) => p.bio.displayName),
    ...Object.values(file.podcast!.staffNames),
    ...file.league.teams.map((t) => t.displayName),
  ]);
  const nameKeys = ["name", "great", "bad", "subject", "backup", "replaces", "out", "fillsIn", "hurtStarter", "dealEnding", "fired", "inSeatNow", "opponent", "team"];

  it("each fact names a real source, and an event source is at or before the episode's cutoff", () => {
    const seqs = new Set(file.events!.map((e) => e.seq));
    for (const r of all) {
      for (const f of factsOf(r)) {
        expect(f.from, `${r.title}: ${f.key}`).toMatch(/^(event \d+|players|league|contracts|schedule|coaching)$/);
        const m = /^event (\d+)$/.exec(f.from);
        if (m) {
          expect(seqs.has(Number(m[1]))).toBe(true);
          expect(Number(m[1]), `${r.title}: ${f.key} looks ahead`).toBeLessThanOrEqual(r.seq);
        }
      }
    }
  });

  it("every name is a player, coach or team in the file", () => {
    for (const r of all) for (const f of factsOf(r)) if (nameKeys.includes(f.key)) expect(names, `${r.title}: ${f.key}`).toContain(f.value);
  });

  it("scores, results and records are the season's own", () => {
    const results = file.events!.flatMap((e) => (e.event.type === "GAME_COMPLETED" ? [e.event.payload.result] : []));
    let wins = 0, losses = 0;
    for (const r of all.filter((x) => x.kind === "GAME")) {
      const game = r.points.find((p) => p.kind === "GAME")!;
      const result = results.find((g) => g.gameId.startsWith(`W${r.week}-`) && (String(g.home) === "A1" || String(g.away) === "A1"))!;
      const home = String(result.home) === "A1";
      const [us, them] = home ? [result.homeScore, result.awayScore] : [result.awayScore, result.homeScore];
      expect(fact(game.facts, "score")).toBe(`${us}-${them}`);
      expect(fact(game.facts, "where")).toBe(home ? "HOME" : "AWAY");
      expect(fact(game.facts, "result")).toBe(us > them ? "WIN" : "LOSS");
      if (us > them) wins++; else losses++;
      const trend = r.points.find((p) => p.kind === "TREND");
      if (trend) expect(fact(trend.facts, "record")).toBe(`${wins}-${losses}`);
    }
  });

  it("no rating number is ever a fact (true ratings stay out of the news, ADR-087 §7)", () => {
    for (const r of all) for (const f of factsOf(r)) expect(f.key.toLowerCase()).not.toMatch(/overall|rating/);
  });
});

describe("GO_GET names only a man who could be had", () => {
  it("before anyone sells: the man in his deal's last year, not the better one signed for years", () => {
    const week1 = all.find((r) => r.week === 1)!;
    const go = take(week1, "GO_GET")!;
    expect(fact(go.facts, "name")).toBe("Player B3-QB1");
    expect(fact(go.facts, "why")).toBe("EXPIRING");
    expect(fact(go.facts, "unit")).toBe("offense");
  });

  it("once B1's GM sells, his better quarterback", () => {
    const week2 = all.find((r) => r.week === 2)!;
    const go = take(week2, "GO_GET")!;
    expect(fact(go.facts, "name")).toBe("Player B1-QB1");
    expect(fact(go.facts, "why")).toBe("SELLING");
  });

  it("never the best quarterback in the league, who is held and signed through 2030", () => {
    for (const r of all) for (const t of r.takes) expect(fact(t.facts, "name")).not.toBe("Player B4-QB1");
  });

  it("every GO_GET in every episode is on a SELL team or in his deal's last year", () => {
    for (const r of all) {
      const m = season.at(r.seq);
      for (const t of r.takes.filter((x) => x.kind === "GO_GET")) {
        const p = (t.subject as { player: string }).player;
        const team = season.teamIds.find((id) => m.chart(id, "QB").includes(p))!;
        expect(m.stance(team)?.stance === "SELL" || season.lastSeason(p, r.seq)?.season === season.season).toBe(true);
      }
    }
  });
});

describe("the other takes", () => {
  it("BENCH: the QB slumping two games with a backup within 6 points, from week 2", () => {
    expect(take(all[0]!, "BENCH")).toBeUndefined(); // one game at -45 is not a slump
    const b = take(all[1]!, "BENCH")!;
    expect(fact(b.facts, "name")).toBe("Player A1-QB1");
    expect(fact(b.facts, "backup")).toBe("Player A1-QB2");
    expect(fact(b.facts, "gamesInSlump")).toBe(2);
  });

  it("BENCH needs the backup close: with a weak backup it never goes live", () => {
    const f = podcastFile();
    const weak = (f.players as unknown as { bio: { id: string }; attributes: { values: Record<string, number> } }[]).find((p) => p.bio.id === "A1-QB2")!;
    for (const k of Object.keys(weak.attributes.values)) weak.attributes.values[k] = 30;
    const s = readPodcastSeason(f);
    for (const ref of episodes(s, "A1")) expect(rundown(s, ref).takes.some((t) => t.kind === "BENCH")).toBe(false);
  });

  it("FIRE: the head coach at -60 or lower, heat growing the weeks it stays live", () => {
    expect(take(all[1]!, "FIRE")).toBeUndefined(); // -55, and the losing streak is only 2
    const w3 = take(all[2]!, "FIRE")!; // -65 and a 3-game losing streak
    expect(fact(w3.facts, "name")).toBe("Hal Coach");
    expect(fact(w3.facts, "losingStreak")).toBe(3);
    const w4 = take(all[3]!, "FIRE")!;
    expect(w4.weeksLive).toBe(1);
    expect(w4.heat).toBe(Math.abs(-75 - -60) + 10);
  });

  it("TRADE_AWAY: the old, overpaid QB, with the dead money a trade would leave", () => {
    const t = take(all[0]!, "TRADE_AWAY")!;
    expect(fact(t.facts, "age")).toBe(31);
    expect(fact(t.facts, "capRankOnTeam")).toBe(1);
    expect(fact(t.facts, "deadMoneyIfTraded")).toBe(4_000_000); // 2028 and 2029's prorations
  });

  it("TANK is off in the offseason, and BENCH too: no lineup, no season to lose", () => {
    const off = all.at(-1)!;
    expect(off.kind).toBe("OFFSEASON");
    expect(off.takes.some((t) => t.kind === "BENCH" || t.kind === "TANK")).toBe(false);
  });

  it("playoff odds fall with losses and games running out", () => {
    expect(playoffChance(0, 4, 0, 13)).toBeLessThan(playoffChance(2, 2, 0, 13));
    expect(playoffChance(2, 12, 0, 3)).toBeLessThan(0.1);
  });

  it("takes come hottest first", () => {
    for (const r of all) for (let i = 1; i < r.takes.length; i++) expect(r.takes[i - 1]!.heat).toBeGreaterThanOrEqual(r.takes[i]!.heat);
    expect(liveTakes(season, season.at(all[3]!.seq), "A1")).toEqual(all[3]!.takes);
  });
});

describe("the rundown's show order", () => {
  it("cold open, game, trend, mood, next week, long view, storyline; next week only while games remain", () => {
    expect(all[1]!.points.map((p) => p.kind)).toEqual(["COLD_OPEN", "GAME", "TREND", "MOOD", "NEXT_WEEK", "LONG_VIEW", "STORYLINE"]);
    // The long view: a starting corner whose deal ends this year, among the team's ten biggest cap hits.
    expect(fact(all[1]!.points.find((p) => p.kind === "LONG_VIEW")!.facts, "dealEnding")).toBe("Player A1-CB1");
    expect(all[3]!.points.some((p) => p.kind === "NEXT_WEEK")).toBe(false); // the last week
    expect(all.at(-1)!.points.map((p) => p.kind)).toEqual(["COLD_OPEN", "MOOD", "LONG_VIEW", "STORYLINE"]);
  });

  it("the cold open leads with a late loss the fans felt", () => {
    expect(fact(all[2]!.points[0]!.facts, "moment")).toBe("LOST_LATE");
  });

  it("the mood segment voices the hottest take, about its subject", () => {
    for (const r of all) {
      const mood = r.points.find((p) => p.kind === "MOOD")!;
      expect(mood.take).toEqual(r.takes[0]);
    }
  });

  it("next week names the man hurt this week and who fills in", () => {
    const next = all[1]!.points.find((p) => p.kind === "NEXT_WEEK")!;
    expect(fact(next.facts, "out")).toBe("Player A1-CB1");
    expect(fact(next.facts, "fillsIn")).toBe("Player A1-CB2");
    expect(fact(next.facts, "outWeeks")).toBe(3);
  });

  it("the offseason episode opens on the firing and who sits there now", () => {
    const open = all.at(-1)!.points[0]!;
    expect(fact(open.facts, "moment")).toBe("COACH_FIRED");
    expect(fact(open.facts, "fired")).toBe("Hal Coach");
    expect(fact(open.facts, "inSeatNow")).toBe("Nell Hire");
  });

  it("tones follow the fans' mood", () => {
    expect([-80, -40, 0, 40, 80].map(toneOf)).toEqual(["FURIOUS", "ANGRY", "MIXED", "HAPPY", "THRILLED"]);
  });

  it("prints in plain words", () => {
    const text = formatRundown(all[1]!);
    expect(text.split("\n")[0]).toBe(all[1]!.title);
    expect(text).toContain("The mood");
    expect(text).not.toMatch(/undefined|NaN/);
  });
});

describe("the podcast command", () => {
  it("needs a season and a team, takes --week and --out", () => {
    expect(parsePodcastArgs(["--", "--season", "s.json", "--team", "Anchors"])).toEqual({ season: "s.json", team: "Anchors" });
    expect(parsePodcastArgs(["--season", "s.json", "--team", "A1", "--week", "3", "--out", "r.json"])).toEqual({ season: "s.json", team: "A1", week: 3, out: "r.json" });
    expect(() => parsePodcastArgs(["--team", "A1"])).toThrow(/--season/);
    expect(() => parsePodcastArgs(["--season", "s.json"])).toThrow(/--team/);
    expect(() => parsePodcastArgs(["--season", "s.json", "--team", "A1", "--week", "x"])).toThrow(/week number/);
  });

  it("finds the team by nickname, prints one week, and names the teams when it can't", () => {
    const dir = mkdtempSync(join(tmpdir(), "podcast-"));
    const path = join(dir, "season.json");
    writeFileSync(path, JSON.stringify(file));
    const lines: string[] = [];
    const out = runPodcast({ season: path, team: "Anchors", week: 2 }, (l) => lines.push(l));
    expect(out.map((r) => r.week)).toEqual([2]);
    expect(lines.join("\n")).toContain(out[0]!.title);
    expect(() => runPodcast({ season: path, team: "Nobody" }, () => {})).toThrow(/A1 Ashford Anchors/);
  });
});
