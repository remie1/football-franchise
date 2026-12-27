/** One of the men on the field while his play is being staged: where he is now, and what he is doing. */
import type { GameMan, PlayerId, PlayJob, Position } from "@ff/contracts";
import { HZ, Track, type Act, type Arms, type Frame, type Hold } from "./body.js";
import { buildOf, isLineman, legsOf } from "./builds.js";
import { clamp, ownNumber, wrap } from "./math.js";
import type { Legs, Spot } from "./path.js";
import { GUN, HANDS_ON_KNEES, READY, SPLIT, THREE_POINT, UNDER_CENTER, mirror, type Pose } from "./pose.js";
import type { BodyName } from "./skeleton.js";

const DT = 1 / HZ;

/** As far apart as two men get a hand on each other, and as far as they still hold on, in yards. */
export const HANDS_REACH = { chest: [1.35, 1.45], hips: [1.6, 2] } as const;
/** Hands come up over this long, and let go over this long. */
const UP = 0.15;
const OFF = 0.2;

/** With the ball when the play starts, or without it. */
export type SideOfBall = "ball" | "other";
export type Job<K extends PlayJob["kind"]> = Extract<PlayJob, { kind: K }>;

export interface Entry {
  who: GameMan;
  side: SideOfBall;
  home: Spot;
  /** A hand on the ground. */
  down: boolean;
  /** Yards a second he moves at the snap, if he does. */
  moving?: Spot;
  jobs: readonly PlayJob[];
  set?: Pose;
}

/** Somebody on the field who moves: a player, or an official. */
export abstract class Mover implements Frame {
  abstract readonly set: Pose;
  u: number;
  r: number;
  vu = 0;
  vr = 0;
  turn = 0;
  act: Act = "stance";
  k = 0;
  /** Where he looks, measured as `turn`; not a number when nothing holds his eyes. */
  eyes = Number.NaN;
  arms: Arms | null = null;
  armsOn = 0;
  hop = 0;
  /** The man he wants his hands on this moment, what of him, and how much of his arms goes into it. */
  on: Mover | null = null;
  hold: Hold | null = null;
  holdOn = 0;
  /** Whom he really has them on: hands that are no longer asked for stay on their man while they fade. */
  held: Mover | null = null;
  private heldHold: Hold | null = null;
  private heldOn = 0;
  /** How he pushes: as a man who keeps another off the passer, or one who wants past him; "" as anybody. */
  pushes: "" | "keeps" | "rushes" = "";
  /** How far he bends into the man he pushes (0 to 1), eased from moment to moment. */
  private lean = 0.5;
  /** His number in the play's row of men. */
  nth = -1;
  /** He is where the film has him this moment: whoever stands there makes room. */
  placed = false;
  /** He goes straight through whoever is in his way. */
  shoves = false;

  constructor(readonly home: Spot, readonly legs: Legs, readonly body: BodyName, readonly size: number, readonly girth: number, readonly own: number) {
    [this.u, this.r] = home;
  }

  get spot(): Spot {
    return [this.u, this.r];
  }
  get speed(): number {
    return Math.hypot(this.vu, this.vr);
  }
  /** Which way he is going, measured as `turn`. */
  get going(): number {
    return Math.atan2(-this.vr, this.vu);
  }
  toward([u, r]: Spot): number {
    return Math.atan2(this.r - r, u - this.u);
  }
  from([u, r]: Spot): number {
    return Math.hypot(this.u - u, this.r - r);
  }

  /** Runs for a place: at most `top`, easing in over `arrive` yards; `push` is how hard he can start, stop and cut. */
  steer([u, r]: Spot, top: number, { arrive = 0.6, push = this.legs.first }: { arrive?: number; push?: number } = {}): void {
    const [du, dr] = [u - this.u, r - this.r];
    const far = Math.hypot(du, dr);
    const want = far < arrive * 2 ? top * (far / (arrive * 2)) : top;
    const [wu, wr] = far > 0.02 ? [(du / far) * want, (dr / far) * want] : [0, 0];
    let [au, ar] = [(wu - this.vu) * 7, (wr - this.vr) * 7];
    const asks = Math.hypot(au, ar);
    const slows = au * this.vu + ar * this.vr < 0;
    const most = slows ? push * 1.45 : push * (1 - 0.62 * Math.min(1, this.speed / this.legs.top)) + 1.4;
    if (asks > most) [au, ar] = [(au * most) / asks, (ar * most) / asks];
    this.vu += au * DT;
    this.vr += ar * DT;
    this.u += this.vu * DT;
    this.r += this.vr * DT;
  }
  /** Is at a place, whatever it takes. */
  put([u, r]: Spot): void {
    const [vu, vr] = [(u - this.u) / DT, (r - this.r) / DT];
    const over = Math.max(1, Math.hypot(vu, vr) / 11);
    [this.vu, this.vr] = [vu / over, vr / over];
    [this.u, this.r] = [u, r];
    this.placed = true;
  }
  /** Runs out what is left of his speed. */
  coast(keeps = 0.965): void {
    this.vu *= keeps;
    this.vr *= keeps;
    this.u += this.vu * DT;
    this.r += this.vr * DT;
  }
  /** Turns, at most `rate` radians a second. */
  face(turn: number, rate = 8): void {
    this.turn = wrap(this.turn + clamp(wrap(turn - this.turn), -rate * DT, rate * DT));
  }
  /** Faces the way he runs, or a place when he hardly moves. */
  faceOn(spot: Spot, rate = 8, from = 1.4): void {
    this.face(this.speed > from ? this.going : this.toward(spot), rate);
  }

  /** Bends into the man he pushes, who is `far` yards off: the farther, the lower. */
  bends(far: number): void {
    const to = this.pushes === "keeps" ? 0.3 : this.pushes === "rushes" ? clamp(0.7 + (far - 1.1) * 1.2, 0.5, 0.9) : clamp(0.5 + (far - 1.1) * 1.5, 0.3, 0.8);
    this.lean += (to - this.lean) * 6 * DT;
    this.k = this.lean;
  }
  does(act: Act, k = 0): void {
    this.act = act;
    this.k = k;
  }
  /** Has his hands on another man: `much` of his arms goes into it (0 to 1). */
  grips(man: Mover, hold: Hold, much = 1): void {
    [this.on, this.hold, this.holdOn] = [man, hold, much];
  }
  /** A new moment: his eyes, arms and feet are his own again until somebody says otherwise. */
  begin(): void {
    this.eyes = Number.NaN;
    this.arms = null;
    this.armsOn = 0;
    this.hop = 0;
    [this.on, this.hold, this.holdOn] = [null, null, 0];
    this.placed = false;
    this.shoves = false;
    this.pushes = "";
  }
  /** His hands come up, or let go, toward what is asked of them. */
  private handsOn(): void {
    const { on, hold } = this;
    const asks = on !== null && hold !== null && this.from(on.spot) <= HANDS_REACH[hold][1];
    if (asks && (this.heldOn === 0 || (this.held === on && this.heldHold === hold))) {
      [this.held, this.heldHold] = [on, hold];
      this.heldOn = this.heldOn < this.holdOn ? Math.min(this.holdOn, this.heldOn + DT / UP) : Math.max(this.holdOn, this.heldOn - DT / OFF);
    } else this.heldOn = Math.max(0, this.heldOn - DT / OFF);
    if (this.heldOn < 1e-3) [this.held, this.heldHold, this.heldOn] = [null, null, 0];
  }
  record(track: Track, i: number): void {
    track.u[i] = this.u;
    track.r[i] = this.r;
    track.turn[i] = this.turn;
    track.act[i] = this.act;
    track.k[i] = this.k;
    track.eyes[i] = this.eyes;
    track.arms[i] = this.arms;
    track.armsOn[i] = this.armsOn;
    track.hop[i] = this.hop;
    this.handsOn();
    track.on[i] = this.held?.nth ?? -1;
    track.hold[i] = this.heldHold;
    track.holdOn[i] = this.heldOn;
  }
}

export class Man extends Mover {
  readonly id: PlayerId;
  readonly who: GameMan;
  readonly side: SideOfBall;
  readonly position: Position;
  readonly moving: Spot | undefined;
  readonly lineman: boolean;
  readonly set: Pose;
  /** Which way he faces while he waits for the ball to be put in play. */
  waits: number;
  readonly jobs: readonly PlayJob[];
  /** When he went down (or left his feet for good), and whether on his back. */
  fell: number | undefined;
  floored = false;

  constructor({ who, side, home, down, moving, jobs, set }: Entry) {
    const { body, size, girth } = buildOf(who);
    super(home, legsOf(who.position), body, size, girth, ownNumber(String(who.player)));
    this.id = who.player;
    this.who = who;
    this.side = side;
    this.position = who.position;
    this.moving = moving;
    this.lineman = isLineman(who.position);
    this.jobs = jobs;
    this.waits = side === "ball" ? 0 : Math.PI;
    this.turn = this.waits;
    this.set = set ?? this.lineUp(down);
  }

  private lineUp(down: boolean): Pose {
    const right = this.r > 0;
    if (this.position === "QB") return this.home[0] < -3 ? GUN : UNDER_CENTER;
    if (down) return right ? mirror(THREE_POINT) : THREE_POINT;
    if (this.side === "ball" && Math.abs(this.r) > 5) return right ? mirror(SPLIT) : SPLIT;
    if (this.side === "ball" && this.home[0] < -3) return HANDS_ON_KNEES;
    return READY;
  }

  job<K extends PlayJob["kind"]>(kind: K): Job<K> | undefined {
    return this.jobs.find((j): j is Job<K> => j.kind === kind);
  }
  /** Outward from the ball: 1 to the offense's right, -1 to its left. */
  get out(): number {
    return this.home[1] < 0 ? -1 : 1;
  }
}
