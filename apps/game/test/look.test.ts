/** How the men look, as far as it can be told without a graphics card: what the officials wear, and each body's own measures. */
import { describe, expect, it, vi } from "vitest";
import { REFEREE, STRIPES, light } from "../src/gameday/look/kit.js";
import type { Look, Wears } from "../src/gameday/look/look.js";
import { PLAYER, PLAYER_AT, measures } from "../src/gameday/look/player.js";
import { Show } from "../src/gameday/look/show.js";
import type { Reel, ReelMan } from "../src/gameday/reel.js";
import { BODIES } from "../src/gameday/skeleton.js";
import { FILM, RIGS } from "./film.js";

// there is no canvas to paint on here
vi.mock("../src/gameday/look/paint.js", () => ({ paintField: () => undefined, helmetMarks: () => undefined, nameplates: () => undefined, digits: () => undefined }));
vi.mock("../src/gameday/look/bulbs.js", () => ({ Bulbs: class {}, fits: () => 1 }));

/** What everybody wears on a play: two players, then the seven officials as a reel has them, the referee first. */
function dressed(): Wears[] {
  const look = { setTeams: () => {}, setNames: () => {}, setCall: () => {} } as unknown as Look;
  const show = new Show(look, FILM, { team: FILM.game.home, mark: undefined }, { team: FILM.game.away, mark: undefined });
  const players = FILM.men.slice(0, 2).map((m, i) => ({ who: m.player, girth: 0.01, own: i }));
  const officials = Array.from({ length: 7 }, (_, nth) => ({ who: undefined, girth: -0.004, own: 31 + nth * 17 }));
  const men = [...players, ...officials] as unknown as ReelMan[];
  show.load(FILM.plays[2]!, { men, moments: [] } as unknown as Reel);
  return men.map((man) => show["wears"].get(man)!);
}

describe("the officials' clothes", () => {
  const [first, second, ...officials] = dressed();

  it("are the same seven striped shirts and black trousers, with a white cap for the referee alone", () => {
    expect(officials).toHaveLength(7);
    expect(officials.map((w) => w.kit)).toEqual([REFEREE, STRIPES, STRIPES, STRIPES, STRIPES, STRIPES, STRIPES]);
    expect(REFEREE).toEqual({ ...STRIPES, helmet: light("#dedcd6") });
    expect(STRIPES.helmet[0]).toBeLessThan(0.02);
    expect(STRIPES.jersey[0]).toBeGreaterThan(0.6);
    expect(STRIPES.trim[0]).toBeLessThan(0.02);
    expect(STRIPES.pants[0]).toBeLessThan(0.02);
  });

  it("carry no number and no name, which players do, and each man has a skin tone of his own", () => {
    for (const w of officials) expect([w.number < 0, w.name]).toEqual([true, undefined]);
    for (const w of [first!, second!]) expect(w.number >= 0 && w.name !== undefined).toBe(true);
    expect(new Set(officials.map((w) => w.skin)).size).toBe(7);
  });
});

describe("a body's own measures", () => {
  it("are its girth, its joints and how broad it is, and the first body's numbers stay as they were", () => {
    expect(measures(RIGS.lean)).toEqual({ uGirth: 0.0095, uWiden: 1, uShoulder: [0.205, -0.012, 1.455], uHip: [0.098, 0, 0.945], uKnee: [0.128, 0.012, 0.515], uAnkle: [0.142, -0.02, 0.095] });
    const big = measures(RIGS.big);
    expect(big.uGirth).toBe(0.0326);
    expect(big.uWiden).toBeCloseTo(0.228 / 0.205, 9);
    expect(big.uShoulder[0]).toBeCloseTo(0.228, 9);
    expect(measures(RIGS.official).uGirth).toBe(0);
  });

  it("all reach a shader, under the names it asks for", () => {
    for (const body of BODIES) {
      for (const name of Object.keys(measures(RIGS[body]))) expect(`${PLAYER_AT}${PLAYER}`, name).toMatch(new RegExp(`uniform [^;]*\\b${name}\\b`));
    }
  });
});
