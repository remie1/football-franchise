/**
 * The plays of a game as they are shown (`Reel`), made in a worker while the ones before them run: the next ones ahead of time,
 * the last few kept for running them again.
 */
import type { GamePlay, GameView, TeamId } from "@ff/contracts";
import type { Movement } from "./pose.js";
import type { Reel } from "./reel.js";
import type { Bone } from "./skeleton.js";

/** What the worker is told: first the game, the bones and how they move, then which play to make. */
export type ReelAsk =
  | { kind: "GAME"; men: GameView["men"]; plays: GamePlay[]; home: TeamId; yours?: TeamId; bones: Bone[]; movement: Movement }
  | { kind: "REEL"; n: number };
export type ReelAnswer = { n: number; reel: Reel } | { n: number; failed: string };
/** What this needs of a worker: a real one, or a stand-in in tests. */
export interface ReelPort {
  postMessage(ask: ReelAsk): void;
  onmessage: ((e: { data: ReelAnswer }) => void) | null;
  terminate(): void;
}
/** How many are kept: each is some five megabytes. */
const KEPT = 6;

export class Reels {
  private readonly made = new Map<number, { reel: Promise<Reel>; tell: (answer: ReelAnswer) => void }>();

  constructor(private readonly port: ReelPort, { game, men, plays, yours }: GameView, bones: Bone[], movement: Movement) {
    port.onmessage = ({ data }) => this.made.get(data.n)?.tell(data);
    port.postMessage({ kind: "GAME", men, plays, home: game.home.team, ...(yours === undefined ? {} : { yours }), bones, movement });
  }

  /** A play's reel, once it is made. Rejects when the play could not be staged. */
  get(n: number): Promise<Reel> {
    const had = this.made.get(n);
    if (had !== undefined) {
      // the one asked for last is let go last
      this.made.delete(n);
      this.made.set(n, had);
      return had.reel;
    }
    let tell!: (answer: ReelAnswer) => void;
    const reel = new Promise<Reel>((ok, fail) => { tell = (a) => ("reel" in a ? ok(a.reel) : fail(new Error(a.failed))); });
    reel.catch(() => {});   // whoever shows it hears of it
    this.made.set(n, { reel, tell });
    this.port.postMessage({ kind: "REEL", n });
    for (const old of this.made.keys()) {
      if (this.made.size <= KEPT) break;
      // whoever still waits for it is let go too: it would never hear
      this.made.get(old)!.tell({ n: old, failed: "let go before it was made" });
      this.made.delete(old);
    }
    return reel;
  }

  free(): void {
    this.port.onmessage = null;
    this.port.terminate();
    this.made.clear();
  }
}

export const startReels = (game: GameView, bones: Bone[], movement: Movement): Reels =>
  new Reels(new Worker(new URL("../../worker/reelWorker.ts", import.meta.url), { type: "module" }) as unknown as ReelPort, game, bones, movement);
