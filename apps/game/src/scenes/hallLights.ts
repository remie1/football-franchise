/**
 * The lights of the great hall: which rooms behind its glass have theirs on, and the change from one of the
 * hall's own lights (sun, gray, night) to the next without ever holding more than two of them.
 */
import { createRng } from "@ff/contracts";
import type { Fader, Plate } from "./plates.js";

/** The rooms with a light of their own, in the order the hall's maps number them from 1. */
export const LIGHTS = [
  "draft", "film", "weight", "gm", "staff", "training", "indoor", "owner", "coaches", "locker", "press", "video",
  "far-1", "far-2", "far-3", "far-4", "trophies",
] as const;
/** One more than there are lights: number 0 is no room at all. */
export const NUMBERS = LIGHTS.length + 1;

/** How much light each number is to have: 1 or 0. With `names` absent, all are on. */
export const lightsOn = (names?: readonly string[]): number[] => ["", ...LIGHTS].map((n) => (names === undefined || names.includes(n) ? 1 : 0));

/** Seconds before each light changes: one that comes on is quick, and they go out one after the other, as people go home. */
export function waits(from: ArrayLike<number>, to: readonly number[]): number[] {
  const rng = createRng("hall-lights");
  return to.map((on, i) => {
    const r = rng.next();
    if (Math.abs(on - from[i]!) < 0.01) return 0;
    return on === 1 ? r * 1.2 : 2.4 + r * 8;
  });
}

export class RoomLights {
  readonly power = new Float32Array(NUMBERS).fill(1);
  private goal: readonly number[] = lightsOn();
  private wait: number[] = new Array<number>(NUMBERS).fill(0);

  to(goal: readonly number[], cut: boolean): void {
    if (cut) {
      this.goal = goal;
      this.power.set(goal);
      this.wait.fill(0);
    } else if (goal.some((v, i) => v !== this.goal[i])) {
      this.goal = goal;
      this.wait = waits(this.power, goal);
    }
  }

  step(dt: number): void {
    this.goal.forEach((on, i) => {
      if ((this.wait[i]! -= dt) <= 0) this.power[i]! += Math.min(dt / 0.35, Math.max(-dt / 0.12, on - this.power[i]!));
    });
  }
}

/**
 * A fader whose pictures are large: one is made at a time, and a fade that is under way is brought to its
 * end first, so that no more than the one showing and the one coming are ever held.
 */
export class Changes<K extends string, P extends Plate> {
  private busy: Promise<void> = Promise.resolve();
  private asked = 0;

  constructor(private readonly fader: Fader<K, P>) {}

  /** Fade to this one, or with `cut` show it at once. One that is overtaken while it waits its turn is never made. */
  show(key: K, cut: boolean): Promise<void> {
    const mine = ++this.asked;
    return this.turn(async () => { if (mine === this.asked) await this.fader.show(key, cut); });
  }
  /** Make what shows again. */
  renew(cut: boolean): Promise<void> {
    return this.turn(() => this.fader.renew(cut));
  }

  private turn(what: () => Promise<void>): Promise<void> {
    const done = this.busy.then(async () => {
      if (this.fader.next !== this.fader.now) this.fader.step(1, 1);
      await what();
    });
    this.busy = done.catch(() => {});
    return done;
  }
}
