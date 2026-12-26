/** Which play of a game is on, which comes after it, and of how many it has been said how they ended (ADR-108 D5, D6). */
import type { GamePlay } from "@ff/contracts";
import { bigAfter, nextDrive } from "./drives.js";

export class Pace {
  /** The play on the screen; as many as there are once the game is over. */
  n = 0;
  /** It goes from one big play to the next. */
  big = false;
  /** The play the game itself stands at, and whether it has said how it ended. */
  private live = 0;
  private done = false;
  constructor(private readonly plays: readonly GamePlay[]) {}

  /** An earlier play is being shown again: the game itself stands further on. */
  get back(): boolean {
    return this.n < this.live;
  }
  get told(): number {
    return this.live + (this.done ? 1 : 0);
  }
  /** The play that comes after this one. After a look back the game goes on where it stood. */
  get next(): number {
    if (this.back && !this.done) return this.live;
    return this.big ? bigAfter(this.plays, this.live) : this.live + 1;
  }
  get nextDrive(): number {
    return nextDrive(this.plays, this.live);
  }

  put(n: number): void {
    this.n = n;
    if (n <= this.live) return;
    this.live = n;
    this.done = false;
  }
  /** The play on the screen has said how it ended. */
  tells(): void {
    if (!this.back) this.done = this.live < this.plays.length;
  }
  /** The whole game from its beginning. */
  start(): void {
    this.n = this.live = 0;
    this.done = false;
  }
  finish(): void {
    this.put(this.plays.length);
  }
}
