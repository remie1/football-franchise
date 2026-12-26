/** The films of games (shell/films.ts): what they go by, how they are packed, how many are kept, and what a broken one reads as. */
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { GameView, HostReply, ScheduleRow } from "@ff/contracts";
import { matchup } from "../src/scenes/notes.js";
import { FILMS_KEPT, beyond, filmKey, keepFilm, keepTheirs, keptFilms, onFilms, pack, readFilm, rowKey, unpack, viewKey } from "../src/shell/films.js";
import { Stadium } from "../src/shell/Stadium.js";
import { lastGameDoor, type StadiumDoor } from "../src/shell/useStadium.js";
import type { Send } from "../src/shell/useView.js";
import { FILM } from "./film.js";
import { THEM, US, at, hub, row, schedule } from "./officeViews.js";

/** The filmed game with another score, so that it goes by another key. */
const other = (n: number): GameView => ({ ...FILM, game: { ...FILM.game, result: { away: n, home: 0 } } });
const film = (n: number, word = "") => ({ key: viewKey(other(n)), view: other(n), word });

describe("what a film goes by", () => {
  it("is the same from the film and from the row on either team's schedule", () => {
    for (const home of [true, false]) {
      const mine = row("REGULAR", 9, { home, score: [24, 17] });
      const { away, home: there } = matchup(US, mine);
      const view = { ...FILM, game: { ...FILM.game, game: mine.game, away: away.team, home: there.team, result: { away: away.score!, home: there.score! } } };
      expect(rowKey(US, mine)).toBe(viewKey(view));
      expect(rowKey(US, mine)).toBe(filmKey(mine.game, { team: away.team.team, score: away.score! }, { team: there.team.team, score: there.score! }));
    }
  });
  it("is nothing before the game is played", () => expect(rowKey(US, row("REGULAR", 9))).toBe(""));
  it("takes the score of the last play where the game has no result", () => {
    const { result, ...game } = FILM.game;
    expect(viewKey({ ...FILM, game })).toBe(viewKey(FILM));
  });
});

describe("packing", () => {
  it("makes a film much smaller and gives it back whole", async () => {
    const packed = await pack(FILM);
    expect("gzip" in packed && packed.gzip.byteLength < JSON.stringify(FILM).length / 5).toBe(true);
    expect(await unpack(packed)).toEqual(FILM);
  });
  it("keeps plain text where the browser cannot squeeze", async () => {
    vi.stubGlobal("CompressionStream", undefined);
    const packed = await pack(FILM);
    vi.unstubAllGlobals();
    expect("text" in packed).toBe(true);
    expect(await unpack(packed)).toEqual(FILM);
  });
  it("reads a broken or half-written film as none", async () => {
    const half = await pack(FILM);
    if (!("gzip" in half)) throw new Error("not squeezed");
    expect(await unpack({ gzip: half.gzip.slice(0, half.gzip.byteLength / 2) })).toBeUndefined();
    expect(await unpack({ text: JSON.stringify(FILM).slice(0, 1000) })).toBeUndefined();
    expect(await unpack({ text: "null" })).toBeUndefined();
    expect(await unpack({ text: JSON.stringify({ game: FILM.game, plays: [] }) })).toBeUndefined();
  });
});

describe("how many are kept", () => {
  it("lets the oldest go", () => {
    expect(beyond([1, 2, 3, 4, 5], 3)).toEqual([1, 2]);
    expect(beyond([1, 2], 3)).toEqual([]);
  });

  // With no database here, as in a private window, the map in memory is all there is.
  it("keeps the newest sixty, in memory where the browser keeps nothing", async () => {
    const heard = vi.fn();
    const stop = onFilms(heard);
    for (let n = 1; n <= FILMS_KEPT + 2; n++) await keepFilm(film(n));
    stop();
    const kept = await keptFilms();
    expect(kept.size).toBe(FILMS_KEPT);
    expect([kept.has(film(1).key), kept.has(film(2).key), kept.has(film(3).key), kept.has(film(FILMS_KEPT + 2).key)]).toEqual([false, false, true, true]);
    expect(await readFilm(film(1).key)).toBeUndefined();
    expect(heard).toHaveBeenCalledTimes(FILMS_KEPT + 2);
  });

  it("gives a film back with its word, which a second keeping without one leaves", async () => {
    await keepFilm(film(100, "Cleveland Foundry 5-4"));
    await keepFilm(film(100));
    expect(await readFilm(film(100).key)).toEqual(film(100, "Cleveland Foundry 5-4"));
  });
});

describe("the next opponent's last game", () => {
  const theirs = schedule([row("REGULAR", 1, { opponent: US, score: [3, 10] }), row("REGULAR", 2, { opponent: US, score: [21, 14] }), row("REGULAR", 3)]);
  const last = theirs.games[1]!;
  const view: GameView = { ...FILM, game: { ...FILM.game, game: last.game, away: US, home: THEM, result: { away: 14, home: 21 } } };
  const host = (game: HostReply): { send: Send; asked: string[] } => {
    const asked: string[] = [];
    return {
      asked,
      send: async (command) => {
        if (command.kind !== "VIEW") throw new Error("only views are asked for");
        asked.push(`${command.window} ${String(command.window === "GAME" ? command.game : (command as { team?: string }).team)}`);
        return command.window === "SCHEDULE" ? { kind: "VIEW", view: { window: "SCHEDULE", view: { ...theirs, team: THEM } } } : game;
      },
    };
  };

  it("says nothing and keeps nothing when the host has no plays for it", async () => {
    const { send, asked } = host({ kind: "ERROR", message: "Its film is not kept." });
    await keepTheirs(send, THEM.team);
    expect(asked).toEqual(["SCHEDULE them", `GAME ${last.game}`]);
    expect((await keptFilms()).has(viewKey(view))).toBe(false);
  });
  it("is asked for, kept without a word, and not asked for again", async () => {
    const first = host({ kind: "VIEW", view: { window: "GAME", view } });
    await keepTheirs(first.send, THEM.team);
    expect(viewKey(view)).toBe(rowKey(THEM, last));
    expect(await readFilm(viewKey(view))).toMatchObject({ word: "", view: { game: { game: last.game } } });
    const second = host({ kind: "ERROR", message: "" });
    await keepTheirs(second.send, THEM.team);
    expect(second.asked).toEqual(["SCHEDULE them"]);
  });
});

describe("the way back to your last game", () => {
  const last = row("REGULAR", 2, { score: [21, 14] });
  const door = (again?: () => void): StadiumDoor => ({ again, watch: vi.fn(), expect: () => {}, visit: async () => false, up: false });

  it("is this sitting's where there was one", () => {
    const again = (): void => {};
    expect(lastGameDoor(door(again), hub(at(2), { lastGame: last }), new Set())).toBe(again);
  });
  it("is the kept film after a franchise is loaded, and absent without one", () => {
    const stadium = door();
    const now = hub(at(2), { lastGame: last });
    expect(lastGameDoor(stadium, now, new Set())).toBeUndefined();
    expect(lastGameDoor(stadium, hub(at(1)), new Set([rowKey(US, last)]))).toBeUndefined();
    lastGameDoor(stadium, now, new Set([rowKey(US, last)]))!();
    expect(stadium.watch).toHaveBeenCalledWith(rowKey(US, last));
  });
});

describe("a film of two other teams at the Stadium", () => {
  it.each(["NO", "ASKED", "YES"] as const)("says nothing of you (field %s)", (field) => {
    vi.stubGlobal("window", { matchMedia: () => ({ matches: false }) });
    vi.stubGlobal("localStorage", { getItem: () => null, setItem: () => {} });
    const { yours, ...view } = FILM;
    const html = renderToStaticMarkup(createElement(Stadium, { view, word: "", seen: true, field, small: false, leaving: false, onFinal: () => {}, onLeave: () => {} }));
    vi.unstubAllGlobals();
    expect(html.replace(/<[^>]+>/g, " ")).not.toMatch(/\b(you|your|we)\b/i);
  });
});
