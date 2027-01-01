/** The turf of a close look without a graphics card: how its two pictures become one, and that who reads it is told what it asks. */
import { describe, expect, it, vi } from "vitest";
import { HEIGHT, TURF, layTurf } from "../src/gameday/look/turf.js";
import { compile } from "../src/scenes/gl.js";
import { card, uniforms, type Thing } from "./card.js";
import { drawn } from "./looked.js";

vi.mock("../src/gameday/look/paint.js", () => ({ digits: () => ({}) }));

describe("laying the height beside the light", () => {
  const { gl, told } = card();
  const program = compile(gl, "", HEIGHT);
  const [into, height] = [gl.createTexture()!, gl.createTexture()!];
  told.length = 0;
  layTurf(gl, program, into, { width: 8, height: 4 } as ImageBitmap, height);
  const all = (what: string): unknown[][] => told.filter((t) => t.what === what).map((t) => t.args);
  const when = (what: string): number => told.findIndex((t) => t.what === what);

  it("draws into the light's alpha and nowhere else", () => {
    expect(all("framebufferTexture2D").map((args) => args[3])).toEqual([into]);
    expect(all("colorMask")).toEqual([[false, false, false, true], [true, true, true, true]]);
    expect(all("drawArrays")).toHaveLength(1);
    expect(when("colorMask")).toBeLessThan(when("drawArrays"));
    expect(told.map((t) => t.what).lastIndexOf("colorMask")).toBeGreaterThan(when("drawArrays"));
  });

  it("leaves the card as it was, and only the one texture of the two", () => {
    expect(all("bindFramebuffer").at(-1)![1]).toBe(null);
    expect(all("deleteFramebuffer")).toEqual([[all("bindFramebuffer")[0]![1]]]);
    expect(all("deleteProgram")).toEqual([[program.program]]);
    expect(all("deleteTexture")).toEqual([[height]]);
  });
});

describe("the turf's uniforms", () => {
  it("are all told to every program that reads the turf", () => {
    const told = drawn(true);
    const set = new Map<Thing, Set<string>>();
    let used: Thing | undefined;
    for (const { what, args } of told) {
      if (what === "useProgram") used = args[0] as Thing;
      if (!/^uniform/.test(what) || args[0] === null) continue;
      const { program, name } = args[0] as { program: Thing; name: string };
      expect(program, name).toBe(used);
      set.set(program, (set.get(program) ?? new Set()).add(name));
    }
    const readers = [...set].filter(([program]) => program.text.includes(TURF));
    expect(readers).toHaveLength(4);   // the ground, a man, the ball and the markers
    expect(uniforms(TURF).length).toBeGreaterThan(5);
    for (const [, names] of readers) expect(uniforms(TURF).filter((name) => !names.has(name))).toEqual([]);
  });
});
