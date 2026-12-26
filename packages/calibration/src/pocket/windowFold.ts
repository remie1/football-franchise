/**
 * ADR-089 THE THROWING-WINDOW STEP: WHAT IS COUNTED (M.29 R84, R88; AM-31 `rule.readers`). A renderer of the event
 * stream, one game at a time: each passer's dropbacks, pressure and sacks (the new count, R49), his aimed throws,
 * completions and interceptions, and the windows he threw into. The only things read off the rosters are each passer's
 * `accuracy`, `armStrength` and `touch` (match-engine.md §8.4's term). `PLAY_START.offense.window` is checked
 * against the tree on every dropback.
 */
import { getAttr, type MatchEventEnvelope, type PlayerState } from "@ff/contracts";
import type { Tunables } from "@ff/engine";
import { registryAttr } from "./freeRun.js";
import { judgmentDropbackOf } from "./judgmentFold.js";
import { playsOf, readDropback } from "./throwClass.js";

/** The three ratings of match-engine.md §8.4's term, by registry id. */
const ACCURACY = registryAttr("accuracy");
const ARM_STRENGTH = registryAttr("armStrength");
const TOUCH = registryAttr("touch");

export const WINDOW_CELL_KEYS = Object.freeze([
  "dropbacks", "pressured", "pressuredSacks", "sacks",
  // Throws at a target, a throwaway left out.
  "aimed", "completions", "interceptions",
  // Aimed throws with a QB_READ of the thrown man, and those read under 50 in actual openness.
  "aimedRead", "aimedUnder50",
] as const);
export type WindowCellKey = (typeof WINDOW_CELL_KEYS)[number];
export type WindowCell = Record<WindowCellKey, number>;

/** The tight window's line for the shown share (R88), on the actual openness the passer read. */
export const WINDOW_LINE = 50;

export interface PasserFacts {
  readonly team: string;
  readonly accuracy: number;
  readonly armStrength: number;
  readonly touch: number;
}

export interface WindowFold {
  /** By quarterback id: one league at one seed set is one season of each. */
  passers: Record<string, PasserFacts>;
  /** One entry per game, in the corpus's order, by quarterback id. */
  games: Record<string, WindowCell>[];
  /** Dropbacks whose `PLAY_START.offense.window` is not what the tree says. */
  windowKeyFaults: number;
  /** Contested catches naming the passer on a tree without part 2. */
  passerActorFaults: number;
}

export const emptyWindowCell = (): WindowCell => Object.fromEntries(WINDOW_CELL_KEYS.map((k) => [k, 0])) as WindowCell;
export const emptyWindowFold = (): WindowFold => ({ passers: {}, games: [], windowKeyFaults: 0, passerActorFaults: 0 });

type Rec = Readonly<Record<string, unknown>>;
const recOf = (v: unknown): Rec => (typeof v === "object" && v !== null ? (v as Rec) : {});

/** Whether `PLAY_START.offense.window` states what the tree's block says (absent without the block). */
export function windowKeyOk(payload: unknown, tunables: Tunables): boolean {
  const stated = recOf(recOf(payload)["offense"])["window"];
  const block = tunables.pocket.window;
  if (block === undefined) return stated === undefined;
  if (stated === undefined) return false;
  const w = recOf(stated);
  if (w["readTerm"] !== block.read.windowTerm) return false;
  if (w["contestTightLine"] !== (block.contest.windowTerm ? block.contest.tightLine : undefined)) return false;
  if (!block.sticks.on) return w["sticks"] === undefined;
  const sticks = recOf(w["sticks"]);
  return sticks["perYard"] === block.sticks.perYard && sticks["cap"] === block.sticks.cap && typeof sticks["lineToGain"] === "number";
}

/** One game into the fold. `playerOf` reads the game's rosters. */
export function foldWindowGame(fold: WindowFold, events: readonly MatchEventEnvelope[], tunables: Tunables, playerOf: (id: string) => PlayerState | undefined): void {
  const game: Record<string, WindowCell> = {};
  const part2 = tunables.pocket.window?.contest.windowTerm === true;
  for (const slice of playsOf(events)) {
    const d = readDropback(slice);
    if (d === undefined) continue;
    const id = d.start.quarterback;
    if (fold.passers[id] === undefined) {
      const p = playerOf(id);
      if (p === undefined) throw new Error(`the throwing-window fold: ${slice.playId}: passer ${id} is on neither roster`);
      const v = p.attributes.values;
      fold.passers[id] = { team: String(d.start.offenseTeam), accuracy: getAttr(v, ACCURACY), armStrength: getAttr(v, ARM_STRENGTH), touch: getAttr(v, TOUCH) };
    }
    const aimedThrow = d.throwTick !== undefined && d.throwawayTick === undefined && d.throwTarget !== undefined;
    let readActual: number | undefined;
    let thrown = false;
    for (const { event } of slice.events) {
      if (event.type === "PLAY_START") {
        if (!windowKeyOk(event.payload, tunables)) fold.windowKeyFaults += 1;
      } else if (event.type === "QB_READ") {
        if (!thrown && String(event.payload.target) === d.throwTarget) readActual = event.payload.actualOpenness;
      } else if (event.type === "THROW") thrown = true;
      else if (event.type === "CHECK" && !part2 && event.payload.checkKind === "contested_catch" && event.payload.actors.length > 2) fold.passerActorFaults += 1;
    }
    const c = judgmentDropbackOf(slice.events, d, false).counts;
    const cell = (game[id] ??= emptyWindowCell());
    cell.dropbacks += 1;
    cell.pressured += c.pressured;
    cell.pressuredSacks += c.pressuredSacks;
    cell.sacks += c.sacks;
    if (aimedThrow) {
      cell.aimed += 1;
      cell.completions += d.caught ? 1 : 0;
      cell.interceptions += d.intercepted ? 1 : 0;
      if (readActual !== undefined) {
        cell.aimedRead += 1;
        cell.aimedUnder50 += readActual < WINDOW_LINE ? 1 : 0;
      }
    }
  }
  fold.games.push(game);
}
