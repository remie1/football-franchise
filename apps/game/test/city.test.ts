/** ADR-111, the street of every city and its four insides: their files, places, lights, paints and signs. */
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { barName, cityOf, clubName, paperName } from "../src/scenes/cities.js";
import { InsideScene } from "../src/scenes/InsideScene.js";
import { MOST_PAINTS, outlinesOf, type Dress } from "../src/scenes/paint.js";
import type { Point } from "../src/scenes/Scene.js";
import { DOORS, PLACED, cityDress, cityRooms, drowned, lightFor, street, streetDress, streetSigns, widened, type CityRoom, type StreetLight, type StreetPicture } from "../src/scenes/street.js";
import { NARROWEST, lettering, nickname, streetArt, type StreetArt } from "../src/scenes/streetSigns.js";
import * as shapes from "../src/scenes/streetShapes.js";

const assets = (file: string): unknown => JSON.parse(readFileSync(join(__dirname, "../../..", "assets", file), "utf8"));
const STREET = street("");
const ROOMS = cityRooms("");
const INSIDE = Object.keys(ROOMS) as CityRoom[];
const LIGHTS = Object.keys(STREET.lights) as StreetLight[];
const PICTURES: StreetPicture[] = ["still", "film", "far", "wall"];
const TEAMS = (assets("teams/manifest.json") as { teams: { id: string; city: string; name: string; colors: { primary: { hex: string }; secondary: { hex: string } } }[] }).teams
  .map((t) => ({ id: t.id, name: `${t.city} ${t.name}`, city: t.city, colors: { primary: t.colors.primary.hex, secondary: t.colors.secondary.hex } }));

describe("the City's files", () => {
  it("are the ones the manifest lists, all of them and no others", () => {
    const named = new Set<string>([STREET.maps]);
    for (const { street: still, far, film } of Object.values(STREET.lights)) named.add(still).add(far).add(`${film}.mp4`).add(`${film}-small.mp4`);
    for (const spec of Object.values(ROOMS)) {
      named.add(spec.day).add(spec.maps);
      if (spec.night !== undefined) named.add(spec.night);
      if (spec.mask !== undefined) named.add(spec.mask);
    }
    const listed = (assets("scenes/city.json") as { files: { file: string }[] }).files.map((f) => f.file);
    expect([...named].sort()).toEqual([...listed].sort());
  });
});

describe("the City's places", () => {
  const points: [string, readonly Point[]][] = [
    ["the street's doors", DOORS.flatMap((d) => [d.at, d.door ?? d.at])],
    ["the signs", PLACED.flatMap((p) => [...p.at])],
    ...INSIDE.map((id): [string, Point[]] => [id, [ROOMS[id].view.at, ...ROOMS[id].wall.corners]]),
    ...Object.entries(shapes).map(([name, outlines]): [string, Point[]] => [name, outlines.flat()]),
  ];
  it.each(points)("lie in their picture: %s", (name, all) => {
    expect(all.length).toBeGreaterThan(0);
    // The strings of pennants run past both sides of the far picture, which holds the middle of the street.
    const past = name === "FAR_PENNANTS" ? 0.4 : 0;
    for (const n of all.flat()) {
      expect(n).toBeGreaterThanOrEqual(-past);
      expect(n).toBeLessThanOrEqual(1 + past);
    }
  });

  it("open the four rooms, each by its own door, and keep the others shut", () => {
    expect(DOORS.map((d) => d.id).sort()).toEqual(["agents", "bar", "club", "paper", "radio", "stadium", "station", "store"]);
    expect(DOORS.flatMap((d) => (d.into === undefined ? [] : [d.into])).sort()).toEqual([...INSIDE].sort());
    for (const id of INSIDE) expect(ROOMS[id].out).toBe("street");
    expect(DOORS.filter((d) => d.goes !== undefined).map((d) => d.id)).toEqual(["stadium"]);
  });

  it("keep every screen's glass inside its corners", () => {
    const screens = INSIDE.flatMap((id) => {
      const wall = ROOMS[id].wall;
      return wall.as === "screen" && wall.glass !== undefined ? [{ id, corners: wall.corners, glass: wall.glass }] : [];
    });
    expect(screens.map((s) => s.id)).toEqual(["bar", "station"]);
    for (const { id, corners, glass } of screens) {
      const xs = corners.map((p) => p[0]);
      const ys = corners.map((p) => p[1]);
      for (const [x, y] of glass) {
        expect(x, id).toBeGreaterThanOrEqual(Math.min(...xs) - 0.002);
        expect(x, id).toBeLessThanOrEqual(Math.max(...xs) + 0.002);
        expect(y, id).toBeGreaterThanOrEqual(Math.min(...ys) - 0.002);
        expect(y, id).toBeLessThanOrEqual(Math.max(...ys) + 0.002);
      }
    }
  });

  it("keep the day's picture in a room that has no other for the evening", () => {
    const { hour } = InsideScene.prototype as unknown as { hour(this: { told: { night: boolean } }, spec: { night?: string }): string };
    expect(ROOMS.station.night).toBeUndefined();
    expect(hour.call({ told: { night: true } }, ROOMS.station)).toBe("day");
    expect(hour.call({ told: { night: true } }, ROOMS.bar)).toBe("night");
  });
});

describe("the street's light", () => {
  it.each([false, true].flatMap((night) => [false, true].flatMap((rain) => [false, true].map((crowd) => ({ night, rain, crowd })))))(
    "is there for night $night, rain $rain, crowd $crowd",
    (outside) => {
      const light = lightFor(outside);
      expect(LIGHTS).toContain(light);
      expect(light === "night").toBe(outside.night);
      if (!outside.night) {
        expect(STREET.lights[light].crowd).toBe(outside.crowd);
        expect(light.endsWith("rain")).toBe(outside.rain);
      }
    },
  );
});

// ---- the signs, drawn on a stand-in for a canvas ----

/** The scales that letters were drawn at, across. */
const scales: number[] = [];

function fakeCanvas(): HTMLCanvasElement {
  const canvas = { width: 0, height: 0 } as HTMLCanvasElement;
  const held: Record<string | symbol, unknown> = { canvas, font: "10px serif" };
  const made: Record<string, unknown> = {
    // A letter is taken as a little over half as wide as its type is high.
    measureText: (text: string) => ({ width: text.length * parseFloat(/([\d.]+)px/.exec(String(held["font"]))?.[1] ?? "10") * 0.56 }),
    scale: (x: number) => scales.push(x),
    getImageData: (_x: number, _y: number, w: number, h: number) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }),
    createImageData: (w: number, h: number) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }),
    createLinearGradient: () => ({ addColorStop: () => {} }),
    createRadialGradient: () => ({ addColorStop: () => {} }),
  };
  const context = new Proxy(held, {
    get: (t, key) => (typeof key === "string" && key in made ? made[key] : key in t ? t[key] : () => {}),
    set: (t, key, value) => {
      t[key] = value;
      return true;
    },
  });
  canvas.getContext = (() => context) as unknown as HTMLCanvasElement["getContext"];
  return canvas;
}

describe("the signs of every city", () => {
  beforeAll(() => vi.stubGlobal("document", { createElement: fakeCanvas }));
  afterAll(() => vi.unstubAllGlobals());

  const mark = { naturalWidth: 512, naturalHeight: 512 } as HTMLImageElement;

  it("are all drawn for all 32 teams, in every light, with no word squeezed", () => {
    expect(TEAMS).toHaveLength(32);
    for (const team of TEAMS) {
      scales.length = 0;
      const art = streetArt(team, cityOf(team.id), mark);
      for (const [name, canvas] of Object.entries(art) as [keyof StreetArt, HTMLCanvasElement][]) {
        expect(canvas.width * canvas.height, `${team.name}: ${name}`).toBeGreaterThan(0);
      }
      expect(scales.length).toBeGreaterThan(20);
      expect(Math.min(...scales), team.name).toBeGreaterThanOrEqual(NARROWEST - 1e-9);
      for (const light of LIGHTS) {
        const due = PLACED.filter((p) => p.only === undefined || (p.only === "night") === (light === "night"));
        expect(streetSigns(light, art), `${team.name} ${light}`).toHaveLength(due.length);
      }
    }
  });

  it("set a line smaller before they narrow it too far", () => {
    expect(lettering(100, 90)).toEqual({ k: 0.9, shrink: 1 });
    const tight = lettering(200, 100);
    expect(tight.k).toBe(NARROWEST);
    expect(200 * tight.k * tight.shrink).toBeCloseTo(100, 6);
  });

  it("give a channel with two digits more of the wall", () => {
    const one = streetArt(TEAMS[0]!, cityOf("T01")).channel;
    const two = streetArt(TEAMS[2]!, cityOf("T03")).channel;
    expect(cityOf("T03").channel).toBeGreaterThan(9);
    expect(two.width).toBeGreaterThan(one.width);
    expect(two.height).toBe(one.height);
    expect(widened(STREET.signs[0]!, 1)).toBe(STREET.signs[0]);
  });

  it("name the store for the team and not its city", () => {
    for (const t of TEAMS) {
      expect(nickname(t).length, t.name).toBeGreaterThan(0);
      expect(nickname(t), t.name).not.toContain(t.city);
    }
  });

  it("use only letters the fonts have, and no city shares its paper, bar or club", () => {
    const cities = TEAMS.map((t) => cityOf(t.id));
    for (const c of cities) {
      for (const words of [...c.paper, c.motto, c.radio, ...c.bar, c.club]) expect(words).toMatch(/^[A-Za-z0-9 ,.'&-]+$/);
    }
    for (const named of [paperName, barName, clubName]) expect(new Set(cities.map(named)).size, named.name).toBe(32);
  });

  it("have their paints within what the painter takes, for every team, picture and light", () => {
    const art = streetArt(TEAMS[0]!, cityOf("T01"), mark);
    const fits = (dressed: Dress | undefined, what: string): void => {
      const paints = dressed?.paints ?? [];
      expect(paints.length, what).toBeLessThanOrEqual(MOST_PAINTS);
      const { outlines, channels } = outlinesOf(paints);
      for (const [i, p] of paints.entries()) expect(outlines[channels[i]!], what).toBe(p.outline);
    };
    for (const team of TEAMS) {
      for (const light of LIGHTS) for (const picture of PICTURES) fits(streetDress(picture, light, team, art), `${team.name} ${picture} ${light}`);
      for (const id of INSIDE) fits(cityDress(id, team, art), `${team.name} ${id}`);
    }
  });

  it("find the fans who run past in the film alone, and only in the light they are filmed in", () => {
    const art = streetArt(TEAMS[0]!, cityOf("T01"), mark);
    for (const light of LIGHTS) {
      const crowd = light.startsWith("sunday");
      for (const picture of PICTURES) {
        const dressed = streetDress(picture, light, TEAMS[0]!, art);
        expect(dressed?.runs !== undefined, `${picture} ${light}`).toBe(crowd && picture === "film");
        if (picture !== "far") expect(dressed?.fine === true, `${picture} ${light}`).toBe(crowd);
      }
    }
  });

  it("leave a team without a second color its first, and nothing that asks for the second", () => {
    const art = streetArt(TEAMS[0]!, cityOf("T01"));
    const one = { colors: { primary: "#c8102e" } } as unknown as (typeof TEAMS)[number];
    const all = [...LIGHTS.flatMap((l) => PICTURES.map((p) => streetDress(p, l, one, art))), ...INSIDE.map((id) => cityDress(id, one, art))];
    for (const dressed of all) {
      if (dressed === undefined || dressed.paints.length === 0) continue;
      expect(dressed.color).toBe("#c8102e");
      expect(dressed.paints.filter((p) => p.gets === "second")).toEqual([]);
    }
  });

  it("keep the brick red stripes where the team's two colors would drown them", () => {
    expect(drowned("#101820", "#1a2430")).toBe(true);
    expect(drowned("#101820", "#f4f4f4")).toBe(false);
  });
});
