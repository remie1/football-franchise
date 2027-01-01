/**
 * A play, ready to be shown: who is where with which body at every moment, where the ball is, where to look and whose
 * name belongs on the picture.
 */
import type { GameMan, GamePlay, TeamId } from "@ff/contracts";
import { LIES, bounces, flightAt, isPlace, placeOn, rolls, under, type Flight, type Point } from "./ball.js";
import { HZ, embody, stanceAt, type Figure, type Frame, type Lay, type Stance, type Track } from "./body.js";
import { grip, type Gripped } from "./grip.js";
import { asked, lean, passing } from "./heads.js";
import { PlaceKick } from "./kick.js";
import { blur, clamp, ease, lerp } from "./math.js";
import { SEAT } from "./look/stadium.js";
import type { Man } from "./man.js";
import { officiate } from "./officials.js";
import type { Spot } from "./path.js";
import { FROM, GETS_UP, type Moment, type Named, type Play } from "./play.js";
import type { Moves } from "./pose.js";
import type { Skeletons, Vec } from "./skeleton.js";
import { stage } from "./stage.js";
import type { Squads } from "./units.js";

/** The field in yards: x from the far end line (0) to the near one (120), y from the near sideline (0) to the far one. */
export const FIELD = { long: 120, wide: 160 / 3, goals: [10, 110] } as const;
/** How a team's measure lies on the field: which way it goes, and the x its yards count from. */
export interface FieldLay extends Lay {
  right: boolean;
}
/** The home team has the near end zone in front of it in the first and third quarters, the far one in the others. */
export function layOf(film: GamePlay, home: TeamId): FieldLay {
  const { ball, period, yardsToGo } = film.start;
  const right = (ball === home) === (period % 2 === 1);
  const middle = FIELD.wide / 2;
  return right
    ? { right, about: 0, x: (u) => FIELD.goals[1] - yardsToGo + u, y: (r) => middle - r }
    : { right, about: Math.PI, x: (u) => FIELD.goals[0] + yardsToGo - u, y: (r) => middle + r };
}

/** One of the 29: a player of one of the teams, or an official. */
export interface Body {
  who: GameMan | undefined;
  frame: Frame;
  track: Track;
  figure: Figure | undefined;
  /** He bends aside where his helmet would go into another man's. */
  leans?: boolean;
  /** His hands have been brought to whoever he has them on. */
  gripped?: boolean;
}
export interface BodyNow extends Stance {
  body: Body;
  size: number;
}
/** The ball, in field yards; `dir` is the way its nose points. */
export interface BallNow {
  at: Vec;
  dir: Vec;
  spin: number;
}
/** Where a camera looks, and how many yards of it go across the picture. */
export interface View {
  x: number;
  y: number;
  z: number;
  wide: number;
  /** In a replay: so many of them have to fit even on a phone held upright. */
  least?: number;
}

/**
 * The close view. How many yards it takes in: with a man who has the ball, with a ball on its way or a loose one, with a man
 * who waits for a high one, and at most while it swings far up the field. A ball that climbs more than `low` yards is let go
 * on its way, and from `high` on altogether.
 */
const CLOSE = { held: 8, flies: 20, loose: 10, waits: 16, posts: 24, swings: 28, low: 2.5, high: 6.5 } as const;
const mix = (a: Vec, b: Vec, k: number): Vec => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
const long = (a: Vec): Vec => {
  const l = Math.hypot(...a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};

export class Staged {
  readonly play: Play;
  readonly lay: FieldLay;
  readonly bodies: readonly Body[];
  /** From the huddle to the end of the scene, in seconds from the snap (or the kick); `end` is when the ball is dead. */
  readonly from = FROM;
  readonly to: number;
  readonly end: number;
  readonly moments: readonly Moment[];
  private readonly looks: Float32Array;
  private closeLooks: Float32Array | undefined;
  private readonly bones = new Float32Array(14 * 12);
  private readonly passed = new Map<Body, Map<Body, Float32Array>>();

  constructor(readonly film: GamePlay, squads: Squads, home: TeamId, private readonly skeletons: Skeletons, private readonly moves: Moves) {
    this.lay = layOf(film, home);
    // the home team's bench is on the near sideline
    const near = this.lay.right ? 1 : -1;
    const ball = film.start.ball === home ? near : -near;
    const { lay } = this;
    // both of the play's axes run along the field's, one way or the other
    const seen: Spot = [(SEAT.at[0] - lay.x(0)) * (lay.x(1) - lay.x(0)), (SEAT.at[1] - lay.y(0)) * (lay.y(1) - lay.y(0))];
    this.play = stage(film, squads, { ball: ball as 1 | -1, other: -ball as 1 | -1 }, seen);
    this.end = this.play.end;
    this.to = this.play.to;
    this.moments = this.play.moments();
    const crew = officiate(this.play, (t) => under(this.play.flights, this.place, t));
    this.bodies = [
      ...this.play.men.map((man, i) => ({ who: man.who, frame: man, track: this.play.tracks[i]!, figure: undefined })),
      ...crew.men.map((man, i) => ({ who: undefined, frame: man, track: crew.tracks[i]!, figure: undefined })),
    ];
    this.looks = this.follow();
  }
  private readonly place = (man: Man, t: number): Spot => placeOn(this.play.tracks[this.play.men.indexOf(man)]!, FROM, t);

  /**
   * His body at every moment, made the first time it is asked for. Each is worked out without knowing of the others.
   * Afterwards he bends aside for the helmets of the men he pushes, and then his hands are brought to whoever he has them
   * on. Each of these steps looks only at what the one before it left of the other man, so no order of asking matters.
   */
  figureOf(body: Body): Figure {
    const { figure } = this.leaning(body);
    if (body.gripped !== true) {
      body.gripped = true;
      grip(body.track, figure, this.skeletons[body.frame.body], (nth) => this.leaning(this.bodies[nth]!));
    }
    return figure;
  }
  private alone(body: Body): Gripped {
    const skeleton = this.skeletons[body.frame.body];
    return { track: body.track, figure: (body.figure ??= embody(body.frame, body.track, skeleton, this.moves, this.lay, FROM)), skeleton };
  }
  private leaning(body: Body): Gripped {
    const me = this.alone(body);
    if (body.leans !== true) {
      body.leans = true;
      const mine = this.passes(body);
      lean(me, asked([...mine.values()], [...mine.keys()].map((other) => [...this.passes(other).values()]), me.figure.length));
    }
    return me;
  }
  /**
   * How he and every man he pushes get out of the way of each other's helmet. Both of a pair have the same one, and it is
   * worked out before either of them bends.
   */
  private passes(body: Body): Map<Body, Float32Array> {
    const had = this.passed.get(body);
    if (had !== undefined) return had;
    const nth = this.bodies.indexOf(body);
    const pushes = (track: Track, o: number): boolean => track.hold.some((hold, i) => hold === "chest" && track.on[i] === o);
    const all = new Map<Body, Float32Array>();
    this.bodies.forEach((other, o) => {
      if (o !== nth && (pushes(body.track, o) || pushes(other.track, nth))) all.set(other, this.passed.get(other)?.get(body) ?? passing(this.alone(body), this.alone(other)));
    });
    this.passed.set(body, all);
    return all;
  }

  now(body: Body, t: number): BodyNow {
    const figure = this.figureOf(body);
    return { body, size: figure.size, ...stanceAt(figure, (t - FROM) * HZ) };
  }
  private bodyOf(man: Man): Body {
    return this.bodies[this.play.men.indexOf(man)]!;
  }

  // ---- the ball

  /** Where he has the ball at a moment, and which way its nose points: in both hands, in his right, or under his arm. */
  private holds(man: Man, t: number): { at: Vec; dir: Vec } {
    const { carry } = this.play;
    const skeleton = this.skeletons[man.body];
    const s = this.now(this.bodyOf(man), t);
    const m = skeleton.local(s.pose, this.bones);
    const on = (bone: number, p: Vec): Vec => {
      const o = bone * 12;
      const local: Vec = [0, 1, 2].map((r) => m[o + r * 4]! * p[0] + m[o + r * 4 + 1]! * p[1] + m[o + r * 4 + 2]! * p[2] + m[o + r * 4 + 3]!) as Vec;
      return skeleton.place(local, s.x, s.y, s.turn, s.size, s.lift);
    };
    const right = on(skeleton.bone.foreR, skeleton.palm.R);
    const left = on(skeleton.bone.foreL, skeleton.palm.L);
    const both = mix(right, left, 0.5);
    const facing = (turn: number, up: number): Vec => long([Math.cos(s.turn + turn), Math.sin(s.turn + turn), up]);
    if (carry !== undefined && man === carry.man && t > carry.takes && !(carry.way === -1 && this.film.kind === "PASS" && man.side === "ball")) {
      const tucks = ease((t - carry.takes - 0.04) / 0.26);
      const held = { at: mix(both, on(skeleton.bone.chest, skeleton.tucked), tucks), dir: facing(0.1, 0.35) };
      // over the goal line he holds it up
      const up = carry.scores ? ease((t - carry.end - 0.8) / 0.4) : 0;
      return up > 0 ? { at: mix(held.at, right, up), dir: facing(0.3, 0.35 + up) } : held;
    }
    const { track } = this.bodyOf(man);
    const i = clamp(Math.round((t - FROM) * HZ), 0, track.length - 1);
    const arms = track.arms[i];
    if (arms === "swat" || arms === "swat left") return { at: arms === "swat" ? right : left, dir: facing(0.9, 0.3) };
    const act = track.act[i]!;
    if (act === "pass") {
      const k = track.k[i]!;
      // between his hands as he waits; his right has it by the time it is drawn back, and it leaves from there
      return { at: mix(both, right, ease(k * 1.5)), dir: facing(lerp(1.1, 0.1, ease(k - 1)), 0.45) };
    }
    if (act === "hand") return { at: right, dir: facing(1.2, 0.1) };
    return { at: both, dir: facing(0.9, 0.3) };
  }
  private point([u, r, z]: Point): Vec {
    return [this.lay.x(u), this.lay.y(r), z];
  }
  private onFlight(flight: Exclude<Flight, { kind: "gone" }>, nth: number, t: number): BallNow {
    const { flights } = this.play;
    const ahead = this.lay.right ? 1 : -1;
    const at = (end: Man | Point, when: number): Vec => (isPlace(end) ? this.point(end) : this.holds(end, when).at);
    if (flight.kind === "held") {
      const { at: held, dir } = this.holds(flight.by, t);
      const since = t - flight.from;
      const before = flights[nth - 1];
      // out of one man's hands into another's
      if (since < 0.14 && before?.kind === "held") return { at: mix(this.holds(before.by, t).at, held, ease(since / 0.14)), dir, spin: 0.6 };
      return { at: held, dir, spin: 0.6 };
    }
    if (flight.kind === "loose") {
      const since = Math.max(0, t - flight.from);
      const k = rolls(since);
      const [x, y] = this.point([flight.at[0] + flight.going[0] * k, flight.at[1] + flight.going[1] * k, 0]);
      const quick = Math.hypot(...flight.going) * Math.exp(-1.4 * since);
      const turned = 5 * Math.hypot(...flight.going) * k;
      const z = flight.stood === true ? flight.at[2] : LIES + bounces(since, flight.rises);
      if (flight.stood === true) return { at: [x, y, z], dir: long([-0.12 * ahead, 0, 1]), spin: 0 };
      const settles = ease(quick / 2);
      return { at: [x, y, z], dir: long([Math.cos(turned) * ahead, 0.35, Math.sin(turned) * settles]), spin: 0.6 };
    }
    const T = flight.to - flight.from;
    const k = clamp((t - flight.from) / T, 0, 1);
    const [a, b] = [at(flight.out, flight.from), at(flight.into, flight.to)];
    const place = mix(a, b, k);
    place[2] += 4 * flight.high * k * (1 - k);
    const going: Vec = [(b[0] - a[0]) / T, (b[1] - a[1]) / T, (b[2] - a[2]) / T + (4 * flight.high * (1 - 2 * k)) / T];
    if (flight.tumbles !== true) return { at: place, dir: long(going), spin: (t - flight.from) * 55 };
    // end over end
    const flat = Math.hypot(going[0], going[1]) || 1;
    const over = (t - flight.from) * 13 + 1.5;
    return { at: place, dir: [(Math.cos(over) * going[0]) / flat, (Math.cos(over) * going[1]) / flat, Math.sin(over)], spin: 0.6 };
  }
  /** Where the ball is; nowhere once it is in the stands, or has been put away for the next play. */
  ball(t: number): BallNow | undefined {
    const { flights, carry } = this.play;
    const { flight, nth } = flightAt(flights, t);
    if (flight.kind === "gone") return undefined;
    const over = t - this.end;
    if (t < 0) {
      const first = flights[0]!;
      const rests = first.kind === "flies" && isPlace(first.out) ? first.out : ([0, 0, LIES] as const);
      const ahead = this.lay.right ? 1 : -1;
      return { at: this.point(rests), dir: this.film.kind === "KICKOFF" ? long([-0.2 * ahead, 0, 1]) : [ahead, 0, 0.05], spin: 0.6 };
    }
    const now = this.onFlight(flight, nth, t);
    if (flight.kind !== "held" || carry?.scores === true || over < GETS_UP.carrier) return now;
    // he drops it where he was brought down, on his way up
    const from = this.onFlight(flight, nth, this.end + GETS_UP.carrier).at;
    const fell = clamp((over - GETS_UP.carrier) / 0.4, 0, 1);
    return over > 3.6 ? undefined : { at: [from[0], from[1], Math.max(LIES, lerp(from[2], LIES, fell * fell))], dir: now.dir[2] > 0.9 ? [1, 0, 0] : [now.dir[0], now.dir[1], 0.1], spin: 0.6 };
  }

  // ---- what to look at

  /** The camera's work for the whole scene, worked out before it starts so that it can lead the action. */
  private follow(): Float32Array {
    const n = Math.ceil((this.to - FROM) * 30) + 1;
    const want = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      const { at, z, wide } = this.play.watch(FROM + i / 30);
      want.set([this.lay.x(at[0]), this.lay.y(at[1]) - 1, z, wide], i * 4);
    }
    return blur(want, 11, 4);
  }
  view(t: number): View {
    return this.lookAt(this.looks, t);
  }
  private lookAt(looks: Float32Array, t: number): View {
    const f = clamp((t - FROM) * 30, 0, looks.length / 4 - 1.001);
    const i = Math.floor(f);
    const at = (j: number): number => lerp(looks[i * 4 + j]!, looks[i * 4 + 4 + j]!, f - i);
    return { x: at(0), y: at(1), z: at(2), wide: at(3) };
  }

  // ---- the close view

  /** Where a man stands on the field. */
  private standsAt(man: Man, t: number): { x: number; y: number } {
    const figure = this.figureOf(this.bodyOf(man));
    const i = clamp(Math.round((t - FROM) * HZ), 0, figure.length - 1);
    return { x: figure.x[i]!, y: figure.y[i]! };
  }
  /** Where the close view looks at a moment, before anybody smooths it: at whoever or whatever has the ball. */
  private closely(t: number): View {
    const { flights, men } = this.play;
    const { flight } = flightAt(flights, t);
    const ball = this.ball(t)?.at;
    const chest = (man: Man): View => ({ ...this.standsAt(man, t), z: 1.2, wide: CLOSE.held });
    if (t <= 0) {
      // the ball and whoever gets it from the snap; on a kickoff, whoever kicks it
      const first = flights[0]!;
      const kicker = this.film.beats.flatMap((b) => (b.kind === "KICK" ? men.filter((m) => m.id === b.by) : []))[0];
      const man = this.film.kind !== "KICKOFF" && first.kind === "flies" && !isPlace(first.into) ? first.into : kicker;
      const at = ball!;
      if (man === undefined) return { x: at[0], y: at[1], z: 1, wide: CLOSE.held };
      const { x, y } = this.standsAt(man, t);
      return { x: (at[0] + x) / 2, y: (at[1] + y) / 2, z: 1, wide: clamp(Math.hypot(at[0] - x, at[1] - y) * 1.6 + 3, CLOSE.held, CLOSE.flies) };
    }
    // once it has been put away, the man who had it
    if (flight.kind === "held") return chest(flight.by);
    const [x, y, z] = ball ?? [0, 0, 0];
    const { play } = this;
    const posts = play instanceof PlaceKick && t >= play.kicked ? { x: this.lay.x(play.at[0]), y: this.lay.y(0), z: 6.5, wide: CLOSE.posts, passed: play.passes } : undefined;
    if (flight.kind === "loose" || flight.kind === "gone") return posts ?? { x, y, z: 1, wide: CLOSE.loose };
    // on its way: a little ahead of it, toward where it is meant to come down
    const into = isPlace(flight.into) ? { x: this.lay.x(flight.into[0]), y: this.lay.y(flight.into[1]) } : this.standsAt(flight.into, flight.to);
    const out = isPlace(flight.out) ? { x: this.lay.x(flight.out[0]), y: this.lay.y(flight.out[1]) } : this.standsAt(flight.out, flight.from);
    const long = Math.hypot(into.x - out.x, into.y - out.y);
    const far = Math.hypot(into.x - x, into.y - y);
    const ahead = far > 0 ? Math.min(0.3, 3 / far) : 0;
    const along: View = { x: lerp(x, into.x, ahead), y: lerp(y, into.y, ahead), z: clamp(z, 1, 4), wide: lerp(CLOSE.held, CLOSE.flies, ease((long - 6) / 8)) };
    // one that climbs high would leave only the stands behind it: the camera goes ahead of it to the posts, or to whoever
    // waits for it, and there it comes down to him
    const waits = posts ?? { ...(isPlace(flight.into) ? into : this.standsAt(flight.into, t)), z: 2.5, wide: CLOSE.waits };
    const lasts = (posts?.passed ?? flight.to) - flight.from;
    const goes = ease((flight.high - CLOSE.low) / (CLOSE.high - CLOSE.low)) * ease((t - flight.from) / (0.7 * lasts));
    const swings = Math.min(CLOSE.swings, long * 0.8) * Math.sin(Math.PI * goes);
    return { x: lerp(along.x, waits.x, goes), y: lerp(along.y, waits.y, goes), z: lerp(along.z, waits.z, goes), wide: Math.max(lerp(along.wide, waits.wide, goes), swings) };
  }
  /** The close view's work for the whole scene: it starts to open before the ball is gone, and nothing in it rushes. */
  private followClose(): Float32Array {
    const n = Math.ceil((this.to - FROM) * 30) + 1;
    const want = new Float32Array(n * 3);
    const wide = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const look = this.closely(FROM + i / 30);
      want.set([look.x, look.y, look.z], i * 3);
      wide[i] = look.wide;
    }
    // as wide as anything within half a second asks for
    const opened = wide.map((_, i) => wide.subarray(Math.max(0, i - 15), i + 16).reduce((most, w) => Math.max(most, w), 0));
    const [place, width] = [blur(want, 7, 3), blur(opened, 10)];
    const out = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) out.set([...place.subarray(i * 3, i * 3 + 3), width[i]!], i * 4);
    return out;
  }
  /** Where the close view looks, and how many yards it takes in. */
  close(t: number): View {
    return this.lookAt((this.closeLooks ??= this.followClose()), t);
  }
  /** Names over the men who matter now, each once, with where to put it. */
  names(t: number): (Named & { x: number; y: number; z: number })[] {
    const out = new Map<Man, Named>();
    for (const n of this.play.named(t)) {
      if (n.k <= 0.01) continue;
      const had = out.get(n.man);
      if (had === undefined) out.set(n.man, { ...n });
      else {
        had.k = Math.max(had.k, n.k);
        if (n.note !== undefined && n.k > 0.5) had.note = n.note;
      }
    }
    return [...out.values()].map((n) => {
      const body = this.bodyOf(n.man);
      const { x, y, size } = this.now(body, t);
      // a little over the top of his head, also while he goes down, lies and gets up
      const { drop, length } = this.figureOf(body);
      return { ...n, x, y, z: 2.24 * size - drop[clamp(Math.round((t - FROM) * HZ), 0, length - 1)]! };
    });
  }
}
