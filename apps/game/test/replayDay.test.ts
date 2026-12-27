/**
 * Game day around a replay (ADR-108): when a big play is shown again and when not, and what the buttons do meanwhile. The page,
 * the camera and the worker are make-believe; the game, its plays and their movement are real.
 */
import type { GamePlay, GameView } from "@ff/contracts";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { GameDay } from "../src/gameday/GameDay.js";
import { Pace } from "../src/gameday/pace.js";
import { movesOf } from "../src/gameday/pose.js";
import { reelOf, type Reel } from "../src/gameday/reel.js";
import { isShownAgain } from "../src/gameday/replay.js";
import { skeletonsOf } from "../src/gameday/skeleton.js";
import type { View } from "../src/gameday/staged.js";
import { Squads } from "../src/gameday/units.js";
import type { Wipe } from "../src/gameday/wipe.js";
import { FILM, MOVEMENT, RIGS } from "./film.js";
import { element, page } from "./page.js";

const SACK = FILM.plays.findIndex((p) => p.end.by === "SACK");
/** Two plays on after it that are nothing much. */
const PLAIN = SACK + 1;
const squads = new Squads(FILM.men, FILM.plays);
const reels = new Map<number, Reel>();
beforeAll(() => {
  const skeletons = skeletonsOf(RIGS);
  const moves = movesOf(MOVEMENT);
  for (const n of [SACK, PLAIN, PLAIN + 1, 2]) reels.set(n, reelOf(FILM.plays[n]!, squads, FILM.game.home.team, skeletons, moves, FILM.yours));
}, 60_000);

const STEP = 1 / 30;
const heard = (): Promise<void> => new Promise((ok) => setTimeout(ok, 0));

/** A game day with a play on, and what the camera was told. `late` holds back the plays that are not yet made. */
async function game({ plays = FILM.plays, n = SACK, late = false }: { plays?: readonly GamePlay[]; n?: number; late?: boolean } = {}) {
  const day = new GameDay(element("div") as unknown as HTMLElement, "", { small: false });
  const camera: { again: ((t: number) => View) | undefined; loaded: GamePlay[]; final: boolean } = { again: undefined, loaded: [], final: false };
  const made: { n: number; come: () => void }[] = [];
  const view = { ...FILM, plays: [...plays] } as GameView;
  const show = {
    held: false, closeUp: false, from: 0,
    load(this: { from: number }, play: GamePlay, reel: Reel) { camera.loaded.push(play); this.from = reel.from; },
    replay: (look?: (t: number) => View) => { camera.again = look; },
    situation: () => ({ score: { away: 0, home: 0 }, seconds: 0, over: false }),
    draw: () => undefined,
    tv: () => {},
    close: () => { camera.final = true; },
  };
  const get = (i: number): Promise<Reel> => {
    const reel = reels.get(i) ?? reels.get(PLAIN)!;
    if (!late || i === n) return Promise.resolve(reel);
    return new Promise((ok) => made.push({ n: i, come: () => ok(reel) }));
  };
  Object.assign(day, { view, show, reels: { get, free: () => {} }, look: { hold: () => {}, free: () => {} }, pace: new Pace(view.plays) });
  const wipe = day["wipe"] as Wipe;
  wipe.teams(view.game);
  day.replays = true;
  day.run(true);
  await day["put"](n);
  /** So long on the page's clock, or until something is so. */
  const run = async (seconds: number, until: () => boolean = () => false): Promise<void> => {
    for (let t = 0; t < seconds && !until(); t += STEP) {
      day.step(STEP, t);
      await heard();
    }
  };
  const nearEnd = async (): Promise<void> => { day.seek(reels.get(n)!.to - 1, true); await run(0.3); };
  const replaying = async (): Promise<void> => { await nearEnd(); await run(3, () => day.now.phase === "REPLAY" && !wipe.on); };
  return { day, wipe, camera, made, run, nearEnd, replaying };
}

beforeEach(page);
afterEach(() => vi.unstubAllGlobals());

describe("a big play", () => {
  it("is shown again under the band, and then the next one comes out from under it", async () => {
    expect(isShownAgain(FILM.plays[SACK]!)).toBe(true);
    expect(isShownAgain(FILM.plays[PLAIN]!)).toBe(false);
    const { day, wipe, camera, run, replaying } = await game();
    await replaying();
    expect(day.now.phase).toBe("REPLAY");
    expect(camera.again).toBeDefined();
    expect(day.atStart).toBe(false);
    await run(12, () => day.now.n === PLAIN);
    expect([day.now.n, camera.again, camera.loaded.length]).toEqual([PLAIN, undefined, 2]);
    expect(wipe.on).toBe(true);
    await run(2);
    expect(wipe.on).toBe(false);
    expect(day.now.phase).not.toBe("REPLAY");
  }, 30_000);

  it("is not shown again with the switch off: the next play just comes", async () => {
    const { day, wipe, run, nearEnd } = await game();
    day.replays = false;
    await nearEnd();
    await run(3, () => wipe.on || day.now.n === PLAIN);
    expect([day.now.n, wipe.on]).toEqual([PLAIN, false]);
  });

  it("is never shown again while paused, or on a look back", async () => {
    const paused = await game();
    paused.day.seek(reels.get(SACK)!.to - 0.1);
    await paused.run(2);
    expect([paused.wipe.on, paused.day.now.n]).toEqual([false, SACK]);
    const back = await game();
    await back.day["put"](PLAIN);
    await back.day["put"](SACK);
    expect(back.day.now.back).toBe(true);
    await back.nearEnd();
    await back.run(3, () => back.wipe.on || back.day.now.n === PLAIN);
    expect([back.wipe.on, back.day.now.n]).toEqual([false, PLAIN]);
  });

  it("is shown again once: running it once more goes on to the next play", async () => {
    const { day, wipe, camera, run, replaying } = await game();
    await replaying();
    day.again();
    expect([camera.again, wipe.on]).toEqual([undefined, false]);
    day.seek(reels.get(SACK)!.to - 0.6, true);
    await run(3, () => wipe.on || day.now.n === PLAIN);
    expect([day.now.n, wipe.on, camera.again]).toEqual([PLAIN, false, undefined]);
  }, 30_000);

  it("is shown again anew when the whole game starts over", async () => {
    const { day, run, replaying } = await game();
    await replaying();
    day.start();
    await run(0.1);
    day["pace"].put(SACK);
    await day["put"](SACK);
    await replaying();
    expect(day.now.phase).toBe("REPLAY");
  }, 30_000);

  it("stands still while paused, band and replay, and goes on from there", async () => {
    const { day, wipe, run, nearEnd, replaying } = await game();
    await nearEnd();
    await run(0.3, () => wipe.on);
    const clock = wipe["clock"];
    await run(0.1);
    const k = clock.k;
    day.run(false);
    await run(2);
    expect(clock.k).toBe(k);
    day.run(true);
    await replaying();
    await run(1);
    const t = day["t"];
    day.run(false);
    await run(2);
    expect(day["t"]).toBe(t);
    day.run(true);
    await run(0.5);
    expect(day["t"]).toBeGreaterThan(t);
  }, 30_000);

  it("gives way to a touch of the time line, which goes to that moment", async () => {
    const { day, camera, run, replaying } = await game();
    await replaying();
    day.seek(1, true);
    expect([camera.again, day.now.phase]).toEqual([undefined, "LIVE"]);
    await run(0.5);
    expect(day["t"]).toBeGreaterThan(1);
    expect(day["t"]).toBeLessThan(2);
  }, 30_000);

  it("gives way at once to the buttons that go elsewhere, also before the band covers", async () => {
    for (const press of [(d: GameDay) => d.next(), (d: GameDay) => d.go(2), (d: GameDay) => d.finish()]) {
      for (const during of ["band", "replay"] as const) {
        const { day, wipe, camera, run, nearEnd, replaying } = await game();
        if (during === "replay") await replaying();
        else { await nearEnd(); await run(0.3, () => wipe.on); }
        press(day);
        await run(0.1);
        expect([day.now.n === SACK, camera.again, wipe.on]).toEqual([false, undefined, false]);
      }
    }
  }, 60_000);

  it("waits under the band for a play that is not made yet, also when the next one is asked for meanwhile", async () => {
    for (const press of [(d: GameDay) => d.next(), (d: GameDay) => d.go(2), () => {}]) {
      const { day, wipe, camera, made, run, replaying } = await game({ late: true });
      await replaying();
      await run(12, () => wipe.covers);
      expect(wipe.covers).toBe(true);
      await run(1);
      press(day);
      await run(1);
      // the old play does not show again
      expect([wipe.covers, day.now.n, camera.again !== undefined]).toEqual([true, SACK, true]);
      const wanted = made.at(-1)!;
      for (const reel of made.filter((m) => m !== wanted)) reel.come();
      await run(0.2);
      if (wanted.n !== PLAIN) expect([wipe.covers, day.now.n]).toEqual([true, SACK]);
      wanted.come();
      await run(2);
      expect([day.now.n, wipe.on, camera.again]).toEqual([wanted.n, false, undefined]);
    }
  }, 60_000);

  it("stays on the moment that was picked when the next play was already on its way", async () => {
    const { day, wipe, made, run, replaying } = await game({ late: true });
    await replaying();
    await run(12, () => wipe.covers);
    day.seek(1, true);
    for (const reel of made) reel.come();
    await run(0.5);
    expect([day.now.n, wipe.on, day.now.waiting]).toEqual([SACK, false, false]);
  }, 30_000);

  it("comes before the final score when it is the last play", async () => {
    const { day, wipe, camera, run, replaying } = await game({ plays: FILM.plays.slice(0, SACK + 1) });
    await replaying();
    expect(day.now.phase).toBe("REPLAY");
    await run(12, () => day.now.phase === "OVER");
    expect([day.now.phase, camera.final, wipe.on]).toEqual(["OVER", true, true]);
    // a press on the picture does not hold the band over the final score
    day.run(false);
    await run(2);
    expect(wipe.on).toBe(false);
  }, 30_000);

  it("ends as usual when the switch is turned off meanwhile, and keeps its speed in slow motion", async () => {
    const plain = await game();
    await plain.replaying();
    let steps = 0;
    await plain.run(14, () => (steps++, plain.day.now.n === PLAIN));
    const slow = await game();
    await slow.replaying();
    slow.day.slower(true);
    slow.day.replays = false;
    let slowed = 0;
    await slow.run(14, () => (slowed++, slow.day.now.n === PLAIN));
    expect([slow.day.now.n, slowed]).toEqual([PLAIN, steps]);
  }, 30_000);

  it("leaves nothing behind when the Stadium is left during the band", async () => {
    const { day, wipe, camera, made, run, replaying } = await game({ late: true });
    await replaying();
    await run(12, () => wipe.covers);
    day.free();
    for (const reel of made) reel.come();
    await heard();
    expect([wipe.on, camera.loaded.length]).toEqual([false, 1]);
  }, 30_000);
});
