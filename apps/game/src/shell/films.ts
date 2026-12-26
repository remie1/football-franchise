/**
 * The films of games, kept so that they can be watched again (ADR-109 D8): the host has them only until the game is closed.
 * They are packed small and kept in the browser's IndexedDB, the newest few, with a map in memory in front of it: where the
 * browser keeps nothing (a private window), the map is all there is.
 */
import { useEffect, useState } from "react";
import type { GameId, GameView, ScheduleRow, TeamId, TeamLabel } from "@ff/contracts";
import { matchup } from "../scenes/notes.js";
import { ask, type Send } from "./useView.js";

export interface Film {
  key: string;
  view: GameView;
  /** What the final score meant for you; "" for a game that is not yours. */
  word: string;
}

interface Side {
  team: TeamId;
  score: number;
}
/** What a film goes by. The game's own id is the same in every franchise, so the two teams and the score are in it too. */
export const filmKey = (game: GameId, away: Side, home: Side): string => `${game} ${away.team} ${away.score} ${home.team} ${home.score}`;

/** The key of the film of a game on a team's schedule; "" before it is played. */
export function rowKey(us: TeamLabel, row: ScheduleRow): string {
  const { away, home } = matchup(us, row);
  if (away.score === undefined || home.score === undefined) return "";
  return filmKey(row.game, { team: away.team.team, score: away.score }, { team: home.team.team, score: home.score });
}

/** The same key, from the film itself. */
export function viewKey({ game, plays }: GameView): string {
  const score = game.result ?? plays.at(-1)?.end.score ?? { away: 0, home: 0 };
  return filmKey(game.game, { team: game.away.team, score: score.away }, { team: game.home.team, score: score.home });
}

// ---- packing ----

/** A film is some 840 KB as text, and some 50 KB squeezed. */
export type Packed = { gzip: ArrayBuffer } | { text: string };

export async function pack(view: GameView): Promise<Packed> {
  const text = JSON.stringify(view);
  if (typeof CompressionStream === "undefined") return { text };
  return { gzip: await new Response(new Blob([text]).stream().pipeThrough(new CompressionStream("gzip"))).arrayBuffer() };
}

/** Undefined for anything that is not a whole film. */
export async function unpack(packed: Packed): Promise<GameView | undefined> {
  try {
    const text = "text" in packed ? packed.text : await new Response(new Blob([packed.gzip]).stream().pipeThrough(new DecompressionStream("gzip"))).text();
    const view = JSON.parse(text) as Partial<GameView> | null;
    const { game, men, plays, drives, periods, lines } = view ?? {};
    const whole = game?.away !== undefined && game.home !== undefined && [men, plays, drives, periods, lines].every(Array.isArray);
    return whole ? (view as GameView) : undefined;
  } catch {
    return undefined;
  }
}

// ---- keeping ----

export const FILMS_KEPT = 60;
/** Which to let go, of keys given from the oldest: all but the newest `most`. */
export const beyond = <T>(oldestFirst: readonly T[], most: number): T[] => oldestFirst.slice(0, Math.max(0, oldestFirst.length - most));

interface Entry {
  key: string;
  word: string;
  /** Later films have larger numbers. */
  at: number;
  packed: Packed;
}

const DB = "ff-films";
const STORE = "films";
/** In the order they were kept, the oldest first. */
const memory = new Map<string, Entry>();
const told = new Set<() => void>();
let last = 0;
let opened: Promise<IDBDatabase> | null = null;

function database(): Promise<IDBDatabase> {
  opened ??= new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: "key" }).createIndex("at", "at");
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  }).catch((why: unknown) => {
    opened = null;
    throw why;
  });
  return opened;
}

/** One request of the database; undefined when the browser keeps no storage or the request fails. */
async function stored<T>(mode: IDBTransactionMode, act: (s: IDBObjectStore) => IDBRequest): Promise<T | undefined> {
  try {
    const db = await database();
    return await new Promise<T>((resolve, reject) => {
      const req = act(db.transaction(STORE, mode).objectStore(STORE));
      req.onsuccess = () => resolve(req.result as T);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return undefined;
  }
}

const find = async (key: string): Promise<Entry | undefined> => memory.get(key) ?? (await stored<Entry>("readonly", (s) => s.get(key)));

/** Told whenever the films kept are others. */
export function onFilms(listener: () => void): () => void {
  told.add(listener);
  return () => { told.delete(listener); };
}
const tell = (): void => told.forEach((listener) => listener());

export async function keptFilms(): Promise<ReadonlySet<string>> {
  const there = (await stored<string[]>("readonly", (s) => s.index("at").getAllKeys())) ?? [];
  const keys = [...there.filter((k) => !memory.has(k)), ...memory.keys()];
  return new Set(keys.slice(-FILMS_KEPT));
}

/** A film that is broken reads as none, and is let go. */
export async function readFilm(key: string): Promise<Film | undefined> {
  const entry = await find(key);
  if (entry === undefined) return undefined;
  const view = await unpack(entry.packed);
  if (view !== undefined) return { key, view, word: entry.word };
  memory.delete(key);
  await stored("readwrite", (s) => s.delete(key));
  tell();
  return undefined;
}

export async function keepFilm({ key, view, word }: Film): Promise<void> {
  try {
    const packed = await pack(view);
    // Kept again without a word, a film keeps the one it had.
    const said = word !== "" ? word : ((await find(key))?.word ?? "");
    const entry: Entry = { key, word: said, at: (last = Math.max(Date.now(), last + 1)), packed };
    memory.delete(key);
    memory.set(key, entry);
    for (const old of beyond([...memory.keys()], FILMS_KEPT)) memory.delete(old);
    tell();
    await stored("readwrite", (s) => {
      const put = s.put(entry);
      const all = s.index("at").getAllKeys();
      all.onsuccess = () => beyond(all.result, FILMS_KEPT).forEach((old) => s.delete(old));
      return put;
    });
  } catch (why) {
    console.warn("This game's film could not be kept.", why);
  }
}

/**
 * Keep the film of the last game your next opponent played. `quiet` is a send that shows nothing: the host has no plays
 * for a game from before this sitting, and that is nothing to tell anybody.
 */
export async function keepTheirs(quiet: Send, opponent: TeamId): Promise<void> {
  const season = await ask(quiet, "SCHEDULE", { team: opponent });
  const row = season?.games.filter((g) => g.result !== undefined).at(-1);
  if (season === undefined || row === undefined || (await keptFilms()).has(rowKey(season.team, row))) return;
  const view = await ask(quiet, "GAME", { game: row.game });
  if (view !== undefined) await keepFilm({ key: viewKey(view), view, word: "" });
}

/** The keys of the films there are, as they are now. */
export function useKeptFilms(): ReadonlySet<string> {
  const [films, setFilms] = useState<ReadonlySet<string>>(new Set<string>());
  useEffect(() => {
    let live = true;
    const read = (): void => void keptFilms().then((now) => { if (live) setFilms(now); });
    read();
    const stop = onFilms(read);
    return () => { live = false; stop(); };
  }, []);
  return films;
}
