/** The grounds from above: their files, their names and what moves on them, without a graphics card. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createRng } from "@ff/contracts";
import { describe, expect, it } from "vitest";
import {
  DOORS, FIRST_BYTES, HALL, KIND, LANE, NAMES, PICTURE, VIEW, bounds, carAt, carPieces, drive, emptyStreet, flock, fly, gullPiece,
  grounds, hourOf, nearGround, traffic, type Street,
} from "../src/scenes/grounds.js";
import { GroundsScene, type GroundsLook } from "../src/scenes/GroundsScene.js";
import { Fader } from "../src/scenes/plates.js";

const ROOT = join(__dirname, "../../..");
const list = JSON.parse(readFileSync(join(ROOT, "assets/scenes/building.json"), "utf8")) as { files: { file: string; bytes: number }[] };
const bytes = (name: string): number => list.files.find((f) => f.file === name)!.bytes;
const G = grounds("");
const inside = (v: number): boolean => v >= 0 && v <= 1;

describe("the grounds' files", () => {
  it("are in the list, and every picture of theirs in the list is used", () => {
    const used = [...Object.values(G.lights), `${G.film}.mp4`, `${G.film}-small.mp4`, G.maps, G.mask, G.cars];
    expect(used.sort()).toEqual(list.files.map((f) => f.file).filter((f) => f.startsWith("above-")).sort());
  });

  it("know how much comes first", () => {
    expect(FIRST_BYTES / (bytes(G.maps) + bytes(G.mask) + bytes(G.cars) + bytes(G.lights.sun))).toBeCloseTo(1, 1);
  });

  it("choose the night over the rain, and the rain over practice", () => {
    const hours = (practice: boolean, night: boolean, rain: boolean): string => G.lights[hourOf({ practice, night, rain })];
    expect(hours(true, false, false)).toBe("above-sun.jpg");
    expect(hours(false, false, false)).toBe("above-quiet.jpg");
    expect(hours(true, false, true)).toBe("above-rain.jpg");
    expect(hours(true, true, false)).toBe("above-night.jpg");
    expect(hours(true, true, true)).toBe("above-night.jpg");
  });
});

describe("the names on the grounds", () => {
  it("are ten, and each has its words and a glow", () => {
    expect(DOORS.map((d) => d.id)).toEqual(["stadium", "city", "practice", "building", "indoor", "rehab", "equipment", "dining", "buses", "gate"]);
    for (const d of DOORS) {
      expect(NAMES[d.id], d.id).toBeDefined();
      expect(G.glows[d.id], d.id).toBeDefined();
    }
  });

  it("lie in the picture, as do the glows, the film, the lights and the steam", () => {
    const points = [...DOORS.flatMap((d) => [d.at, d.door ?? d.at]), HALL.at, ...G.beacons];
    for (const p of points) expect(p.every(inside), String(p)).toBe(true);
    for (const [x, y] of [...Object.values(G.glows), ...G.puffs]) expect(inside(x) && inside(y)).toBe(true);
    const [left, top, wide, high] = G.filmBox;
    expect([left, top, left + wide, top + high].every(inside)).toBe(true);
  });

  it("set each ring in its glow or beside it", () => {
    for (const d of DOORS) {
      const [x, y, rx, ry] = G.glows[d.id]!;
      expect(Math.hypot((d.at[0] - x) / rx, (d.at[1] - y) / ry), d.id).toBeLessThan(1.5);
    }
  });

  it("keep two names at least a name's height apart", () => {
    // In a picture 1600 pixels wide, which is smaller than any computer shows it.
    const scale = 1600 / PICTURE[0];
    DOORS.forEach((a, i) => {
      for (const b of DOORS.slice(i + 1)) {
        const far = Math.hypot((a.at[0] - b.at[0]) * PICTURE[0], (a.at[1] - b.at[1]) * PICTURE[1]) * scale;
        expect(far, `${a.id} and ${b.id}`).toBeGreaterThan(28);
      }
    });
  });
});

describe("what moves on the grounds", () => {
  const street = (seed: string, seconds: number): Street => {
    const s = emptyStreet();
    const rng = createRng(seed);
    for (let t = 0; t < seconds; t += 0.05) drive(s, 0.05, rng);
    return s;
  };

  it("sends the same cars every time, one of three, now and then", () => {
    expect(street("a", 1)).toEqual({ cars: [], wait: expect.closeTo(0.5, 5) as number });
    expect(street("a", 40)).toEqual(street("a", 40));
    expect(street("a", 40)).not.toEqual(street("b", 40));
    for (let seconds = 2; seconds < 200; seconds += 7) {
      for (const car of street("a", seconds).cars) {
        expect([0, 1, 2]).toContain(car.kind);
        expect(car.t).toBeLessThan(1);
      }
    }
  });

  it("keeps a car to its lane, and takes it out below the picture, faster and faster", () => {
    const way = Array.from({ length: 11 }, (_, i) => carAt(i / 10));
    for (const [x, y] of way) expect((LANE.x - x) * LANE.slope).toBeCloseTo(y - 66, 6);
    const steps = way.slice(1).map((p, i) => p[1] - way[i]![1]);
    steps.forEach((step, i) => expect(step).toBeGreaterThan(steps[i - 1] ?? 0));
    expect(way[10]![1]).toBeGreaterThan(VIEW[1]);
  });

  it("gives a car headlights after dark and in the rain only", () => {
    const car = { kind: 1, t: 0.5, long: 12 };
    const kinds = (dark: number, wet: number): number[] => carPieces(car, dark, wet).map((p) => p.kind);
    expect(kinds(0, 0)).toEqual([KIND.shade, KIND.car]);
    expect(kinds(1, 0)).toEqual([KIND.shade, KIND.car, KIND.lamps]);
    expect(kinds(0, 1)).toEqual([KIND.shade, KIND.car, KIND.lamps]);
  });

  it("runs the traffic the same way every time, on its road", () => {
    expect(traffic(12.5, false)).toEqual(traffic(12.5, false));
    expect(traffic(12.5, false)).not.toEqual(traffic(13.5, false));
    for (let t = 0; t < 300; t += 3.7) {
      for (const p of traffic(t, true)) {
        expect(p.at[0]).toBeGreaterThanOrEqual(1056);
        expect(p.at[0]).toBeLessThanOrEqual(1438);
        expect(Math.abs(p.near - nearGround(p.at[1]))).toBeLessThan(0.001);
      }
    }
  });

  it("circles the same gulls every time, over the harbor", () => {
    const circling = (): number[][] => {
      const gulls = flock(createRng("gulls"));
      const seen: number[][] = [];
      for (let t = 0; t < 200; t++) {
        fly(gulls, 0.5);
        seen.push(gulls.flatMap((g) => [...gullPiece(g, 1).at]));
      }
      return seen;
    };
    const way = circling();
    expect(way).toEqual(circling());
    expect(way[0]).toHaveLength(18);
    for (const at of way) {
      for (let i = 0; i < at.length; i += 2) {
        expect(at[i]!).toBeGreaterThan(250);
        expect(at[i]!).toBeLessThan(1100);
        expect(at[i + 1]!).toBeLessThan(260);
      }
    }
  });
});

describe("how near the grounds are", () => {
  it("knows the least and the most near that is around each block", () => {
    const depth = new Float32Array(64 * 16).fill(0.25);
    depth[0] = 0.5;
    depth[63] = 0.125;
    const { w, h, both } = bounds(depth, 64, 16, 16, 1);
    expect([w, h]).toEqual([4, 1]);
    expect([...both]).toEqual([0.25, 0.5, 0.25, 0.5, 0.125, 0.25, 0.125, 0.25]);
  });
});

describe("changing what the grounds look like", () => {
  it("keeps no more than two pictures, however quickly the changes come", async () => {
    let alive = 0;
    let most = 0;
    const lights = new Fader<string, { free(): void }>(async () => {
      most = Math.max(most, ++alive);
      return { free: () => { alive--; } };
    }, true);
    await lights.show("sun", true);
    const scene = Object.assign(Object.create(GroundsScene.prototype) as object, {
      still: false, shown: "sun", changing: Promise.resolve(), loaded: { lights },
    }) as unknown as GroundsScene;
    const look = (practice: boolean, night: boolean, rain: boolean): GroundsLook => ({ practice, night, rain });
    await Promise.all([scene.set(look(false, false, false)), scene.set(look(false, false, true))]);
    lights.step(0.5, 2.2);   // half-way through a fade
    await scene.set(look(false, true, false));
    await Promise.all([scene.set(look(true, false, false)), scene.set(look(false, true, true))]);
    for (let i = 0; i < 10; i++) lights.step(0.5, 2.2);
    await Promise.resolve();
    expect(most).toBe(2);
    expect(alive).toBeLessThanOrEqual(2);
  });
});
