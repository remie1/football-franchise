/** The ball and the markers without a graphics card: where the markers stand, and that what is drawn of each is all of it. */
import { describe, expect, it, vi } from "vitest";
import { PYLONS } from "../src/gameday/look/stadium.js";
import { BALL_AT, BALL_CORNERS, PYLON_AT, PYLON_CORNERS } from "../src/gameday/look/things.js";
import { drawn } from "./looked.js";

vi.mock("../src/gameday/look/paint.js", () => ({ digits: () => ({}) }));

const number = (text: string, find: RegExp): number => Number(find.exec(text)![1]);

describe("the orange markers", () => {
  /** Where the NFL has them: where goal lines and end lines meet the sidelines, and on the end lines in line with the hash marks. */
  const NFL = [
    ...[0, 10, 110, 120].flatMap((x) => [0, 53.333].map((y) => [x, y] as const)),
    ...[0, 120].flatMap((x) => [23.583, 29.75].map((y) => [x, y] as const)),
  ];

  it("stand where the NFL has them, one at each place, as near as the photo's field lets them", () => {
    expect(PYLONS).toHaveLength(NFL.length);
    const nearest = NFL.map(([x, y]) => PYLONS.filter(([px, py]) => Math.hypot(px - x, py - y) < 1.4));
    nearest.forEach((found, i) => expect(found, `at ${NFL[i]!.join(", ")}`).toHaveLength(1));
    expect(new Set(nearest.map(([marker]) => marker)).size).toBe(PYLONS.length);
  });
});

describe("what is drawn of them and of the ball", () => {
  const each = number(BALL_AT, /gl_VertexID \/ (\d+)/);

  it("is every piece of the ball its shader can make", () => {
    expect(BALL_CORNERS).toBe(number(BALL_AT, /ROUND = (\d+)/) * number(BALL_AT, /LONG = (\d+)/) * each);
  });

  it("is every side of a marker and its top, for every marker", () => {
    const top = number(PYLON_AT, /side == (\d+)/);
    expect(PYLON_CORNERS).toBe((top + 1) * number(PYLON_AT, /gl_VertexID \/ (\d+)/));
    expect(number(PYLON_AT, /STAND\[(\d+)\]/)).toBe(PYLONS.length);
  });

  it("is drawn for the sun and for the picture, the markers also while there is no ball", () => {
    for (const ball of [true, false]) {
      const told = drawn(ball);
      const markers = told.filter((t) => t.what === "drawArraysInstanced" && t.args[2] === PYLON_CORNERS);
      expect(markers.map((t) => t.args[3])).toEqual([PYLONS.length, PYLONS.length]);
      expect(told.filter((t) => t.what === "drawArrays" && t.args[2] === BALL_CORNERS)).toHaveLength(ball ? 2 : 0);
    }
  });
});
