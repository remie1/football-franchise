/**
 * ADR-098 §3: the host runs in a browser too (one codebase, shipped to the browser and as a desktop
 * app). Bundling it for the browser fails on any `node:` import anywhere below it, so this test is
 * the wall: a season-code change that reaches for the disk breaks it here, not in a player's tab.
 */
import { join } from "node:path";
import { build } from "esbuild";
import { describe, expect, it } from "vitest";

describe("the host bundles for the browser (ADR-098 §3)", () => {
  it("has no node: import anywhere it reaches", async () => {
    const result = await build({
      entryPoints: [join(__dirname, "..", "src", "index.ts")],
      bundle: true, platform: "browser", format: "esm", write: false, metafile: true, logLevel: "silent",
    });
    expect(result.errors).toEqual([]);
    const inputs = Object.keys(result.metafile!.inputs);
    expect(inputs.filter((i) => i.startsWith("node:"))).toEqual([]);
    expect(inputs.some((i) => i.includes("calibration/src/season/realSeason.ts"))).toBe(true);
  }, 60_000);
});
