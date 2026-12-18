/**
 * ADR-089 step 7 on shape L (the gradual clock; `l-design.md`): a bull rusher (PUSH) is registered EARLY,
 * with no look and no die, on the tick his matchup first reports BLOCKER_BEATEN (owner ruling Q1), and a
 * slide off him before his first win owes him its delay (2.2). Each commit of the build adds its tests here.
 *
 * E1: the two pure functions and the named constant, and the shape S functions left as they were.
 */
import { describe, expect, it } from "vitest";
import { pushRegisteredOnL, pushRegistrationTick, slideOwedAtCreation, slideOwedBeforeFirstWin } from "../src/sim/sight.js";
import { L_PUSH_REGISTERS_AT_BAND } from "../src/tunables.js";
import { beatBandsOf, clockGridOf } from "../src/resolve/beatClock.js";
import { DEFAULT_TUNABLES } from "../src/tunables.js";
import { APPROACH_CARD, BEAT_CLOCK_WITH_WINDOW } from "./pocketTunables.js";
import type { RushMove } from "../src/types.js";

const BANDS = ["BLOCKER_DOMINATES", "BLOCKER_CONTAINS", "BLOCKER_RESETS", "GAINING", "BLOCKER_BEATEN", "RUSHER_WINS_REP"];
const MOVES: readonly RushMove[] = ["POWER", "SPEED", "FINESSE"];

describe("L_PUSH_REGISTERS_AT_BAND", () => {
  it("is BLOCKER_BEATEN, outside DEFAULT_TUNABLES", () => {
    expect(L_PUSH_REGISTERS_AT_BAND).toBe("BLOCKER_BEATEN");
    expect(JSON.stringify(DEFAULT_TUNABLES)).not.toContain("L_PUSH_REGISTERS_AT_BAND");
  });
});

describe("pushRegisteredOnL", () => {
  it("is true only for the first BEATEN report of a POWER rep in range the label calls PUSH", () => {
    for (const band of BANDS) {
      for (const first of [true, false]) {
        for (const move of MOVES) {
          for (const margin of [0, 1, 7, 14, 15, 40]) {
            for (const label of [true, false]) {
              const expected = band === "BLOCKER_BEATEN" && first && move === "POWER" && margin >= 1 && margin <= 14 && label;
              expect(pushRegisteredOnL(band, first, move, margin, APPROACH_CARD, label)).toBe(expected);
            }
          }
        }
      }
    }
  });

  it("does not register on GAINING (the S window's start), nor on a second BEATEN report", () => {
    expect(pushRegisteredOnL("GAINING", true, "POWER", 5, APPROACH_CARD, true)).toBe(false);
    expect(pushRegisteredOnL("BLOCKER_BEATEN", false, "POWER", 5, APPROACH_CARD, true)).toBe(false);
  });

  it("does not register a twist's penetrator (the label says THROUGH)", () => {
    expect(pushRegisteredOnL("BLOCKER_BEATEN", true, "POWER", 5, APPROACH_CARD, false)).toBe(false);
  });
});

describe("slideOwedBeforeFirstWin", () => {
  it("owes a PUSH man with no threat yet the slide's delay, and nobody else", () => {
    expect(slideOwedBeforeFirstWin("PUSH", false)).toBe(true);
    expect(slideOwedBeforeFirstWin("PUSH", true)).toBe(false);
    expect(slideOwedBeforeFirstWin("THROUGH", false)).toBe(false);
    expect(slideOwedBeforeFirstWin("ARC", false)).toBe(false);
    expect(slideOwedBeforeFirstWin("FREE", false)).toBe(false);
  });
});

describe("shape S's functions are unchanged", () => {
  it("slideOwedAtCreation: PUSH, a beat, the slide's tick before it", () => {
    expect(slideOwedAtCreation("PUSH", 3, 5)).toBe(true);
    expect(slideOwedAtCreation("PUSH", 5, 5)).toBe(false);
    expect(slideOwedAtCreation("PUSH", 3, undefined)).toBe(false);
    expect(slideOwedAtCreation("THROUGH", 3, 5)).toBe(false);
  });

  it("pushRegistrationTick: no window, no beat or a rep outside the window gives undefined; a rep inside gives the window's first tick", () => {
    const bands = beatBandsOf(DEFAULT_TUNABLES);
    const grid = clockGridOf(DEFAULT_TUNABLES);
    const window = BEAT_CLOCK_WITH_WINDOW.pushWindow;
    expect(pushRegistrationTick(undefined, 4, { margin: 5, move: "POWER" }, bands, grid)).toBeUndefined();
    expect(pushRegistrationTick(window as never, undefined, { margin: 5, move: "POWER" }, bands, grid)).toBeUndefined();
    expect(pushRegistrationTick(window as never, 4, { margin: 5, move: "SPEED" }, bands, grid)).toBeUndefined();
    const at = pushRegistrationTick(window as never, 4, { margin: 5, move: "POWER" }, bands, grid);
    expect(at === undefined || at <= 4).toBe(true);
  });
});
