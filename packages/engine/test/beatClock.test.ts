/**
 * ADR-089, the tick grid (`resolve/beatClock.ts`): which half-second tick a time falls on.
 */
import { describe, expect, it } from "vitest";
import { beatTickOf, clockGridOf } from "../src/resolve/beatClock.js";
import { DEFAULT_TUNABLES } from "../src/tunables.js";

describe("ADR-089, the tick grid", () => {
  it("is the clock's first tick, step and last tick", () => {
    expect(clockGridOf(DEFAULT_TUNABLES)).toEqual({
      firstTick: DEFAULT_TUNABLES.clock.firstTick,
      tickStepSeconds: DEFAULT_TUNABLES.clock.tickStepSeconds,
      maxTick: DEFAULT_TUNABLES.clock.maxTick,
    });
  });

  it("beats on the first tick at or after T, and never when T is past the last tick (O21)", () => {
    expect(beatTickOf(DEFAULT_TUNABLES, 0)).toBe(0.5);
    expect(beatTickOf(DEFAULT_TUNABLES, 0.5)).toBe(0.5);
    expect(beatTickOf(DEFAULT_TUNABLES, 0.5 + 1e-12)).toBe(0.5);
    expect(beatTickOf(DEFAULT_TUNABLES, 0.50001)).toBe(1.0);
    expect(beatTickOf(DEFAULT_TUNABLES, 2.2)).toBe(2.5);
    expect(beatTickOf(DEFAULT_TUNABLES, 6.0)).toBe(6.0);
    expect(beatTickOf(DEFAULT_TUNABLES, 6.0001)).toBeUndefined();
    expect(beatTickOf(DEFAULT_TUNABLES, 40)).toBeUndefined();
    expect(() => beatTickOf(DEFAULT_TUNABLES, Number.POSITIVE_INFINITY)).toThrow(RangeError);
  });
});
