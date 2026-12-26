/**
 * ADR-108 H9: a game as the screens are told it. Every play is told once, goes on where the one before it ended,
 * agrees with the box score, and carries nothing from behind the game.
 */
import { describe, expect, it } from "vitest";
import type { GamePlay, GameView, LeagueGame, MatchEventEnvelope, PlayBeat, PlayerBio, PlayerGameLine, PlayerId, PlayerState, Team, TeamId } from "@ff/contracts";
import { rulesTunables, runRealSeason, seasonRules, type RealSeasonInput } from "@ff/calibration/host";
import { gameView, playsOf, windowWord } from "../src/film.js";
import { menOf, numbered } from "../src/men.js";

interface Seen {
  id: string;
  view: GameView;
  events: readonly MatchEventEnvelope[];
  lines: readonly PlayerGameLine[];
}

/** The first week of a season, every game filmed for its away team. */
function week(seed: string, rules?: string): Seen[] {
  const seen: Seen[] = [];
  const onGame: RealSeasonInput["onGame"] = ({ events, statlines }, g, { away, home }) => {
    const label = (team: TeamId) => ({ team, name: String(team), city: String(team) });
    const game: LeagueGame = { game: g.gameId, kind: g.kind, at: g.at, away: label(g.away), home: label(g.home), neutral: g.neutralSite };
    const men = [away, home].flatMap(({ team, players }) => menOf(seed, team, Object.values(players).map((p) => p.bio)));
    seen.push({ id: `${seed} ${rules ?? "legacy"} ${String(g.gameId)}`, events, lines: statlines, view: gameView({ game, men, events, lines: statlines, yours: g.away }) });
  };
  runRealSeason({
    seed, rosters: "generated", stopAfter: { season: 2027, phase: "REGULAR_SEASON", week: 1, day: 7 }, onGame,
    ...(rules === undefined ? {} : { game: { tunables: rulesTunables(seasonRules(undefined, rules)) } }),
  });
  return seen;
}

type Beat<K extends PlayBeat["kind"]> = Extract<PlayBeat, { kind: K }>;
const beats = <K extends PlayBeat["kind"]>(p: GamePlay, kind: K): Beat<K>[] => p.beats.filter((b): b is Beat<K> => b.kind === kind);
const fromScrimmage = (p: GamePlay): boolean => p.kind === "RUN" || p.kind === "PASS";

describe("a game as the screens are told it (ADR-108 H9)", () => {
  // The plain game's rules, and the newer pocket rules it moves to: they have hits, and a scramble run down is a sack.
  const plain = week("film");
  const newer = week("film", "pocket-1.s7l");
  const games = [...plain, ...newer];
  const count = (e: Seen, ...types: string[]): number => e.events.filter((x) => types.includes(x.event.type)).length;

  it("tells every play once, kicks among them, and numbers those from scrimmage", () => {
    expect(games).toHaveLength(32);
    for (const g of games) {
      expect(g.view.plays.length, g.id).toBe(count(g, "PLAY_RESULT", "KICKOFF", "PUNT", "PLACEKICK"));
      const numbered = g.view.plays.filter((p) => p.play !== undefined);
      expect(numbered.map((p) => p.play), g.id).toEqual(numbered.map((_, i) => i + 1));
      expect(numbered.every(fromScrimmage) && numbered.length === count(g, "PLAY_RESULT"), g.id).toBe(true);
    }
  });

  it("goes on from play to play: the score, the clock, the ball, the down", () => {
    for (const g of games) {
      g.view.plays.forEach((p, i) => {
        const at = `${g.id}, play ${i}`;
        const before = g.view.plays[i - 1];
        expect(p.end.clockSeconds >= 0 && p.end.clockSeconds <= p.start.clockSeconds, at).toBe(true);
        expect(p.end.yardsToGo === undefined, at).toBe(p.end.points !== undefined || p.kind === "EXTRA_POINT");
        if (before === undefined) return;
        expect(p.start.score, at).toEqual(before.end.score);
        if (p.start.period === before.start.period) expect(p.start.clockSeconds, at).toBeLessThanOrEqual(before.end.clockSeconds);
        else expect(p.start.period, at).toBe(before.start.period + 1);
        if (p.drive === undefined || p.drive !== before.drive) return;
        const first = before.end.yards! >= before.start.distance!;
        expect(p.start.yardsToGo, at).toBe(before.end.yardsToGo);
        expect([p.start.down, p.start.distance], at).toEqual(first ? [1, 10] : [before.start.down! + 1, before.start.distance! - before.end.yards!]);
      });
      const last = g.events.find((e) => e.event.type === "GAME_END")!.event as Extract<MatchEventEnvelope["event"], { type: "GAME_END" }>;
      expect(g.view.plays.at(-1)!.end.score, g.id).toEqual({ away: last.payload.away, home: last.payload.home });
      const sum = (side: "away" | "home"): number => g.view.periods.reduce((n, p) => n + p[side], 0);
      expect({ away: sum("away"), home: sum("home") }, g.id).toEqual({ away: last.payload.away, home: last.payload.home });
    }
  });

  it("gives every drive the plays and the yards it had", () => {
    for (const g of games) {
      expect(g.view.drives.length, g.id).toBe(count(g, "DRIVE_END"));
      for (const d of g.view.drives) {
        const own = g.view.plays.filter((p) => p.drive === d.drive && fromScrimmage(p));
        expect([own.length, own.reduce((n, p) => n + p.end.yards!, 0)], `${g.id}, drive ${d.drive}`).toEqual([d.plays, d.yards]);
      }
    }
  });

  it("agrees with the box score, man by man", () => {
    let unnamed = 0;
    for (const g of games) {
      const told = new Map<PlayerId, Record<"catches" | "receiving" | "carries" | "rushing" | "sacks" | "picks", number>>();
      const of = (id: PlayerId) => told.get(id) ?? told.set(id, { catches: 0, receiving: 0, carries: 0, rushing: 0, sacks: 0, picks: 0 }).get(id)!;
      for (const p of g.view.plays) {
        for (const b of beats(p, "CATCH")) {
          of(b.by).catches += 1;
          // The league counts a catch deep in the end zone from there (ADR-108, findings); the film stops at the goal line.
          of(b.by).receiving += p.end.by === "TOUCHDOWN" ? Math.max(p.end.yards!, b.yards) : p.end.yards!;
        }
        for (const b of beats(p, "CARRY")) (of(b.by).carries += 1), (of(b.by).rushing += p.end.yards!);
        for (const b of beats(p, "PICKED_OFF")) of(b.by).picks += 1;
        for (const b of beats(p, "SACK")) if (b.by !== undefined) of(b.by).sacks += 1;
      }
      for (const l of g.lines) {
        const t = of(l.player), who = `${g.id}, ${String(l.player)}`;
        expect([t.catches, t.receiving, t.carries, t.rushing, t.picks], who).toEqual([
          l.receiving.receptions, l.receiving.yards, l.rushing.attempts, l.rushing.yards, l.defense.interceptions,
        ]);
        // The film names whoever brought him down; the box score leaves some of them out (ADR-108, findings).
        expect(t.sacks, who).toBeGreaterThanOrEqual(l.defense.sacks);
        unnamed += t.sacks - l.defense.sacks;
      }
    }
    expect(unnamed).toBeLessThan(5);
  });

  it("follows the runner forward, never back and never past the end", () => {
    for (const { id, view } of games) {
      for (const p of view.plays.filter(fromScrimmage)) {
        let place = -Infinity;
        for (const b of p.beats) {
          if (b.kind !== "CATCH" && b.kind !== "OUTRUN" && b.kind !== "MISSED_TACKLE" && b.kind !== "BREAKAWAY" && b.kind !== "TACKLE") continue;
          const now = b.kind === "TACKLE" ? b.hit : b.yards;
          expect(now >= place && Number.isInteger(now), `${id}, play ${p.play}: ${b.kind}`).toBe(true);
          if (b.kind !== "CATCH") expect(now, `${id}, play ${p.play}: ${b.kind}`).toBeLessThanOrEqual(Math.max(0, p.end.yards!));
          place = now;
        }
      }
    }
  });

  it("ends every pass and every run one way, with the man the end belongs to", () => {
    for (const { id, view } of games) {
      for (const p of view.plays.filter(fromScrimmage)) {
        const at = `${id}, play ${p.play}`;
        const has = (kind: PlayBeat["kind"]): boolean => p.beats.some((b) => b.kind === kind);
        if (p.kind === "RUN") expect(beats(p, "CARRY"), at).toHaveLength(1);
        else expect(["SACK", "THROW", "THROWN_AWAY", "CARRY"].filter((k) => has(k as PlayBeat["kind"])), at).toHaveLength(1);
        if (has("THROW")) expect(has("CATCH") || has("DROP") || has("OUT_OF_REACH") || has("BROKEN_UP") || has("TIPPED") || has("PICKED_OFF"), at).toBe(true);
        expect(p.end.by === "INTERCEPTION", at).toBe(has("PICKED_OFF"));
        if (p.end.by === "TACKLE") expect(p.beats.at(-1)!.kind, at).toBe("TACKLE");
        if (p.end.by === "SACK") expect(p.beats.at(-1)!.kind, at).toBe("SACK");
      }
    }
  });

  it("gives nobody on the field two jobs, but a quarterback who keeps the ball", () => {
    for (const { id, view } of games) {
      for (const p of view.plays.filter(fromScrimmage)) {
        const on = [...p.snap!.offense, ...p.snap!.defense].map((m) => m.player);
        expect(new Set(on).size, id).toBe(22);
        const jobs = new Map<PlayerId, string>();
        for (const j of p.jobs) {
          expect(on, `${id}, play ${p.play}`).toContain(j.player);
          expect([undefined, "QUARTERBACK"], `${id}, play ${p.play}`).toContain(jobs.get(j.player));
          jobs.set(j.player, j.kind);
        }
      }
    }
  });

  it("sends your own quarterback's looks and never the other side's", () => {
    for (const { id, view } of games) {
      for (const p of view.plays.filter((x) => x.kind === "PASS")) {
        const mine = p.start.ball === view.yours;
        expect(p.reads !== undefined, `${id}, play ${p.play}`).toBe(mine);
        if (!mine) expect(beats(p, "LOOK"), `${id}, play ${p.play}`).toEqual([]);
      }
      expect(view.plays.some((p) => beats(p, "LOOK").length > 0), id).toBe(true);
    }
  });

  it("lets nothing else out: these are all the words a film's plays use", () => {
    const words = new Set<string>();
    const walk = (x: unknown): void => {
      if (Array.isArray(x)) return x.forEach(walk);
      if (typeof x === "object" && x !== null) for (const [k, v] of Object.entries(x)) words.add(k), walk(v);
    };
    for (const g of games) walk(g.view.plays);
    expect([...words].sort()).toEqual([
      "aim", "at", "away", "ball", "ballX", "beats", "behind", "by", "call", "calls", "clockSeconds", "contested", "defense", "depths", "distance", "does", "down",
      "drive", "due", "dx", "dy", "end", "fit", "formation", "from", "front", "gap", "hit", "home", "horizontal", "how", "jobs", "kind", "lanes", "lost", "man", "moving", "now",
      "offense", "on", "past", "period", "personnel", "play", "player", "points", "pulls", "reads", "receiver", "route", "rusher", "score", "side", "snap", "stance",
      "start", "tags", "team", "technique", "to", "touch", "vertical", "went", "when", "why", "window", "with", "x", "y", "yards", "yardsPerSecond", "yardsToGo", "zone",
    ]);
  });

  it("tells a hit on the quarterback, and a scramble run down behind the line as a sack, under the newer pocket rules", () => {
    const plays = newer.flatMap((g) => g.view.plays);
    expect(plays.some((p) => beats(p, "HIT").length > 0)).toBe(true);
    const runDown = plays.filter((p) => p.end.by === "SACK" && beats(p, "PASSER").some((b) => b.does === "BREAKS_OUT"));
    expect(runDown.length).toBeGreaterThan(0);
    expect(runDown.every((p) => beats(p, "CARRY").length === 0 && p.end.yards! <= 0)).toBe(true);
  });

  it("tells a game so far as it will tell the whole", () => {
    const { events, view } = plain[0]!;
    const starts = events.flatMap((e, i) => (e.event.type === "PLAY_START" ? [i] : []));
    for (const cut of [starts[0]!, starts[40]!, starts[90]!]) {
      const soFar = playsOf(events.slice(0, cut + 1), view.yours);
      expect(soFar.length).toBeGreaterThan(0);
      expect(soFar).toEqual(view.plays.slice(0, soFar.length));
    }
  });
});

describe("words and men", () => {
  it("says how open a man is in the match engine's five words", () => {
    expect([0, 14, 15, 29, 30, 49, 50, 69, 70, 100].map(windowWord)).toEqual([
      "NO_WINDOW", "NO_WINDOW", "COVERED", "COVERED", "TIGHT_WINDOW", "TIGHT_WINDOW", "OPEN", "OPEN", "WIDE_OPEN", "WIDE_OPEN",
    ]);
  });

  it("gives every man of a squad a number of his own, one his position may wear, and the same again tomorrow", () => {
    const [view] = week("numbers").map((g) => g.view);
    const allowed = (position: string, n: number): boolean =>
      /^(QB)$/.test(position) ? n <= 19
      : /^(K|P)$/.test(position) ? n <= 49 || n >= 90
      : /^(LT|LG|C|RG|RT)$/.test(position) ? n >= 50 && n <= 79
      : /^(DE|DT|NT)$/.test(position) ? n >= 50 && (n <= 79 || n >= 90)
      : /^(OLB|MLB|ILB)$/.test(position) ? n <= 59 || n >= 90
      : /^(RB|FB|WR|TE)$/.test(position) ? n <= 49 || (n >= 80 && n <= 89)
      : /^(CB|FS|SS)$/.test(position) ? n <= 49
      : n >= 0 && n <= 99;
    for (const team of [view!.game.away.team, view!.game.home.team]) {
      const men = view!.men.filter((m) => m.team === team);
      expect(men.length).toBeGreaterThanOrEqual(45);
      expect(new Set(men.map((m) => m.number)).size).toBe(men.length);
      for (const m of men) {
        expect(allowed(m.position, m.number), `${m.position} ${m.number}`).toBe(true);
        expect(m.skinTone >= 1 && m.skinTone <= 10).toBe(true);
      }
    }
  });

  const man = (id: string, position: string, more: Partial<PlayerBio> = {}): PlayerBio =>
    ({ id, displayName: id, position, heightIn: 72, weightLb: 210, ...more }) as unknown as PlayerBio;
  const T01 = "T01" as TeamId;

  it("leaves a man the number and the skin tone he has, and gives every other one of his own", () => {
    const squad = Array.from({ length: 14 }, (_, i) => man(`wr${i}`, "WR", { ...(i === 3 ? { number: 87 } : {}), ...(i === 4 ? { appearance: { skinTone: 9 } as PlayerBio["appearance"] & object } : {}) }));
    const men = menOf("seed", T01, squad);
    expect(menOf("seed", T01, squad)).toEqual(men);
    expect(men.find((m) => m.name === "wr3")!.number).toBe(87);
    expect(men.find((m) => m.name === "wr4")!.skinTone).toBe(9);
    expect(new Set(men.map((m) => m.number)).size).toBe(14);
    expect(menOf("another league", T01, squad).map((m) => m.number)).not.toEqual(men.map((m) => m.number));
  });

  it("numbers a league's teams for good (ADR-109 D6): a new man gets a free one, or his old one if nobody there wears it", () => {
    const state = (bio: PlayerBio): PlayerState => ({ bio }) as PlayerState;
    const team = (id: string, roster: string[]): Team => ({ id, roster }) as unknown as Team;
    const men = [man("a", "QB"), man("b", "QB"), man("c", "WR"), man("free", "WR")].map(state);
    const first = numbered("seed", [team("T01", ["a", "b"]), team("T02", ["c"])], men);
    const [a, b, c, free] = first.map((p) => p.bio.number);
    expect(new Set([a, b]).size).toBe(2);
    expect(free).toBeUndefined();
    // Nothing changes from one week to the next, and nobody is copied for nothing.
    expect(numbered("seed", [team("T01", ["a", "b"]), team("T02", ["c"])], first).every((p, i) => p === first[i])).toBe(true);
    // The free agent joins the first team. The receiver, who had the quarterback's number elsewhere, joins it too and takes another.
    const moved = first.map((p) => (p.bio.displayName === "c" ? { ...p, bio: { ...p.bio, number: a! } } : p));
    const after = numbered("seed", [team("T01", ["a", "b", "free", "c"]), team("T02", [])], moved).map((p) => p.bio.number);
    expect(after.slice(0, 2)).toEqual([a, b]);
    expect(new Set(after).size).toBe(4);
  });
});
