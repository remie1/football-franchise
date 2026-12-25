import { readFileSync } from "node:fs";
import { join } from "node:path";
import { inflateSync } from "node:zlib";
import type { TeamId, TeamLabel } from "@ff/contracts";
import { describe, expect, it } from "vitest";
import { outline, smallestCircle } from "../src/scenes/coins.js";
import { ground, nearAt, seen, type FlatCamera } from "../src/scenes/flat.js";
import { FIRST_BYTES, PICTURE, PLACES, placeOf, placed, table } from "../src/scenes/league.js";
import type { Point } from "../src/scenes/Scene.js";
import { lightColor, lookOf, moments, threadPath, type TableWeek } from "../src/scenes/tableNotes.js";

const ROOT = join(__dirname, "../../..");
const manifest = JSON.parse(readFileSync(join(ROOT, "assets/teams/manifest.json"), "utf8")) as {
  teams: { id: string; city: string; name: string; file: string; colors: { primary: { hex: string }; secondary: { hex: string } } }[];
};
const TEAMS: TeamLabel[] = manifest.teams.map((t) => ({
  team: t.id as TeamId, name: `${t.city} ${t.name}`, city: t.city, colors: { primary: t.colors.primary.hex, secondary: t.colors.secondary.hex },
}));
const id = (n: number): TeamId => `T${String(n).padStart(2, "0")}` as TeamId;
const PLANE = table("/").plane;

describe("the places on the League's table", () => {
  it("has one for every team", () => {
    expect(TEAMS).toHaveLength(32);
    expect(Object.keys(PLACES)).toHaveLength(32);
    expect(placed(TEAMS)).toBe(true);
    for (const t of TEAMS) expect(placeOf(t.name)).toBeDefined();
  });

  it("says when one team has none", () => {
    expect(placed([...TEAMS.slice(1), { ...TEAMS[0]!, name: "Springfield Atoms" }])).toBe(false);
    expect(placeOf("constructor")).toBeUndefined();
  });

  const radius = (y: number): number => (nearAt(PLANE, y / PICTURE[1]) / 0.372) * 29;

  it("sets no disc on another, whichever of the two is your own", () => {
    let closest = { ratio: Infinity, pair: "" };
    const all = Object.entries(PLACES);
    all.forEach(([a, p], i) => {
      for (const [b, q] of all.slice(i + 1)) {
        const far = Math.hypot(p.disc[0] - q.disc[0], (p.disc[1] - q.disc[1]) / 0.865);
        const [ra, rb] = [radius(p.disc[1]), radius(q.disc[1])];
        expect(far, `${a} and ${b}`).toBeGreaterThan(Math.max(ra * 1.17 + rb, ra + rb * 1.17));
        if (far / (ra + rb) < closest.ratio) closest = { ratio: far / (ra + rb), pair: `${a}, ${b}` };
      }
    });
    expect(closest.pair).toBe("Cincinnati Comets, Indianapolis Racers");
    expect(closest.ratio).toBeCloseTo(1.14, 1);
  });

  it("lays none so high that the names of the places cover it on an upright phone", () => {
    // On 390 x 844 the picture is a little taller than the screen, and the header ends at 108.
    const tall = 844 * table("/").framing.over;
    for (const [name, { disc: [, y] }] of Object.entries(PLACES)) {
      expect(((y - radius(y)) / PICTURE[1]) * tall - (tall - 844) / 2, name).toBeGreaterThan(108);
    }
  });

  it("names only pictures that are in the list", () => {
    const list = JSON.parse(readFileSync(join(ROOT, "assets/scenes/league.json"), "utf8")) as { files: { file: string; bytes: number }[] };
    const t = table("");
    const used = [t.lights.day, t.lights.night, t.maps, t.clouds];
    expect(used.sort()).toEqual(list.files.map((f) => f.file).sort());
    const bytes = (name: string): number => list.files.find((f) => f.file === name)!.bytes;
    expect(FIRST_BYTES / (bytes(t.maps) + bytes(t.clouds) + bytes(t.lights.day))).toBeCloseTo(1, 1);
  });
});

describe("what a week looks like", () => {
  const you = id(1);
  const games = [{ away: id(4), home: you }, { away: id(2), home: id(6) }, { away: id(5), home: id(8) }];
  const week: TableWeek = { games, out: [] };
  const over: TableWeek = { games: [{ ...games[0]!, winner: you }, { ...games[1]!, winner: id(2) }, { ...games[2]!, winner: null }], out: [] };
  const look = (w: TableWeek, pointed: TeamId | "office" | null = null) => lookOf(w, { you, pointed, teams: TEAMS });
  const color = (n: number) => lightColor(TEAMS[n - 1]!);

  it("lights a game to play in both colors, and yours wider and brighter", () => {
    const { threads, moods } = look(week);
    expect(threads.map((t) => [t.from, t.to, t.half, t.bright, t.run])).toEqual([[id(4), you, 7.5, 1.25, 1], [id(2), id(6), 5.5, 0.55, 1], [id(5), id(8), 5.5, 0.55, 1]]);
    expect([threads[1]!.a, threads[1]!.b]).toEqual([color(2), color(6)]);
    expect([...moods.values()].every((m) => m === 0)).toBe(true);
    expect(new Set(threads.map((t) => t.key)).size).toBe(3);
  });

  it("stills a game that is over, in the winner's color", () => {
    const { threads, moods } = look(over);
    expect(threads.map((t) => [t.run, t.bright])).toEqual([[0, 0.75], [0, 0.42], [0, 0.42]]);
    expect([threads[1]!.a, threads[1]!.b]).toEqual([color(2), color(2)]);
    expect([moods.get(you), moods.get(id(4)), moods.get(id(2)), moods.get(id(6))]).toEqual([1, -1, 1, -1]);
  });

  it("keeps both colors and both discs as they are after a tie", () => {
    const { threads, moods } = look(over);
    expect([threads[2]!.a, threads[2]!.b]).toEqual([color(5), color(8)]);
    expect([moods.get(id(5)), moods.get(id(8))]).toEqual([0, 0]);
  });

  it("brings out the game of the team that is pointed at, and dims the others", () => {
    const { threads } = look(week, id(6));
    expect(threads.map((t) => t.half)).toEqual([7.5, 7.5, 5.5]);
    expect(threads[0]!.bright).toBeCloseTo(1.25 * 0.44);
    expect(threads[1]!.bright).toBe(1.25);
    expect(threads[2]!.bright).toBeCloseTo(0.55 * 0.44);
    expect(look(over, id(6)).threads[1]!.bright).toBe(0.75);
  });

  it("dims nothing for a team with no game, or for the League Office", () => {
    expect(look(week, id(9))).toEqual(look(week));
    expect(look(week, "office")).toEqual(look(week));
  });

  it("darkens a team that is out, whatever it did this week", () => {
    const { moods } = look({ games: over.games, out: [id(4), id(9)] });
    expect([moods.get(id(4)), moods.get(id(9))]).toEqual([-1.6, -1.6]);
  });

  it("lifts the livelier of a team's colors", () => {
    const rgb = lightColor({ colors: { primary: "#c8102e", secondary: "#f2f2f2" } });
    expect(rgb[0]).toBeCloseTo(0.98);
    expect(rgb[1]).toBeLessThan(0.2);
    expect(lightColor({})).toHaveLength(3);
  });

  it("settles the games just played at moments of their own, not from one end to the other", () => {
    const all = Array.from({ length: 16 }, (_, i) => ({ away: id(2 * i + 1), home: id(2 * i + 2) }));
    const after = { games: all.map((g) => ({ ...g, winner: g.home })), out: [] };
    const times = [...moments({ games: all, out: [] }, after).values()];
    expect(times).toHaveLength(16);
    expect(times.every((t) => t >= 0 && t <= 2.4)).toBe(true);
    expect(times).not.toEqual([...times].sort((a, b) => a - b));
  });

  it("has no moments for another week, or for games that were over already", () => {
    expect(moments(week, { games: [games[0]!, games[1]!, { away: id(5), home: id(9), winner: id(5) }], out: [] }).size).toBe(0);
    expect(moments(week, { games: games.slice(1), out: [] }).size).toBe(0);
    expect(moments(over, over).size).toBe(0);
    const half = { games: [over.games[0]!, games[1]!, games[2]!], out: [] };
    expect([...moments(half, over).keys()]).toHaveLength(2);
  });

  it("bends a thread up, away from you, by a tenth, whichever way it runs", () => {
    const there = threadPath([100, 500], [700, 500]);
    const back = threadPath([700, 500], [100, 500]);
    expect(there.length).toBe(600);
    expect(there.mid).toEqual([400, 380]);
    expect(back.mid).toEqual([400, 380]);
  });
});

/** The pixels of an 8-bit RGBA picture that is not interlaced, which is what the logos are. */
function png(path: string): { wide: number; high: number; rgba: Uint8Array } {
  const file = readFileSync(path);
  const wide = file.readUInt32BE(16);
  const high = file.readUInt32BE(20);
  expect([file[24], file[25], file[28]]).toEqual([8, 6, 0]);
  const data: Buffer[] = [];
  for (let i = 8; i < file.length; i += 12 + file.readUInt32BE(i)) {
    if (file.toString("ascii", i + 4, i + 8) === "IDAT") data.push(file.subarray(i + 8, i + 8 + file.readUInt32BE(i)));
  }
  const raw = inflateSync(Buffer.concat(data));
  const row = wide * 4;
  const rgba = new Uint8Array(row * high);
  for (let y = 0; y < high; y++) {
    const filter = raw[y * (row + 1)]!;
    for (let x = 0; x < row; x++) {
      const a = x >= 4 ? rgba[y * row + x - 4]! : 0;
      const b = y > 0 ? rgba[(y - 1) * row + x]! : 0;
      const c = x >= 4 && y > 0 ? rgba[(y - 1) * row + x - 4]! : 0;
      const p = a + b - c;
      const paeth = Math.abs(p - a) <= Math.abs(p - b) && Math.abs(p - a) <= Math.abs(p - c) ? a : Math.abs(p - b) <= Math.abs(p - c) ? b : c;
      rgba[y * row + x] = raw[y * (row + 1) + 1 + x]! + [0, a, b, (a + b) >> 1, paeth][filter]!;
    }
  }
  return { wide, high, rgba };
}

describe("the smallest circle that holds a logo", () => {
  it("lies across two points", () => {
    expect(smallestCircle([[0, 0], [6, 8]])).toEqual({ x: 3, y: 4, r: 5 });
  });

  it("goes through the corners of a square, whatever lies inside", () => {
    const c = smallestCircle([[1, 1], [2, 2], [0, 0], [4, 0], [1, 3], [4, 4], [0, 4], [2, 1]]);
    expect([c.x, c.y]).toEqual([2, 2]);
    expect(c.r).toBeCloseTo(Math.hypot(2, 2));
  });

  it("rests on the long side of a blunt triangle, and on the ends of a line", () => {
    expect(smallestCircle([[0, 0], [10, 0], [5, 1]])).toEqual({ x: 5, y: 0, r: 5 });
    expect(smallestCircle([[0, 0], [2, 0], [8, 0], [4, 0]])).toEqual({ x: 4, y: 0, r: 4 });
  });

  it("holds all of a real logo, touches it, and comes out the same each time", () => {
    const { wide, high, rgba } = png(join(ROOT, "assets/teams", manifest.teams[0]!.file));
    const points = outline(rgba, wide, high);
    expect(points.length).toBeGreaterThan(100);
    const c = smallestCircle(points);
    expect(smallestCircle(points)).toEqual(c);
    const from = points.map(([x, y]) => Math.hypot(x - c.x, y - c.y));
    expect(Math.max(...from)).toBeLessThanOrEqual(c.r + 1e-6);
    expect(from.filter((d) => d > c.r - 1e-6).length).toBeGreaterThanOrEqual(2);
    // No smaller than half the logo's greatest width.
    const xs = points.map((p) => p[0]);
    expect(c.r).toBeGreaterThanOrEqual((Math.max(...xs) - Math.min(...xs)) / 2);
  });

  it("takes only what is solid", () => {
    const rgba = new Uint8Array(4 * 3 * 4);
    for (const [x, a] of [[0, 20], [1, 21], [3, 255]] as const) rgba[(4 + x) * 4 + 3] = a;
    expect(outline(rgba, 4, 3)).toEqual([[1.5, 1.5], [3.5, 1.5]]);
  });
});

describe("a flat place under the camera", () => {
  const camera: FlatCamera = { plane: PLANE, view: [0.02, -0.01], focus: [0.7, 0.4], middle: [0.55, 0.48], span: [0.6, 0.55], walk: 0.3, rest: 0.37 };

  it("gets nearer toward its near edge, up to a point", () => {
    expect(nearAt(PLANE, 0)).toBeCloseTo(0.2829);
    expect(nearAt(PLANE, 0.5)).toBeCloseTo(0.3789);
    expect(nearAt(PLANE, 1)).toBe(0.4568);
  });

  it("finds a point of the ground seen on the screen again", () => {
    for (const p of [[0.1, 0.1], [0.5, 0.5], [0.9, 0.85], [0.7, 0.4]] as Point[]) {
      const s = seen(camera, p);
      const back = ground(camera, [camera.middle[0] + s[0] * camera.span[0], camera.middle[1] + s[1] * camera.span[1]]);
      expect(back[0]).toBeCloseTo(p[0], 5);
      expect(back[1]).toBeCloseTo(p[1], 5);
    }
  });
});
