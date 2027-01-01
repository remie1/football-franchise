/** The band across the picture around a replay: its time, without a page, and its elements on a make-believe one. */
import { afterEach, describe, expect, it, vi } from "vitest";
import { Wipe } from "../src/gameday/wipe.js";
import { COVERS, LASTS, WipeClock } from "../src/gameday/wipeClock.js";
import { FILM } from "./film.js";
import { page, type Made } from "./page.js";

const STEP = 1 / 60;
/** Lets promises that are settled be heard. */
const heard = (): Promise<void> => new Promise((ok) => setTimeout(ok, 0));
function run(clock: WipeClock | Wipe, seconds: number): void {
  for (let t = 0; t < seconds; t += STEP) clock.draw(STEP);
}
afterEach(() => vi.unstubAllGlobals());

describe("the band's time", () => {
  it("calls once when the picture is covered, and is over after that", async () => {
    const clock = new WipeClock();
    const then = vi.fn();
    expect(clock.on).toBe(false);
    clock.over(then);
    run(clock, COVERS - STEP);
    expect([clock.on, clock.covers, then.mock.calls.length]).toEqual([true, false, 0]);
    run(clock, 0.1);
    expect(then).toHaveBeenCalledTimes(1);
    expect(clock.shade).toBe(1);
    await heard();
    run(clock, LASTS);
    expect([clock.on, clock.covers, then.mock.calls.length]).toEqual([false, false, 1]);
  });

  it("waits, covering everything, for what takes long", async () => {
    const clock = new WipeClock();
    let come!: () => void;
    clock.over(() => new Promise<void>((ok) => { come = ok; }));
    run(clock, 10);
    await heard();
    expect([clock.on, clock.covers, clock.k]).toEqual([true, true, 0.5]);
    come();
    await heard();
    expect(clock.covers).toBe(false);
    run(clock, LASTS);
    expect(clock.on).toBe(false);
  });

  it("goes away all the same when what should have come fails, at once or later", async () => {
    const warned = vi.spyOn(console, "warn").mockImplementation(() => {});
    for (const then of [() => { throw new Error("no"); }, () => Promise.reject(new Error("no"))]) {
      const clock = new WipeClock();
      clock.over(then);
      expect(() => run(clock, COVERS + 0.1)).not.toThrow();
      await heard();
      run(clock, LASTS);
      expect([clock.on, clock.covers]).toEqual([false, false]);
    }
    expect(warned).toHaveBeenCalledTimes(2);
    warned.mockRestore();
  });

  it("says nothing more of what it waited for once it was taken away, also to the next one", async () => {
    const clock = new WipeClock();
    const first: (() => void)[] = [];
    clock.over(() => new Promise<void>((ok) => { first.push(ok); }));
    run(clock, 1);
    clock.off();
    expect([clock.on, clock.covers]).toEqual([false, false]);
    const then = vi.fn(() => new Promise<void>(() => {}));
    clock.over(then);
    run(clock, 1);
    first[0]!();
    await heard();
    expect([clock.covers, then.mock.calls.length]).toEqual([true, 1]);
    // taken away before it covered anything, nothing is called
    const late = vi.fn();
    clock.over(late);
    run(clock, COVERS / 2);
    clock.off();
    run(clock, 1);
    expect(late).not.toHaveBeenCalled();
  });

  it("stands still while no time goes by", () => {
    const clock = new WipeClock();
    clock.over(() => {});
    run(clock, 0.2);
    const k = clock.k;
    clock.draw(0);
    expect(clock.k).toBe(k);
  });
});

describe("the band on the page", () => {
  const { home, away } = FILM.game;
  const made = (teams = FILM.game): { wipe: Wipe; box: Made; layers: Made[]; stripes: Made[] } => {
    page();
    const wipe = new Wipe();
    wipe.teams(teams);
    const box = wipe.box as unknown as Made;
    return { wipe, box, layers: box.children.filter((c) => c.tag === "div"), stripes: box.children.filter((c) => c.tag === "i") };
  };

  it("has a layer for each team, made once, and shows the one of the team that did it", () => {
    const { wipe, box, layers } = made();
    expect(layers).toHaveLength(2);
    expect(box.hidden).toBe(true);
    expect(layers.map((l) => l.hidden)).toEqual([true, true]);
    const marks = layers.map((l) => l.children.map((img) => img.src));
    for (const team of [away, home, away]) {
      wipe.over(team.team, () => {});
      wipe.draw(STEP);
      expect(layers.map((l) => l.hidden)).toEqual(team === home ? [false, true] : [true, false]);
      wipe.off();
    }
    expect(layers.map((l) => l.children.map((img) => img.src))).toEqual(marks);
    expect(box.children.filter((c) => c.tag === "div")).toHaveLength(2);
  });

  it("is only the color for a team without a mark", () => {
    const { mark: _, ...plain } = home;
    const { wipe, layers } = made({ ...FILM.game, home: plain });
    expect(layers[0]!.children).toHaveLength(0);
    wipe.over(home.team, () => {});
    expect(() => wipe.draw(STEP)).not.toThrow();
  });

  it("sweeps across, and where less motion is asked for only fades, with nothing that moves", () => {
    const { wipe, box, layers, stripes } = made();
    const looks = () => ({ clip: layers[0]!.style["clipPath"], marks: layers[0]!.children.map((img) => img.style["transform"]) });
    const along = (): ReturnType<typeof looks>[] => [0.1, 0.1, 0.1].map((dt) => (wipe.draw(dt), looks()));
    wipe.over(home.team, () => {});
    const moving = along();
    expect(new Set(moving.map((m) => m.clip)).size).toBe(3);
    wipe.off();
    wipe.calm = true;
    wipe.over(home.team, () => new Promise<void>(() => {}));
    const shades: number[] = [];
    const still = [0.1, 0.1, 0.1, 0.1, 0.1].map((dt) => (wipe.draw(dt), shades.push(Number(box.style["opacity"])), looks()));
    expect(new Set(still.map((s) => JSON.stringify(s))).size).toBe(1);
    expect(still[0]!.clip).toBe("");
    expect(stripes.every((s) => s.hidden)).toBe(true);
    expect(shades).toEqual([...shades].sort((a, b) => a - b));
    expect(shades[0]).toBeLessThan(0.5);
    expect(shades.at(-1)).toBe(1);
  });
});
