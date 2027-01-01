/**
 * A big play once more, up close and slowly, as TV shows it: what is shown of it, where the camera looks, and how fast time
 * runs. It reads the film and the finished reel, and decides nothing about the play.
 */
import type { GamePlay, LeagueGame, PlayerId, TeamId } from "@ff/contracts";
import { HZ } from "./body.js";
import { isBig } from "./drives.js";
import { SEAT } from "./look/stadium.js";
import { blur, clamp, ease, lerp } from "./math.js";
import type { What } from "./play.js";
import { J, SIZE } from "./pose.js";
import { ballAt, stands, type Reel, type ReelMan } from "./reel.js";
import type { Vec } from "./skeleton.js";
import type { View } from "./staged.js";

/** The plays that are shown again: the big ones, and every sack. */
export const isShownAgain = (play: GamePlay): boolean => isBig(play) || play.end.by === "SACK";

/** One look at a stretch of a play. */
export interface Shot {
  /** In seconds of the play's own clock; `key` is the moment it is about, when time runs slowest. */
  from: number;
  to: number;
  key: number;
  /** The man it is about: only his name is told. */
  star: PlayerId | undefined;
  /** Five numbers for every thirtieth of a second from `from` on, as a `View` has them. */
  looks: Float32Array;
}

// ---- time

/** How fast time runs, next to a play as it happens: on the way to the moment, in it, and after it. */
const PACE = { comes: 0.7, key: 0.25, goes: 0.6 } as const;
export function paceAt({ key }: Shot, t: number): number {
  const slow = ease((t - key + 0.5) / 0.3) * (1 - ease((t - key - 0.18) / 0.35));
  return lerp(t < key ? PACE.comes : PACE.goes, PACE.key, slow);
}
/** How long it takes to show a shot from a moment of it on, in seconds. */
export function lasts(s: Shot, t = s.from): number {
  let sum = 0;
  for (; t < s.to; sum += 1 / 60) t += paceAt(s, t) / 60;
  return sum;
}

// ---- the camera

/** How many yards of a look go across a picture so tall, next to its width: a phone held upright has room above and below and none beside, so the camera goes in closer. */
export const across = ({ wide, least = 0 }: View, tall: number): number => Math.max(wide / tall ** 0.5, least);

const LOOKS = 30;
const NUMBERS = 5;
/** So much more of the camera's way is worked out at both ends, so that it is as smooth there as in between. */
const PAD = 0.7;
/** How long the camera takes to follow, in thirtieths of a second. */
const FOLLOWS = 6;
function shot(from: number, to: number, key: number, { who: star }: ReelMan, look: (t: number) => View): Shot {
  const pad = Math.round(PAD * LOOKS);
  const n = Math.ceil((to - from) * LOOKS) + 2;
  const want = new Float32Array((n + 2 * pad) * NUMBERS);
  for (let i = 0; i < n + 2 * pad; i++) {
    const { x, y, z, wide, least = 0 } = look(from + (i - pad) / LOOKS);
    want.set([x, y, z, wide, least], i * NUMBERS);
  }
  return { from, to, key, star, looks: blur(want, FOLLOWS, NUMBERS).slice(pad * NUMBERS, (pad + n) * NUMBERS) };
}
export function lookAt({ from, looks }: Shot, t: number): Required<View> {
  const f = clamp((t - from) * LOOKS, 0, looks.length / NUMBERS - 1.001);
  const i = Math.floor(f);
  const at = (j: number): number => lerp(looks[i * NUMBERS + j]!, looks[(i + 1) * NUMBERS + j]!, f - i);
  return { x: at(0), y: at(1), z: at(2), wide: at(3), least: at(4) };
}

// ---- who can be seen

/** How much of a man is hidden by those who stand between him and the seat in the top row, 0 to 1. */
export function hidden(reel: Reel, man: ReelMan, t: number): number {
  const i = clamp(Math.round((t - reel.from) * HZ), 0, man.x.length - 1);
  const [x, y] = [man.x[i]!, man.y[i]!];
  const far = Math.hypot(SEAT.at[0] - x, SEAT.at[1] - y);
  const [ux, uy] = [(SEAT.at[0] - x) / far, (SEAT.at[1] - y) / far];
  return reel.men.reduce((most, other) => {
    const [dx, dy] = [other.x[i]! - x, other.y[i]! - y];
    const before = dx * ux + dy * uy;
    if (other === man || before < 0.2) return most;
    // the farther in front of him somebody stands, and the lower that one is bent, the more of him the seat sees over him
    const height = clamp(Math.max(0.2, Math.cos(other.poses[i * SIZE + J.pelvisPitch]!)) - (before * SEAT.at[2]) / far / 2, 0, 1);
    return Math.max(most, height * clamp((1 - Math.abs(dx * uy - dy * ux)) / 0.5, 0, 1));
  }, 0);
}
type Place = { x: number; y: number };
const fromSeat = ({ x, y }: Place): number => Math.hypot(SEAT.at[0] - x, SEAT.at[1] - y);
/** How far apart two places of the field are across the picture, in yards. */
const apart = (a: Place, b: Place): number =>
  Math.abs((b.x - a.x) * (SEAT.at[1] - a.y) - (b.y - a.y) * (SEAT.at[0] - a.x)) / fromSeat(a);

/** From a moment on and before `ends`, the first one in which he can be seen, or else the best there is before long. */
export function firstSeen(reel: Reel, man: ReelMan, from: number, ends: number): number {
  const tries = Array.from({ length: 27 }, (_, i) => from + i / 20).filter((t) => t < Math.max(ends, from + 0.01));
  const hides = tries.map((t) => Math.max(hidden(reel, man, t), hidden(reel, man, t + 0.2)));
  const free = hides.findIndex((h) => h < 0.3);
  return tries[free < 0 ? hides.indexOf(Math.min(...hides)) : free]!;
}

// ---- what is shown of a play

/** How many yards the picture takes in: with a man who has the ball, as a ball comes to one, once he has it, and with two men between whom it happens. */
const WIDE = { man: 5.6, comes: 10, catches: 6.6, two: [6.4, 11] } as const;
/** Two moments closer together than this, in seconds, are one shot. */
const ONE = 1.6;

/** A play as the shots are picked from it. */
interface Played {
  film: GamePlay;
  reel: Reel;
  /** The first of these that happens in it. */
  at(...whats: What[]): number | undefined;
  /** The man the film names last for one of these. */
  by(...kinds: GamePlay["beats"][number]["kind"][]): ReelMan | undefined;
  /** Whoever is nearest to the ball. */
  holder(t: number): ReelMan;
}
function played(film: GamePlay, reel: Reel): Played {
  return {
    film,
    reel,
    at: (...whats) => reel.moments.find((m) => whats.includes(m.what))?.t,
    by: (...kinds) => {
      const beat = film.beats.filter((b) => kinds.includes(b.kind)).at(-1);
      const who = beat !== undefined && "by" in beat ? beat.by : undefined;
      return who === undefined ? undefined : reel.men.find((m) => m.who === who);
    },
    holder: (t) => {
      const ball = ballAt(reel, t)?.at ?? [0, 0, 0];
      const far = (m: ReelMan): number => { const s = stands(reel, m, t); return Math.hypot(s.x - ball[0], s.y - ball[1]); };
      return reel.men.filter((m) => m.who !== undefined).reduce((a, b) => (far(b) < far(a) ? b : a));
    },
  };
}

/** Stays with a man, and goes in on him until the moment it is about. */
const on = (reel: Reel, man: ReelMan, key: number, opens: number, stays: number = WIDE.man) => (t: number): View => {
  const { x, y } = stands(reel, man, t);
  return { x, y, z: 1, wide: lerp(opens, stays, ease((t - key + 1.1) / 1)) };
};
/** One man brings another down: both stay in the picture as they come together. */
function brings({ reel }: Played, tackler: ReelMan | undefined, runner: ReelMan, key: number): Shot {
  const both = (other: ReelMan) => (t: number): View => {
    const [p, q] = [stands(reel, other, t), stands(reel, runner, t)];
    return { x: lerp(p.x, q.x, 0.55), y: lerp(p.y, q.y, 0.55), z: 1, wide: clamp(Math.hypot(p.x - q.x, p.y - q.y) * 1.2 + 5, ...WIDE.two) };
  };
  return shot(Math.max(0.1, key - 1.35), reel.end + 0.7, key, tackler ?? runner, tackler === undefined ? on(reel, runner, key, 8) : both(tackler));
}
/** A man on his way with the ball, around a moment in which he can be seen. */
const onHisWay = ({ reel }: Played, runner: ReelMan, t: number): Shot =>
  shot(t - 0.8, Math.min(t + 0.75, reel.end + 0.9), t, runner, on(reel, runner, t, 8));
/** Over the goal line; it starts where the shot before it ended, if that is later. */
function overTheLine({ reel }: Played, runner: ReelMan, before: Shot | undefined): Shot {
  const { end } = reel;
  const from = before === undefined ? end - 1.5 : Math.max(before.to, end - 0.95);
  return shot(from, end + 1, end, runner, on(reel, runner, end, 12));
}
/** From a moment on, the first one in which he is past the line the play started from. */
function through({ reel }: Played, runner: ReelMan, from: number): number {
  const ahead = (t: number): number => (reel.right ? 1 : -1) * (stands(reel, runner, t).x - reel.origin);
  let t = from;
  while (t < reel.end && ahead(t) < 0.5) t += 0.05;
  return t;
}
/** The last tackler to miss him between two moments. */
function missedAt({ reel }: Played, after: number, before: number): number | undefined {
  return reel.names.flatMap(({ shows, note }) => {
    const i = note.findIndex((n, j) => n === 1 && shows[j]! > 0.5);
    return i < 0 ? [] : [reel.from + i / HZ];
  }).filter((t) => t > after && t < before).sort((a, b) => a - b).at(-1);
}

/** The two officials behind the posts: both of them at the far end, where they stand side by side, and at the near one the one beside the post. */
function behindThePosts(reel: Reel, spot: Vec, t: number): Required<View> {
  const officials = reel.men.filter((m) => m.who === undefined).map((m) => stands(reel, m, t));
  // none of the others is as far from the kick
  officials.sort((a, b) => Math.abs(b.x - spot[0]) - Math.abs(a.x - spot[0]));
  const [one, other] = [officials[0]!, officials[1]!];
  const gap = apart(one, other);
  if (gap > 5) return { x: lerp(one.x, other.x, 0.5), y: lerp(one.y, other.y, 0.5), z: 1.2, wide: gap + 3, least: gap + 1.6 };
  const { x, y } = fromSeat(one) > fromSeat(other) ? one : other;
  return { x, y, z: 1.2, wide: 6.5, least: 0 };
}
/** The kick, and the ball on its way past the posts; then the officials behind them, who show whether it was good. */
function fieldGoal({ reel, at, by, holder }: Played): Shot[] {
  const [kick, past] = [at("KICK"), at("GOOD", "NO_GOOD")];
  const spot = kick === undefined ? undefined : ballAt(reel, kick - 0.05)?.at;
  if (kick === undefined || past === undefined || spot === undefined) return [];
  const kicker = by("KICK") ?? holder(kick);
  const stood = stands(reel, kicker, kick);
  const place: View = { x: lerp(spot[0], stood.x, 0.4), y: lerp(spot[1], stood.y, 0.4), z: 1, wide: 7 };
  const lastBall = (t: number): Vec => {
    for (let i = t; i > kick; i -= 1 / 60) {
      const ball = ballAt(reel, i);
      if (ball !== undefined) return ball.at;
    }
    return spot;
  };
  const judges = behindThePosts(reel, spot, past);
  return [
    shot(kick - 0.7, kick + 0.5, kick, kicker, (t) => ({ ...place, wide: lerp(8.4, 7, ease((t - kick + 0.7) / 0.8)) })),
    // from the seat a ball that went wide can look good once it is past the posts, so the camera leaves it there
    shot(Math.max(kick + 0.5, past - 0.75), past + 1.9, past, kicker, (t) => {
      const [x, y, z] = lastBall(Math.min(t, past + 0.1));
      const k = ease((t - past - 0.05) / 0.6);
      return { x: lerp(x, judges.x, k), y: lerp(y, judges.y, k), z: lerp(z, judges.z, k), wide: lerp(9, judges.wide, k), least: judges.least * k };
    }),
  ];
}
/** A ball that fell to the grass. */
function incomplete({ reel, at, by, holder }: Played): Shot[] {
  const fell = at("BROKEN_UP", "DROPPED", "INCOMPLETE", "THROWN_AWAY") ?? reel.end;
  const star = by("BROKEN_UP", "DROP") ?? holder(fell);
  return [shot(fell - 1.1, fell + 0.8, fell, star, on(reel, star, fell, WIDE.comes, WIDE.catches))];
}
/** A kick run back: the tackler who missed him, and how it ended. A kick nobody ran back has nothing to show. */
function runBack(play: Played): Shot[] {
  const { film, reel, at, by, holder } = play;
  const caught = at("CATCH");
  const scores = film.end.by === "TOUCHDOWN";
  const down = at("TACKLE", "SAFETY");
  if (caught === undefined || (!scores && down === undefined)) return [];
  const runner = holder(reel.end);
  const ends = scores ? reel.end - ONE : down! - 2 * ONE;
  const missed = missedAt(play, caught + 0.7, ends);
  const shots = missed === undefined ? [] : [onHisWay(play, runner, firstSeen(reel, runner, missed, ends))];
  return [...shots, scores ? overTheLine(play, runner, shots[0]) : brings(play, by("TACKLE"), runner, down!)];
}
/** A long gain, points or a lost ball: the catch, what he did on his way, and the goal line. */
function gain(play: Played): Shot[] {
  const { film, reel, at, by, holder } = play;
  const { end } = reel;
  const carrier = holder(end);
  const caught = at("PICKED_OFF", "CATCH");
  const scores = film.end.by === "TOUCHDOWN";
  const shots: Shot[] = [];
  if (caught !== undefined) {
    const star = by("CATCH", "PICKED_OFF") ?? carrier;
    const over = scores && end - caught < ONE;
    shots.push(shot(caught - 1.1, over ? end + 1 : Math.min(caught + 0.8, end + 1.2), caught, star, on(reel, star, caught, WIDE.comes, WIDE.catches)));
    if (over) return shots;
  }
  const runs = caught ?? at("HANDOFF", "RUNS") ?? 0;
  const ends = end - (scores ? ONE : 0.3);
  const seen = (t: number): number => firstSeen(reel, carrier, t, ends);
  const missed = missedAt(play, runs + 0.7, ends);
  if (scores) {
    const best = missed ?? through(play, carrier, runs);
    if (caught === undefined && best < ends) shots.push(onHisWay(play, carrier, seen(best)));
    return [...shots, overTheLine(play, carrier, shots.at(-1))];
  }
  // how he came through the line, where he did not catch the ball beyond it, and the last tackler who missed him; when the two
  // are close together the tackler is enough, and just after a catch the catch is
  const first = caught ?? seen(through(play, carrier, runs));
  const slips = missed === undefined ? undefined : seen(missed);
  const near = slips !== undefined && slips - first < ONE;
  if (caught === undefined && !near) shots.push(onHisWay(play, carrier, first));
  if (slips !== undefined && !(near && caught !== undefined)) shots.push(onHisWay(play, carrier, slips));
  return shots;
}

/** What is shown again of a play, in order: one or two shots; none when there is nothing to show. */
export function shotsOf(film: GamePlay, reel: Reel): Shot[] {
  const play = played(film, reel);
  const { at, by, holder } = play;
  if (film.kind === "FIELD_GOAL") return fieldGoal(play);
  if (film.kind === "KICKOFF" || film.kind === "PUNT") return runBack(play);
  const sacked = at("SACK", "SAFETY");
  if (sacked !== undefined) return [brings(play, by("SACK", "TACKLE"), holder(sacked), sacked)];
  const down = at("TACKLE");
  if (film.end.lost === "DOWNS" && down !== undefined) return [brings(play, by("TACKLE"), holder(down), down)];
  if (film.end.by === "INCOMPLETE") return incomplete(play);
  return down === undefined && at("TOUCHDOWN") === undefined ? [] : gain(play);
}

/** Whose colors come across the picture with it: the team that did it. */
export function whose({ kind, start, end }: GamePlay, { home, away }: LeagueGame): TeamId {
  if (end.points !== undefined) return end.points.team;
  const other = start.ball === home.team ? away.team : home.team;
  // a kick is run back by the side that did not have the ball
  if (kind === "KICKOFF" || kind === "PUNT") return end.lost === undefined ? other : start.ball;
  return end.lost !== undefined || end.by === "SACK" || end.by === "NO_GOOD" ? other : start.ball;
}

// ---- running

/** A replay while it runs. */
export class Replay {
  private nth = 0;
  t: number;
  constructor(readonly shots: readonly Shot[]) {
    this.t = shots[0]!.from;
  }
  /** How long it still goes on, in seconds. */
  get left(): number {
    return this.shots.slice(this.nth + 1).reduce((sum, s) => sum + lasts(s), lasts(this.shot, this.t));
  }
  get shot(): Shot {
    return this.shots[this.nth]!;
  }
  /** Goes on by `dt` seconds of the page's clock. Says whether it has just cut to the next shot, or has shown them all. */
  goes(dt: number): "ON" | "CUTS" | "OVER" {
    this.t += dt * paceAt(this.shot, this.t);
    if (this.t < this.shot.to) return "ON";
    if (this.nth + 1 === this.shots.length) { this.t = this.shot.to; return "OVER"; }
    this.nth++;
    this.t = this.shot.from;
    return "CUTS";
  }
}
