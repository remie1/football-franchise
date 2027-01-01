/**
 * The way to the Stadium, for whoever plays a week: its pictures are sent for before your game, it comes up over everything once
 * the game has been played, and a game there is film of can be seen again.
 */
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import type { GameId, GameView, HubView } from "@ff/contracts";
import { sendFor } from "../gameday/files.js";
import { keepFilm, readFilm, rowKey, viewKey } from "./films.js";
import { STADIUM_FILES, Stadium, type OnField } from "./Stadium.js";
import { ask, type Send } from "./useView.js";

export interface StadiumDoor {
  /** Your game is about to be played. */
  expect(): void;
  /**
   * It has been played. Resolves when you have left the Stadium, with false when there was nothing to see. `word` is what the final
   * score means for you; `out` is told as soon as that score is.
   */
  visit(game: GameId, word: string, out: () => void): Promise<boolean>;
  /** Back to your last game of this sitting; absent before there was one. */
  again: (() => void) | undefined;
  /** See a kept game again (films.ts). */
  watch(film: string): void;
  /** You are there, or on the way there or back. */
  up: boolean;
}

/** The way back to your last game: that of this sitting, or else the film of it, if one was kept. */
export function lastGameDoor(door: StadiumDoor, hub: HubView, films: ReadonlySet<string>): (() => void) | undefined {
  if (door.again !== undefined) return door.again;
  const key = hub.lastGame === undefined ? "" : rowKey(hub.you.team, hub.lastGame);
  return films.has(key) ? () => door.watch(key) : undefined;
}
interface Visit {
  view: GameView;
  word: string;
  seen: boolean;
  stage: "COMING" | "HERE" | "LEAVING";
  out: () => void;
  left: () => void;
}
/** How long it takes to come up and to go, in milliseconds (stadium.css). */
const FADE = 450;

export function useStadium(send: Send, { field, small, replays, calm }: { field: OnField; small: boolean; replays: boolean; calm: boolean }): {
  door: StadiumDoor;
  /** It covers everything: whatever lies behind it need not be drawn. */
  covers: boolean;
  stadium: ReactNode;
  /** Another franchise: its games are not these. */
  clear: () => void;
} {
  const [visit, setVisit] = useState<Visit | null>(null);
  const [last, setLast] = useState<{ view: GameView; word: string }>();
  // `send` is another function each time the shell draws, and does the same.
  const asks = useRef(send);
  asks.current = send;
  const keys = useRef<Element | null>(null);
  // Counts what has been asked for, so that a film that is slow to read does not come up over something newer.
  const turn = useRef(0);

  const stage = visit?.stage;
  useEffect(() => {
    if (stage === undefined || stage === "HERE") return;
    const done = setTimeout(() => setVisit((v) => (v === null || stage === "LEAVING" ? null : { ...v, stage: "HERE" })), FADE);
    return () => clearTimeout(done);
  }, [stage]);

  const enter = useCallback((view: GameView, word: string, seen: boolean, out: () => void, left: () => void) => {
    keys.current = document.activeElement;
    setVisit({ view, word, seen, stage: "COMING", out, left });
  }, []);
  const show = useCallback(async (game: GameId, word: string, out: () => void): Promise<boolean> => {
    turn.current++;
    const view = await ask(asks.current, "GAME", { game });
    if (view === undefined) return false;
    setLast({ view, word });
    void keepFilm({ key: viewKey(view), view, word });   // not waited for: the week goes on
    await new Promise<void>((left) => enter(view, word, false, out, left));
    return true;
  }, [enter]);
  const leave = (): void => {
    if (visit === null || visit.stage === "LEAVING") return;
    setVisit({ ...visit, stage: "LEAVING" });
    visit.left();
    // the keyboard goes back to where it was
    requestAnimationFrame(() => { if (keys.current instanceof HTMLElement) keys.current.focus({ preventScroll: true }); });
  };
  const watch = (key: string): void => {
    const mine = ++turn.current;
    if (field === "YES") sendFor(STADIUM_FILES, small);
    void readFilm(key).then((film) => { if (film !== undefined && turn.current === mine) enter(film.view, film.word, true, () => {}, () => {}); });
  };
  const clear = useCallback(() => { turn.current++; setVisit(null); setLast(undefined); }, []);

  return {
    door: {
      expect: () => { turn.current++; if (field === "YES") sendFor(STADIUM_FILES, small); },
      visit: show,
      again: last === undefined ? undefined : () => enter(last.view, last.word, true, () => {}, () => {}),
      watch,
      up: visit !== null,
    },
    covers: stage === "HERE",
    stadium: visit === null ? null : <Stadium key={String(visit.view.game.game)} view={visit.view} word={visit.word} seen={visit.seen} field={field} small={small} replays={replays} calm={calm} leaving={visit.stage === "LEAVING"} onFinal={visit.out} onLeave={leave} />,
    clear,
  };
}
