/** ADR-106 D10, the team's color in the office: the rules of paint, whose color shows where, and pictures made again. */
import { describe, expect, it, vi } from "vitest";
import type { TeamLabel } from "@ff/contracts";
import { airNotes, type AirNotes } from "../src/scenes/notes.js";
import { office, onTv } from "../src/scenes/office.js";
import { dress, lightOf, type Dress, type Paint } from "../src/scenes/paint.js";
import { Fader } from "../src/scenes/plates.js";
import { roomColor } from "../src/shell/roomColor.js";
import type { SavedSlot } from "../src/shell/saves.js";
import { THEM, US, at, hub, row } from "./officeViews.js";

const painted = (t: TeamLabel, primary: string): TeamLabel => ({ ...t, colors: { primary, secondary: "#ffffff" } });
const MINE = painted(US, "#111111");
const THEIRS = painted(THEM, "#222222");

describe("a paint's color", () => {
  it("is read as light", () => {
    expect(lightOf("#000000")).toEqual([0, 0, 0]);
    expect(lightOf("#ffffff")).toEqual([1, 1, 1]);
    for (const v of lightOf("#808080")) expect(v).toBeCloseTo(0.2158, 3);
  });
  it("dresses nothing without paints or without a color in hex", () => {
    const paints = onTv("gameday").paints;
    expect(dress(paints, "#C8102E")).toEqual({ paints, color: "#C8102E" });
    for (const color of [undefined, "", "red", "#fff", "#c8102e00", "#gggggg"]) expect(dress(paints, color)).toBeUndefined();
    expect(dress(undefined, "#c8102e")).toBeUndefined();
    expect(dress([], "#c8102e")).toBeUndefined();
  });
  it("may be the team's second one, and a paint that asks for it stays as it was for a team without one", () => {
    const first: Paint = { of: "blue", red: [0.4, 0.5], other: [-1, 0, 0.5, 0.6], old: 0.05 };
    const trim: Paint = { of: "red", gets: "second", red: [0.28, 0.38], other: [-1, 0, 0.08, 0.16], old: 0.2 };
    expect(dress([first, trim], "#123456", { second: "#fedcba" })).toEqual({ paints: [first, trim], color: "#123456", second: "#fedcba" });
    expect(dress([first], "#123456", { second: "#fedcba" })).toEqual({ paints: [first], color: "#123456" });
    for (const second of [undefined, "", "gold"]) {
      expect(dress([first, trim], "#123456", { second })).toEqual({ paints: [first], color: "#123456" });
      expect(dress([trim], "#123456", { second })).toBeUndefined();
    }
    expect(dress([first, trim], undefined, { second: "#fedcba" })).toBeUndefined();
  });
});

describe("what goes with the paints", () => {
  const cloth: Paint = { of: "blue", red: [0.4, 0.5], other: [-1, 0, 0.5, 0.6], old: 0.05 };
  it("is told only where there is something to paint", () => {
    expect(dress([cloth], "#123456", { part: 0.8, fine: true, runs: 0.25 })).toEqual({ paints: [cloth], color: "#123456", part: 0.8, fine: true, runs: 0.25 });
    expect(dress([cloth], "#123456", { fine: false })).toEqual({ paints: [cloth], color: "#123456" });
    const signs = [{ art: {} as HTMLCanvasElement, at: [[0, 0], [1, 0], [1, 1], [0, 1]], old: 0.02 }] as unknown as Dress["signs"] & object;
    expect(dress([cloth], undefined, { runs: 0.25, signs })).toEqual({ paints: [], color: "#000000", signs });
  });
});

describe("the paints of the office's pictures", () => {
  const room = office("");
  const films: AirNotes["film"][] = ["gameday", "practice", "stadium"];
  const pictures: [string, readonly Paint[]][] = [
    ...Object.entries(room.lights).map(([n, l]): [string, readonly Paint[]] => [n, l.paints!]),
    ...Object.entries(room.outside.views).map(([n, v]): [string, readonly Paint[]] => [`view ${n}`, v.paints!]),
    ...films.map((f): [string, readonly Paint[]] => [`tv ${f}`, onTv(f).paints]),
  ];
  const rising = (limits: readonly number[]): void => expect(limits).toEqual([...limits].sort((a, b) => a - b));

  it.each(pictures)("fit the shader: %s", (_, paints) => {
    expect(paints.length).toBeGreaterThan(0);
    expect(paints.length).toBeLessThanOrEqual(4);
    // One mask a picture.
    expect(new Set(paints.flatMap((p) => (p.outline === undefined ? [] : [p.outline]))).size).toBeLessThanOrEqual(1);
    for (const p of paints) {
      for (const limits of [p.red, p.other, p.both ?? [], p.most ?? []]) rising(limits);
      if (p.within !== undefined) {
        const [l, t, r, b] = p.within;
        expect(l).toBeLessThan(r);
        expect(t).toBeLessThan(b);
      }
      for (const n of [...(p.within ?? []), ...(p.outline ?? []).flat(2)]) { expect(n).toBeGreaterThanOrEqual(0); expect(n).toBeLessThanOrEqual(1); }
    }
  });
});

describe("the television's color", () => {
  const you = { coachName: "Pat", team: MINE, seats: ["COACH" as const], mode: "HEAD_COACH" as const };
  const game = (home: boolean, score?: [number, number]) => row("REGULAR", 4, { home, opponent: THEIRS, ...(score === undefined ? {} : { score }) });

  it("is the home team's at a game, live or final", () => {
    expect(airNotes(hub(at(3), { you, nextGame: game(true) }), null, true).color).toBe("#111111");
    expect(airNotes(hub(at(3), { you, nextGame: game(false) }), null, true).color).toBe("#222222");
    expect(airNotes(hub(at(4), { you, lastGame: game(false, [3, 7]) }), null).color).toBe("#222222");
    expect(airNotes(hub(at(4), { you, lastGame: game(true, [3, 7]) }), null).color).toBe("#111111");
  });
  it("is your own at practice, even before an away game, and at the empty stadium", () => {
    expect(airNotes(hub(at(1, "PRESEASON"), { you, nextGame: game(false) }), null).color).toBe("#111111");
    expect(airNotes(hub(at(1, "PLAYOFFS"), { you }), null).color).toBe("#111111");
  });
  it("is none for a team without colors", () => {
    expect(airNotes(hub(at(3), { nextGame: row("REGULAR", 4) }), null, true)).not.toHaveProperty("color");
  });
});

describe("the room's color", () => {
  const saved = painted(US, "#333333");
  const autosave: SavedSlot = { slot: "autosave", saveText: "", savedAt: "", hub: hub(at(1), { you: { coachName: "Pat", team: saved, seats: ["COACH"], mode: "HEAD_COACH" } }) };
  const now = hub(at(1), { you: { coachName: "Pat", team: MINE, seats: ["COACH"], mode: "HEAD_COACH" } });

  it("is your team's in the game, the picked team's in the new steps, and else the saved franchise's", () => {
    expect(roomColor("game", now, THEIRS, autosave)).toBe("#111111");
    expect(roomColor("new", now, THEIRS, autosave)).toBe("#222222");
    expect(roomColor("new", now, undefined, autosave)).toBe("#333333");
    expect(roomColor("start", now, THEIRS, autosave)).toBe("#333333");
    expect(roomColor("start", null, undefined, undefined)).toBeUndefined();
  });
  it("does not borrow another team's for a picked team without colors", () => {
    expect(roomColor("new", null, THEM, autosave)).toBeUndefined();
  });
});

describe("pictures made again", () => {
  /** A fader whose every plate arrives when the test says so. */
  function fader(few = false) {
    const plates: { key: string; free: ReturnType<typeof vi.fn>; arrive: () => Promise<void> }[] = [];
    const made = new Fader<string, { free: () => void }>((key) => new Promise((ok) => {
      const plate = { free: vi.fn() };
      plates.push({ key, free: plate.free, arrive: async () => { ok(plate); await new Promise((r) => setTimeout(r)); } });
    }), few);
    const show = async (key: string): Promise<void> => { const shown = made.show(key, true); await plates.at(-1)!.arrive(); await shown; };
    return { made, plates, show };
  }

  it("fades into the new one and frees the old one only after the fade", async () => {
    const { made, plates, show } = fader();
    await show("a");
    const old = made.now;
    const renewed = made.renew(false);
    await plates[1]!.arrive();
    await renewed;
    expect([plates[1]!.key, made.now]).toEqual(["a", old]);
    expect(made.next).not.toBe(old);
    made.step(0.5, 1);
    expect(plates[0]!.free).not.toHaveBeenCalled();
    made.step(0.5, 1);
    expect(plates[0]!.free).toHaveBeenCalledTimes(1);
    expect(plates[1]!.free).not.toHaveBeenCalled();
  });

  it("frees a plate that was still being made, and never shows it", async () => {
    const { made, plates } = fader();
    const first = made.show("a", true);
    const renewed = made.renew(true);
    await plates[0]!.arrive();
    await first;
    expect(made.now).toBeNull();
    expect(plates[0]!.free).toHaveBeenCalledTimes(1);
    await plates[1]!.arrive();
    await renewed;
    expect(made.now).not.toBeNull();
    expect(plates[1]!.free).not.toHaveBeenCalled();
  });

  it("frees a kept plate that is not showing at once, and with a cut shows the new one at once", async () => {
    const { made, plates, show } = fader();
    await show("a");
    await show("b");
    const renewed = made.renew(true);
    await Promise.resolve();
    expect(plates[0]!.free).toHaveBeenCalledTimes(1);
    expect(plates[1]!.free).not.toHaveBeenCalled();
    await plates[2]!.arrive();
    await renewed;
    expect(made.now).toBe(made.next);
    expect(plates[1]!.free).toHaveBeenCalledTimes(1);
    made.free();
    await new Promise((r) => setTimeout(r));
    for (const p of plates) expect(p.free).toHaveBeenCalledTimes(1);
  });

  it("keeps the old one up when the new one can't be made", async () => {
    let fail = false;
    const plate = { free: vi.fn() };
    const made = new Fader<string, typeof plate>(async () => { if (fail) throw new Error("no"); return plate; }, false);
    await made.show("a", true);
    fail = true;
    await expect(made.renew(false)).rejects.toThrow("no");
    expect(made.now).toBe(plate);
    expect(plate.free).not.toHaveBeenCalled();
  });
});
