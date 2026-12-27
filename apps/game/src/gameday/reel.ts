/**
 * A play as it is shown: rows of numbers, 60 moments a second, and nothing else. It takes about half a second to make, so
 * it is made off the page, in a worker, while the play before it runs.
 */
import type { GamePlay, PlayerId, TeamId } from "@ff/contracts";
import { HZ, stanceAt, type Stance } from "./body.js";
import { calledFor, type Called } from "./called.js";
import { clamp, lerp } from "./math.js";
import type { Spot } from "./path.js";
import type { Moment, Named } from "./play.js";
import type { Moves } from "./pose.js";
import type { BodyName, Skeletons } from "./skeleton.js";
import { FIELD, Staged, type BallNow, type View } from "./staged.js";
import type { Squads } from "./units.js";

type Note = NonNullable<Named["note"]>;
const NOTES: readonly (Note | undefined)[] = [undefined, "MISSED", "TACKLE", "SACK", "BROKEN_UP", "PICKED_OFF", "DROPPED"];

export interface ReelMan {
  /** Nobody the league knows when he is an official. */
  who: PlayerId | undefined;
  body: BodyName;
  size: number;
  girth: number;
  own: number;
  length: number;
  x: Float32Array;
  y: Float32Array;
  turn: Float32Array;
  lift: Float32Array;
  speed: Float32Array;
  poses: Float32Array;
}
interface ReelName {
  who: PlayerId;
  /** For every moment how much of his name shows, how high over the grass, and what is said of him. */
  shows: Float32Array;
  z: Float32Array;
  note: Uint8Array;
}
export interface Reel {
  /** From the huddle to the end of the scene, in seconds from the snap (or the kick); `end` is when the ball is dead. */
  from: number;
  to: number;
  end: number;
  moments: Moment[];
  /** Whether the team with the ball goes toward the near end zone; and the x its yards count from. */
  right: boolean;
  origin: number;
  men: ReelMan[];
  /** Eight numbers a moment: where the ball is, where its nose points, how far it has spun, and whether there is one. */
  ball: Float32Array;
  /** Four numbers a moment: the place to look at, and how many yards to take in. */
  views: Float32Array;
  /** The same for the close view, which stays with the ball. */
  close: Float32Array;
  names: ReelName[];
  /** Your call; nothing when it was the other side's, or a kick. */
  called: Called | undefined;
}

export function reelOf(film: GamePlay, squads: Squads, home: TeamId, skeletons: Skeletons, moves: Moves, yours?: TeamId): Reel {
  const staged = new Staged(film, squads, home, skeletons, moves);
  const { from, to, end, moments, lay, play } = staged;
  const n = Math.ceil((to - from) * HZ) + 1;
  const [ball, views, close] = [new Float32Array(n * 8), new Float32Array(n * 4), new Float32Array(n * 4)];
  const names = new Map<PlayerId, ReelName>();
  for (let i = 0; i < n; i++) {
    const t = from + i / HZ;
    const now = staged.ball(t);
    if (now !== undefined) ball.set([...now.at, ...now.dir, now.spin, 1], i * 8);
    const { x, y, z, wide } = staged.view(t);
    views.set([x, y, z, wide], i * 4);
    const near = staged.close(t);
    close.set([near.x, near.y, near.z, near.wide], i * 4);
    for (const { man, k, z: high, note } of staged.names(t)) {
      let name = names.get(man.id);
      if (name === undefined) names.set(man.id, (name = { who: man.id, shows: new Float32Array(n), z: new Float32Array(n), note: new Uint8Array(n) }));
      name.shows[i] = k;
      name.z[i] = high;
      name.note[i] = Math.max(0, NOTES.indexOf(note));
    }
  }
  const side = yours === undefined ? undefined : film.start.ball === yours ? "ball" : "other";
  return {
    from, to, end, moments: [...moments], right: lay.right, origin: lay.x(0), ball, views, close, names: [...names.values()],
    men: staged.bodies.map((body) => ({ who: body.who?.player, body: body.frame.body, girth: body.frame.girth, own: body.frame.own, ...staged.figureOf(body) })),
    called: side === undefined ? undefined : calledFor(film, play.men, side),
  };
}
/** What a worker hands over with it, so that nothing is copied. */
export const rowsOf = ({ ball, views, close, names, men }: Reel): ArrayBuffer[] =>
  [ball, views, close, ...names.flatMap((n) => [n.shows, n.z, n.note]), ...men.flatMap((m) => [m.x, m.y, m.turn, m.lift, m.speed, m.poses])].map((row) => row.buffer as ArrayBuffer);

// ---- reading it

/** Where a place in the offense's measure (yards up the field from the ball, yards to its right) is on the field. */
export const fieldOf = ({ right, origin }: Pick<Reel, "right" | "origin">) => ([u, r]: Spot): Spot =>
  right ? [origin + u, FIELD.wide / 2 - r] : [origin - u, FIELD.wide / 2 + r];

export const stands = (reel: Reel, man: ReelMan, t: number): Stance => stanceAt(man, (t - reel.from) * HZ);

/** Numbers of a row between two moments. */
function at(row: Float32Array, wide: number, moment: number): number[] {
  const f = clamp(moment, 0, row.length / wide - 1.001);
  const i = Math.floor(f);
  return Array.from({ length: wide }, (_, j) => lerp(row[i * wide + j]!, row[(i + 1) * wide + j]!, f - i));
}
export function ballAt(reel: Reel, t: number): BallNow | undefined {
  const [x, y, z, a, b, c, spin, there] = at(reel.ball, 8, (t - reel.from) * HZ) as [number, number, number, number, number, number, number, number];
  // it has been put away, or a new one is about to come
  if (there < 0.999) return undefined;
  const long = Math.hypot(a, b, c) || 1;
  return { at: [x, y, z], dir: [a / long, b / long, c / long], spin };
}
function viewOf(row: Float32Array, moment: number): View {
  const [x, y, z, wide] = at(row, 4, moment) as [number, number, number, number];
  return { x, y, z, wide };
}
export const viewAt = (reel: Reel, t: number): View => viewOf(reel.views, (t - reel.from) * HZ);
export const closeAt = (reel: Reel, t: number): View => viewOf(reel.close, (t - reel.from) * HZ);
export interface NameNow {
  who: PlayerId;
  /** How much of it shows, 0 to 1. */
  shows: number;
  note: Note | undefined;
  x: number;
  y: number;
  z: number;
}
/** Names over the men who matter now, each once, with where to put it. */
export function namesAt(reel: Reel, t: number): NameNow[] {
  const moment = (t - reel.from) * HZ;
  const one = (row: Float32Array): number => at(row, 1, moment)[0]!;
  return reel.names.flatMap(({ who, shows, z, note }) => {
    if (one(shows) <= 0.01) return [];
    const man = reel.men.find((m) => m.who === who)!;
    return [{ who, shows: one(shows), note: NOTES[note[Math.round(clamp(moment, 0, note.length - 1))]!], x: one(man.x), y: one(man.y), z: one(z) }];
  });
}
