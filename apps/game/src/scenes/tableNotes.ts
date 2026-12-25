/** From the facts of a week to what the table shows. Pure: it says what is given to it, and never works out who won. */
import type { TeamId, TeamLabel, WeekView } from "@ff/contracts";
import type { Point } from "./Scene.js";
import type { Rgb, TableLook, Thread } from "./TableScene.js";

/** A game as the table shows it. `winner`: absent while it is still to be played, null for a tie. */
export interface TableGame {
  away: TeamId;
  home: TeamId;
  winner?: TeamId | null;
}
export interface TableWeek {
  games: readonly TableGame[];
  /** Teams that are out of the playoffs. */
  out: readonly TeamId[];
}

/** How long the games of a week take to settle, in seconds. */
const SETTLING = 2.4;
const HALF = { other: 5.5, strong: 7.5 };
const BRIGHT = { toPlay: 0.55, strong: 1.25, over: 0.42, strongOver: 0.75 };
/** How much of their brightness the other threads keep when a team is pointed at. */
const DIM = 0.44;
const PLAIN: Rgb = [0.98, 0.9, 0.75];

const keyOf = (g: TableGame): string => `${g.away}@${g.home}`;

const channels = (hex: string): number[] => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
/** The livelier of a team's two colors, lifted so that it shines. */
export function lightColor(team: Pick<TeamLabel, "colors">): Rgb {
  if (team.colors === undefined) return PLAIN;
  const [second, first] = [channels(team.colors.secondary), channels(team.colors.primary)];
  const vivid = (c: readonly number[]): number => Math.max(...c) - Math.min(...c) + Math.max(...c) * 0.25;
  const c = (vivid(second) >= vivid(first) * 0.8 ? second : first).map((v) => (v / 255) ** 1.6);
  const top = Math.max(...c, 0.001);
  return c.map((v) => (v / top) * 0.88 + 0.1) as unknown as Rgb;
}

export interface Viewer {
  you: TeamId;
  /** What is pointed at, if anything. */
  pointed: TeamId | "office" | null;
  teams: readonly TeamLabel[];
}

/** The threads and the discs' moods for a week. */
export function lookOf(week: TableWeek, { you, pointed, teams }: Viewer): TableLook {
  const colors = new Map(teams.map((t) => [t.team, lightColor(t)]));
  const color = (team: TeamId): Rgb => colors.get(team) ?? PLAIN;
  const plays = (g: TableGame, team: string | null): boolean => g.away === team || g.home === team;
  const picked = week.games.some((g) => plays(g, pointed));
  const moods = new Map<string, number>();
  const threads = week.games.map((g): Thread => {
    const over = g.winner !== undefined;
    const shown = plays(g, pointed);
    const strong = shown || plays(g, you);
    const bright = over ? (strong ? BRIGHT.strongOver : BRIGHT.over) : strong ? BRIGHT.strong : BRIGHT.toPlay;
    const won = g.winner ?? null;
    for (const team of [g.away, g.home]) moods.set(team, won === null ? 0 : team === won ? 1 : -1);
    return {
      key: keyOf(g), from: g.away, to: g.home,
      half: strong ? HALF.strong : HALF.other,
      bright: picked && !shown ? bright * DIM : bright,
      run: over ? 0 : 1,
      a: color(won ?? g.away),
      b: color(won ?? g.home),
    };
  });
  for (const team of week.out) moods.set(team, -1.6);
  return { threads, moods };
}

/**
 * When each game that was to be played before and is over now settles, in seconds, by thread: spread out, and
 * in an order that does not run from one side of the table to the other. Empty when it is another week.
 */
export function moments(before: TableWeek, after: TableWeek): Map<string, number> {
  const now = new Map(after.games.map((g) => [keyOf(g), g]));
  const out = new Map<string, number>();
  if (before.games.length !== after.games.length || !before.games.every((g) => now.has(keyOf(g)))) return out;
  before.games.forEach((g, i) => {
    const key = keyOf(g);
    if (g.winner === undefined && now.get(key)!.winner !== undefined) out.set(key, ((i * 0.381) % 1) * SETTLING);
  });
  return out;
}

/**
 * The bend of a thread between two points of a 1600 x 900 picture (it bends up, away from you, by a tenth),
 * and the length its speed goes by.
 */
export function threadPath(from: Point, to: Point): { mid: Point; length: number } {
  const dx = to[0] - from[0];
  const dy = to[1] - from[1];
  const k = dx < 0 ? -0.1 : 0.1;
  return { mid: [(from[0] + to[0]) / 2 + dy * k * 2, (from[1] + to[1]) / 2 - dx * k * 2], length: Math.hypot(dx, dy) };
}

/** A week as the host tells it, in what the table takes. */
export function tableWeek(view: WeekView): TableWeek {
  return {
    games: view.games.map((g): TableGame => ({
      away: g.away.team,
      home: g.home.team,
      ...(g.result === undefined ? {} : { winner: g.result.winner ?? null }),
    })),
    out: view.out,
  };
}
