/** ADR-109, the Building's pictures: their files, their places, their paint, the signs and the hall's lights. */
import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { AT_NIGHT, BRIDGE, DOORS, FLOOR, MAT, PLATES, hall, hallDress, roomDress, rooms, type Door, type HallLight, type Inside, type Wear } from "../src/scenes/building.js";
import * as shapes from "../src/scenes/buildingShapes.js";
import { DOORS as YARD } from "../src/scenes/grounds.js";
import { Changes, LIGHTS, NUMBERS, RoomLights, lightsOn, waits } from "../src/scenes/hallLights.js";
import { across, beyond, within } from "../src/scenes/labels.js";
import { dress, outlinesOf, type Paint } from "../src/scenes/paint.js";
import { Fader } from "../src/scenes/plates.js";
import type { Point } from "../src/scenes/Scene.js";
import { NAME_SIZE, nameWidth } from "../src/scenes/signs.js";

const assets = (file: string): unknown => JSON.parse(readFileSync(join(__dirname, "../../..", "assets", file), "utf8"));
const HALL = hall("");
const ROOMS = rooms("");
const INSIDE = Object.keys(ROOMS) as Inside[];
const LIT: HallLight[] = ["sun", "gray", "night"];
const art = {} as HTMLCanvasElement;
const WEAR: Wear = { color: "#c8102e", name: art, logo: art, numbers: [art, art, art, art] };

describe("the Building's files", () => {
  const named = new Set<string>();
  for (const light of LIT) {
    const { room, far, film } = HALL.lights[light];
    named.add(room).add(far);
    if (film !== undefined) named.add(`${film}.mp4`).add(`${film}-small.mp4`);
  }
  named.add(HALL.off).add(HALL.maps).add(HALL.mask);
  for (const spec of Object.values(ROOMS)) {
    named.add(spec.day).add(spec.night).add(spec.maps);
    if (spec.mask !== undefined) named.add(spec.mask);
  }
  const listed = (assets("scenes/building.json") as { files: { file: string }[] }).files.map((f) => f.file).filter((f) => !f.startsWith("above-"));

  it("are the ones the manifest lists, all of them and no others", () => {
    expect([...named].sort()).toEqual([...listed].sort());
  });
});

describe("the Building's places", () => {
  const points: [string, Point[]][] = [
    ["the hall", [HALL.framing.start, HALL.vanish, ...DOORS.flatMap((d) => [d.at, d.door ?? d.at]), ...BRIDGE, ...FLOOR]],
    ["the locker room's signs", [...MAT, ...PLATES.flat()]],
    ...INSIDE.map((id): [string, Point[]] => {
      const s = ROOMS[id];
      const boxes = [...(s.steam ?? []).map((v) => v.at), ...(s.lamp === undefined ? [] : [s.lamp]), ...(s.beam === undefined ? [] : [s.beam])];
      return [id, [s.view.at, ...s.wall.corners, ...(s.window ?? []), ...boxes.map((b): Point => [b[0], b[1]])]];
    }),
    ...Object.entries(shapes).map(([name, outlines]): [string, Point[]] => [name, outlines.flat()]),
  ];
  it.each(points)("lie in their picture: %s", (name, all) => {
    expect(all.length).toBeGreaterThan(0);
    // A member of the roof that ends at the edge of the picture reaches half its width past it.
    const past = name === "HALL_STEEL" ? 7 / 1312 : 0;
    for (const n of all.flat()) {
      expect(n).toBeGreaterThanOrEqual(-past);
      expect(n).toBeLessThanOrEqual(1 + past);
    }
  });

  it("keep the hall's names apart", () => {
    // A name is about 30 pixels high on a screen 900 high, which the picture's height fills.
    const high = 30 / 900;
    for (const [i, a] of DOORS.entries()) {
      for (const b of DOORS.slice(i + 1)) {
        expect(Math.hypot((a.at[0] - b.at[0]) * HALL.framing.ratio, a.at[1] - b.at[1]), `${a.id} and ${b.id}`).toBeGreaterThan(high);
      }
    }
  });

  it("open only rooms there are, each by one door, where its way out leads", () => {
    const into = (doors: readonly Door[]): string[] => doors.flatMap((d) => (d.into === undefined ? [] : [d.into])).sort();
    expect(into(DOORS)).toEqual(INSIDE.filter((id) => ROOMS[id].out === "hall").sort());
    expect(into(YARD)).toEqual(["hall", ...INSIDE.filter((id) => ROOMS[id].out === "above")].sort());
    for (const id of AT_NIGHT) expect(LIGHTS).toContain(id);
  });

  it("make the two halves of the roof mirror images", () => {
    const roof = shapes.HALL_STEEL.filter((s) => s.length <= 5 && Math.max(...s.map((p) => p[1])) <= 360 / 1312);
    expect(roof.length).toBeGreaterThanOrEqual(30);
    const key = (s: readonly Point[], x: (v: number) => number): string => s.map(([a, b]) => `${x(a * 3061).toFixed(2)},${(b * 1312).toFixed(2)}`).sort().join(" ");
    const all = new Set(roof.map((s) => key(s, (v) => v)));
    for (const s of roof) expect(all).toContain(key(s, (v) => 3062 - v));
  });

  it("put the far picture's outlines on the shirts", () => {
    const wide = HALL.parts.map(([a, b]) => (b - a) * 3061);
    const total = wide.reduce((sum, w) => sum + w, 0);
    expect(shapes.FAR_SHIRTS).toHaveLength(shapes.HALL_SHIRTS.length);
    for (const [i, shirt] of shapes.FAR_SHIRTS.entries()) {
      for (const [j, [x, y]] of shirt.entries()) {
        const [hx, hy] = shapes.HALL_SHIRTS[i]![j]!;
        // The shirts are in the third part.
        const back = x * total - wide[0]! - wide[1]! + HALL.parts[2]![0] * 3061;
        expect(back).toBeCloseTo(hx * 3061, 6);
        expect(y).toBeCloseTo(hy, 10);
        expect(hx).toBeGreaterThan(HALL.parts[2]![0]);
        expect(hx).toBeLessThan(HALL.parts[2]![1]);
      }
    }
  });
});

describe("the outlines of a picture's paints", () => {
  const one = (outline?: Paint["outline"]): Paint => ({ of: "green", red: [0, 1], other: [0, 1, 2, 3], old: 0.1, ...(outline === undefined ? {} : { outline }) });
  const shape = (n: number): NonNullable<Paint["outline"]> => [[[n, 0], [1, 0], [1, 1]]];

  it("take one channel each, the same outline the same one, and none for a paint without", () => {
    const [a, b, c] = [shape(0), shape(0.1), shape(0.2)];
    const { outlines, channels } = outlinesOf([one(a), one(b), one(), one(a), one(c)]);
    expect(channels).toEqual([0, 1, -1, 0, 2]);
    expect(outlines).toEqual([a, b, c]);
  });
  it("are three at most", () => {
    expect(() => outlinesOf([0, 0.1, 0.2, 0.3].map((n) => one(shape(n))))).toThrow(/three/);
  });

  const dressed = [
    ...LIT.flatMap((light) => (["still", "film", "far", "off"] as const).map((p): [string, readonly Paint[]] => [`hall ${p} ${light}`, hallDress(p, light, WEAR)!.paints])),
    ...INSIDE.map((id): [string, readonly Paint[]] => [id, roomDress(id, WEAR)!.paints]),
  ];
  it.each(dressed)("fit the shader: %s", (_, paints) => {
    expect(paints.length).toBeLessThanOrEqual(4);
    const { outlines, channels } = outlinesOf(paints);
    for (const [i, p] of paints.entries()) expect(outlines[channels[i]!]).toBe(p.outline);
  });

  it("leave a team without a color its signs", () => {
    const d = roomDress("locker", { name: art, logo: art, numbers: [art] })!;
    expect(d.paints).toEqual([]);
    expect(d.signs).toHaveLength(2);
    expect(roomDress("film", { numbers: [] })).toBeUndefined();
    expect(dress(undefined, undefined, { signs: [] })).toBeUndefined();
  });
});

describe("the team's name on the footbridge", () => {
  const teams = (assets("teams/manifest.json") as { teams: { city: string; name: string }[] }).teams;
  it("fits for every team without being narrowed", () => {
    expect(teams).toHaveLength(32);
    for (const t of teams) expect(nameWidth(`${t.city} ${t.name}`), `${t.city} ${t.name}`).toBeLessThanOrEqual(NAME_SIZE[0] * 0.96);
  });
});

describe("the hall's lights", () => {
  const off = waits(lightsOn(), lightsOn(AT_NIGHT));

  it("go out in the same order every time, and not from left to right", () => {
    expect(waits(lightsOn(), lightsOn(AT_NIGHT))).toEqual(off);
    // The lights are listed from the left of the hall to its right.
    const out = off.slice(1).filter((w) => w > 0);
    expect(out).toHaveLength(LIGHTS.length - AT_NIGHT.length);
    expect(out).not.toEqual([...out].sort((a, b) => a - b));
    expect(out).not.toEqual([...out].sort((a, b) => b - a));
  });

  it("come on sooner than they go out, and stay as they are otherwise", () => {
    const on = waits(lightsOn(AT_NIGHT), lightsOn());
    expect(Math.max(...on)).toBeLessThan(Math.min(...off.filter((w) => w > 0)));
    expect(waits(lightsOn(), lightsOn())).toEqual(new Array(NUMBERS).fill(0));
  });

  it("end where they were told, at once with a cut", () => {
    const lights = new RoomLights();
    lights.to(lightsOn(AT_NIGHT), false);
    for (let i = 0; i < 400; i++) lights.step(0.05);
    expect([...lights.power]).toEqual(lightsOn(AT_NIGHT));
    lights.to(lightsOn(), true);
    expect([...lights.power]).toEqual(lightsOn());
  });

  it("never hold more than two of the hall's pictures", async () => {
    const tick = (): Promise<void> => new Promise((r) => setTimeout(r));
    let held = 0;
    let most = 0;
    const made: string[] = [];
    const arrivals: (() => void)[] = [];
    const fader = new Fader<HallLight, { free: () => void }>((key) => new Promise((ok) => {
      made.push(key);
      // A picture takes its memory when it arrives.
      arrivals.push(() => {
        most = Math.max(most, ++held);
        ok({ free: vi.fn(() => { held--; }) });
      });
    }), true);
    const changes = new Changes(fader);
    const arrive = async (): Promise<void> => { await tick(); for (const a of arrivals.splice(0)) a(); await tick(); };

    const first = changes.show("sun", true);
    await arrive();
    await first;
    for (const key of ["night", "gray", "sun", "night"] as const) {
      const shown = changes.show(key, false);
      await arrive();
      await shown;
      fader.step(0.3, 1);
    }
    // One that is overtaken before its turn is never made.
    const before = made.length;
    const overtaken = changes.show("gray", false);
    const last = changes.show("sun", false);
    await arrive();
    await Promise.all([overtaken, last]);
    expect(made.slice(before)).toEqual(["sun"]);
    expect(most).toBe(2);
  });
});

describe("a name at the edge of the screen", () => {
  it("is off where its thing is out of sight, unless names may wait", () => {
    expect(across(-50, 1000, false)).toEqual({ x: -50, off: true });
    expect(across(500, 1000, false)).toEqual({ x: 500, off: false });
    expect(across(-50, 1000, true)).toEqual({ x: 22, off: false });
    expect(across(1050, 1000, true)).toEqual({ x: 978, off: false });
    expect(across(-200, 1000, true).off).toBe(true);
  });
  it("is led to by an arrow: the nearest of those out of sight on each side", () => {
    expect(beyond([{ x: -900 }, { x: -60 }, { x: 1300 }, { x: 1080 }], 1000)).toEqual([{ x: -60 }, { x: 1080 }]);
    expect(beyond([{ x: 1080 }], 1000)).toEqual([undefined, { x: 1080 }]);
    expect(beyond([], 1000)).toEqual([undefined, undefined]);
  });

  it("keeps a long name whole on a narrow screen", () => {
    expect(within(100, 170, 390, false), "room on the right").toBe(100);
    expect(within(195, 211, 390, false), "in from the right edge").toBe(175);
    expect(within(300, 170, 390, true), "room on the left").toBe(300);
    expect(within(219, 240, 390, true), "in from the left edge").toBe(244);
  });
});
