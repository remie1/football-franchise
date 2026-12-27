/** Puts a play from the film on the field: its men where they line up, and the play tried until every man the film names is where he is needed. */
import type { GamePlay } from "@ff/contracts";
import { Kickoff, PlaceKick, Punt } from "./kick.js";
import { Man, type Entry } from "./man.js";
import { PassPlay } from "./pass.js";
import type { Spot } from "./path.js";
import type { Learned, Play } from "./play.js";
import { RunPlay } from "./run.js";
import { onTheField, type Squads } from "./units.js";

/** How often a play is tried. */
const TRIES = 5;

function atTheSnap(film: GamePlay, squads: Squads): Entry[] {
  const { offense = [], defense = [] } = film.snap ?? {};
  return [...offense.map((s) => ({ ...s, side: "ball" as const })), ...defense.map((s) => ({ ...s, side: "other" as const }))].flatMap(({ player, x, y, stance, moving, side }) => {
    const who = squads.find(player);
    if (who === undefined) return [];
    return [{
      who, side, home: [y, x] as const, down: stance === "DOWN", jobs: film.jobs.filter((j) => j.player === player),
      ...(moving === undefined ? {} : { moving: [moving.dy * moving.yardsPerSecond, moving.dx * moving.yardsPerSecond] as const }),
    }];
  });
}
const KINDS = { RUN: RunPlay, PASS: PassPlay, KICKOFF: Kickoff, PUNT: Punt, FIELD_GOAL: PlaceKick, EXTRA_POINT: PlaceKick } as const;

/** `benches`: on which side each team has its bench, 1 to the offense's right; `seen`: where the camera sits. */
export function stage(film: GamePlay, squads: Squads, benches: Play["benches"] = { ball: 1, other: -1 }, seen?: Spot): Play {
  const learned: Learned = { over: new Map(), early: new Map(), slower: 1 };
  const entries = film.snap === undefined ? onTheField(film, squads) : atTheSnap(film, squads);
  for (let tries = 1; ; tries++) {
    const play: Play = new KINDS[film.kind](film, entries.map((e) => new Man(e)), learned);
    play.benches = benches;
    play.seen = seen;
    play.run();
    play.tries = tries;
    if (play.learn() && tries < TRIES) continue;
    play.settle();
    return play;
  }
}
