/**
 * The time of what comes across the picture before and after a replay (wipe.ts draws it): when it covers everything, when the
 * picture under it is changed, how long it waits for that, and when it is over.
 */

import { clamp } from "./math.js";

/** How long it takes to cover the picture, how long it stays, and how long it takes to go, in seconds. */
const IN = 0.42;
const STAYS = 0.1;
export const LASTS = 2 * IN + STAYS;
/** So long after it begins it covers everything. */
export const COVERS = IN;

export class WipeClock {
  /** 0 to 1 while it is on its way. */
  k = 1;
  private then: (() => void | Promise<void>) | undefined;
  private waiting = false;
  /** Counts the times it has begun or been taken away: what one of them waited for says nothing of the next. */
  private turn = 0;

  get on(): boolean {
    return this.k < 1;
  }
  /** Everything is covered, and it waits for what comes under it. */
  get covers(): boolean {
    return this.waiting;
  }
  /** How much of it shows where it only fades in and out, 0 to 1. */
  get shade(): number {
    return clamp((Math.min(this.k, 1 - this.k) * LASTS) / IN, 0, 1);
  }

  /** Starts it. `then` is called once it covers everything; it stays there until that is done. */
  over(then: () => void | Promise<void>): void {
    this.off();
    this.k = 0;
    this.then = then;
  }
  /** Takes it away at once. */
  off(): void {
    this.turn++;
    this.k = 1;
    this.then = undefined;
    this.waiting = false;
  }
  draw(dt: number): void {
    if (!this.on || this.waiting) return;
    this.k = Math.min(1, this.k + dt / LASTS);
    const { then, turn } = this;
    if (then === undefined || this.k < 0.5) return;
    this.k = 0.5;
    this.then = undefined;
    this.waiting = true;
    const done = (): void => { if (turn === this.turn) this.waiting = false; };
    new Promise<void>((ok) => ok(then())).then(done, (why: unknown) => {
      console.warn("What should have come under the wipe did not, so the game goes on without it.", why);
      done();
    });
  }
}
