/** Stages a game's plays off the page's main thread, one after the other as they are asked for (ADR-108 D3). */
import type { GameView } from "@ff/contracts";
import { movesOf, type Moves } from "../src/gameday/pose.js";
import { reelOf, rowsOf } from "../src/gameday/reel.js";
import type { ReelAnswer, ReelAsk } from "../src/gameday/reels.js";
import { skeletonsOf, type Skeletons } from "../src/gameday/skeleton.js";
import { Squads } from "../src/gameday/units.js";

let told: (Extract<ReelAsk, { kind: "GAME" }> & { squads: Squads; skeletons: Skeletons; moves: Moves }) | undefined;
const answer = (a: ReelAnswer, hands: Transferable[] = []): void => (self as unknown as Worker).postMessage(a, hands);

self.onmessage = ({ data: ask }: MessageEvent<ReelAsk>) => {
  if (ask.kind === "GAME") {
    told = { ...ask, squads: new Squads(ask.men as GameView["men"], ask.plays), skeletons: skeletonsOf(ask.rigs), moves: movesOf(ask.movement) };
    return;
  }
  const { n } = ask;
  try {
    const reel = reelOf(told!.plays[n]!, told!.squads, told!.home, told!.skeletons, told!.moves, told!.yours);
    answer({ n, reel }, rowsOf(reel));
  } catch (e) {
    answer({ n, failed: e instanceof Error ? e.message : String(e) });
  }
};
