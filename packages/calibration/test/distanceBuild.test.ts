/**
 * ADR-089 AM-23, the build half: calibration's bundles accept the distance pieces (the cone, the places with pressure by distance, the push
 * and giving ground) and refuse what the engine refuses; the five petitions' flags and the start values are the engine's (read from its
 * source); no existing bundle's digest moves; the arms' ids clash with no earlier arm. Built trees only; nothing is played here.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  buildDistanceArm,
  buildDistanceRun,
  coneAt,
  DISTANCE_ALL_IDS,
  DISTANCE_GRID_IDS,
  DISTANCE_PIECE_IDS,
  DISTANCE_START_DIALS,
  placesOf,
  PIECES_OF,
} from "../src/pocket/distanceArms.js";
import { isAnyArmId } from "../src/pocket/arms.js";
import {
  CONE_START,
  DISTANCE_PETITION_NAMES,
  EngineRulesError,
  P26_IN_CONTRACTS,
  P27_IN_CONTRACTS,
  P28A_IN_CONTRACTS,
  P28B_IN_CONTRACTS,
  P28C_IN_CONTRACTS,
  P29_IN_CONTRACTS,
  PLACES_GIVE_GROUND_START,
  PLACES_PRESSURE_START,
  PLACES_PUSH_START,
  PLACES_START,
  POCKET_1_S5A_OVERLAY,
  POCKET_1_S6_DIGEST,
  POCKET_1_S7_DIGEST,
  POCKET_1_S7_RULES,
  checkStamp,
  placesRefusal,
  step6Bundle,
  step7Bundle,
  step7DesignBlocks,
  withOverlay,
  step7OverlayAt,
  type Step7Rules,
} from "../src/pocket/rules.js";
import { DEFAULT_TUNABLES } from "@ff/engine";
import { clockOfGrid } from "../src/pocket/step5bArms.js";

const ENGINE_RULES = readFileSync(fileURLToPath(new URL("../../engine/src/sim/pocketRules.ts", import.meta.url)), "utf8");
const ENGINE_TUNABLES = readFileSync(fileURLToPath(new URL("../../engine/src/tunables.ts", import.meta.url)), "utf8");
const S7 = POCKET_1_S7_RULES as Step7Rules;

/** One `export const NAME: Type = Object.freeze({...});` of the engine's tunables, read as the value it builds. */
function engineConst(name: string): unknown {
  const m = new RegExp(`export const ${name}: [A-Za-z]+ = ([\\s\\S]*?);\\n`).exec(ENGINE_TUNABLES);
  expect(m, `${name} is declared in the engine's tunables.ts`).not.toBeNull();
  return new Function("__f", `return ${(m![1] as string).replaceAll("Object.freeze(", "__f(")}`)((x: unknown) => x);
}

describe("AM-23: the five petitions' flags are the engine's, read from its source", () => {
  const mine = { P26: P26_IN_CONTRACTS, P27: P27_IN_CONTRACTS, P28A: P28A_IN_CONTRACTS, P28B: P28B_IN_CONTRACTS, P28C: P28C_IN_CONTRACTS };
  it.each([...DISTANCE_PETITION_NAMES])("%s_IN_CONTRACTS", (name) => {
    const declared = [...ENGINE_RULES.matchAll(new RegExp(`^export const ${name}_IN_CONTRACTS = (true|false);$`, "gm"))].map((m) => m[1]);
    expect(declared, `the engine declares ${name}_IN_CONTRACTS once, as a literal`).toHaveLength(1);
    expect(mine[name], `calibration's ${name}_IN_CONTRACTS (src/pocket/rules.ts) differs from the engine's (sim/pocketRules.ts)`).toBe(declared[0] === "true");
  });
  it("all five are true since the typed yes of 2026-12-19T14:00:55Z (contracts 78473c5, the engine's lift bb0a708)", () => {
    expect(Object.values(mine)).toEqual([true, true, true, true, true]);
  });
});

describe("AM-24: P29's flag is the engine's, read from its source", () => {
  it("P29_IN_CONTRACTS", () => {
    const declared = [...ENGINE_RULES.matchAll(/^export const P29_IN_CONTRACTS = (true|false);$/gm)].map((m) => m[1]);
    expect(declared, "the engine declares P29_IN_CONTRACTS once, as a literal").toHaveLength(1);
    expect(P29_IN_CONTRACTS, "calibration's P29_IN_CONTRACTS (src/pocket/rules.ts) differs from the engine's (sim/pocketRules.ts)").toBe(declared[0] === "true");
  });
});

describe("AM-23: the start values are the engine's (tunables.ts), each a restated literal", () => {
  it.each([
    ["CONE_START", CONE_START],
    ["PLACES_START", PLACES_START],
    ["PLACES_PRESSURE_START", PLACES_PRESSURE_START],
    ["PLACES_PUSH_START", PLACES_PUSH_START],
    ["PLACES_GIVE_GROUND_START", PLACES_GIVE_GROUND_START],
  ] as const)("%s", (name, mine) => {
    expect(JSON.parse(JSON.stringify(mine)), `calibration's ${name} (src/pocket/rules.ts) differs from the engine's (tunables.ts)`).toEqual(JSON.parse(JSON.stringify(engineConst(name))));
  });
});

describe("AM-23: a bundle carries the distance pieces", () => {
  const at = (set: "CONE" | "PRESSURE" | "PUSH" | "ALL", R = 8): ReturnType<typeof buildDistanceArm> => buildDistanceArm("V8", DISTANCE_START_DIALS, { R, pieces: set });

  it("builds every arm of the run, each stamped pocket-1.s7 and passing checkStamp", () => {
    const built = buildDistanceRun(DISTANCE_START_DIALS);
    expect([...built.keys()]).toEqual([...DISTANCE_GRID_IDS, ...DISTANCE_PIECE_IDS]);
    for (const a of built.values()) {
      expect(a.rules).toBe(POCKET_1_S7_RULES);
      expect(a.tunables.engineRules?.name).toBe(POCKET_1_S7_RULES);
      expect(() => checkStamp(a.tunables, S7, `arm ${a.id}`)).not.toThrow();
    }
    expect(new Set([...built.values()].map((a) => a.overlayDigest)).size, "every arm has its own digest").toBe(built.size);
  });

  it("carries each piece exactly as its set says", () => {
    const cone = at("CONE").tunables.pocket;
    expect(cone.sight?.cone).toEqual(CONE_START);
    expect(cone.places).toBeUndefined();
    const p = at("PRESSURE").tunables.pocket.places!;
    expect(Object.keys(p).sort()).toEqual(["pile", "pressure", "qb", "run"]);
    const q = at("PUSH").tunables.pocket.places!;
    expect(Object.keys(q).sort()).toEqual(["pile", "pressure", "push", "qb", "run"]);
    const all = at("ALL").tunables.pocket.places!;
    expect(Object.keys(all).sort()).toEqual(["giveGround", "pile", "pressure", "push", "qb", "run"]);
    expect(all.pressure).toEqual(PLACES_PRESSURE_START);
    expect(all.push).toEqual(PLACES_PUSH_START);
    expect(all.giveGround).toEqual(PLACES_GIVE_GROUND_START);
  });

  it("puts the two fitted dials where the fits say, and nothing else moves with them", () => {
    const a = buildDistanceArm("V8", { coneFreeBase: 41, pressureFeltSeconds: 0.75 });
    expect(a.tunables.pocket.sight?.cone?.free).toEqual({ base: 41, perPoint: 0.25 });
    expect(a.tunables.pocket.sight?.cone?.blocked).toEqual(CONE_START.blocked);
    expect(a.tunables.pocket.places?.pressure).toEqual({ ...PLACES_PRESSURE_START, pressureFeltSeconds: 0.75 });
    expect(a.overlayDigest).not.toBe(buildDistanceArm("V8", DISTANCE_START_DIALS).overlayDigest);
  });

  it("leaves every earlier bundle's digest where it was", () => {
    expect(step6Bundle().engineRules?.overlayDigest).toBe(POCKET_1_S6_DIGEST);
    expect(step7Bundle().engineRules?.overlayDigest).toBe(POCKET_1_S7_DIGEST);
    // The design blocks, with a places block absent, build the same overlay digest as ever, at the L clocks too.
    const blocks = step7DesignBlocks();
    expect(step7Bundle({ ...blocks }, clockOfGrid({ shape: "L", R: 8 })).engineRules?.overlayDigest).toBe(step7Bundle(blocks, clockOfGrid({ shape: "L", R: 8 })).engineRules?.overlayDigest);
  });

  it("refuses what the engine refuses, by its words", () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const overlayWith = (patch: (b: any) => void, R = 8): (() => unknown) => () => {
      const blocks = JSON.parse(JSON.stringify(buildDistanceArm("V8", DISTANCE_START_DIALS, { R }).tunables.pocket)) as { sight: any; places?: any; feel?: any; outs: any };
      patch(blocks as never);
      return step7Bundle({ outs: blocks.outs, sight: blocks.sight, feel: blocks.feel, ...(blocks.places === undefined ? {} : { places: blocks.places }) } as never, clockOfGrid({ shape: "L", R }));
    };
    expect(overlayWith((b) => { b.sight.registration.kind = "FIRST_LOOK"; delete b.places; })).toThrow(/pocket\.sight\.registration|cone/);
    expect(overlayWith((b) => { delete b.sight.registration; delete b.places; })).toThrow(/pocket\.sight\.cone under no pocket\.sight\.registration: the cone bends a look's d100/);
    expect(overlayWith((b) => { b.sight.cone.stray = 1; })).toThrow(/pocket\.sight\.cone\.stray is not a key of the vision cone/);
    expect(overlayWith((b) => { b.sight.cone.free.base = -1; })).toThrow(/pocket\.sight\.cone\.free\.base must be a finite number, 0 or more/);
    expect(overlayWith((b) => { b.sight.cone.middleHalfWidthYards = 0; })).toThrow(/middleHalfWidthYards must be a finite number above 0/);
    expect(overlayWith((b) => { b.places.qb.depthByTime.gun[0] = 4.7; })).toThrow(/pocket\.places\.qb\.depthByTime\.gun must be exactly \[4\.6, 4\.7, 5\.3, 6\.4, 7\.4, 7\.9\] \(MEASURED/);
    expect(overlayWith((b) => { b.places.pile.tackle[6] = 7; })).toThrow(/pocket\.places\.pile\.tackle must be exactly/);
    expect(overlayWith((b) => { b.places.qb.stray = 1; })).toThrow(/pocket\.places\.qb\.stray is not a key of the quarterback's place/);
    expect(overlayWith((b) => { b.places.stray = 1; })).toThrow(/pocket\.places\.stray is not a key of the places block/);
    expect(overlayWith((b) => { b.places.pressure.pressureFeltSeconds = 0.4; })).toThrow(/pressureFeltSeconds \(0\.4\) is below arrival\.collapsingWithinSeconds \(0\.5\)/);
    expect(overlayWith((b) => { delete b.sight.cone; })).toThrow(/pocket\.places\.pressure without the vision cone/);
    expect(overlayWith((b) => { delete b.places.pressure; delete b.places.push; })).toThrow(/pocket\.places\.giveGround without pocket\.places\.pressure or pocket\.places\.push/);
    expect(overlayWith((b) => { b.places.giveGround.appeal.terms[0].attr = "nope"; })).toThrow(/is not a rating of the attribute registry/);
    expect(overlayWith((b) => { b.places.giveGround.giveGroundYards = 0; })).toThrow(/giveGroundYards must be a finite number above 0/);
  });

  it("refuses the places on shape S and with no clock, and the cone or the places under another rules name", () => {
    const places = placesOf("ALL", 1.0);
    expect(() => step7Bundle({ ...step7DesignBlocks(), sight: { ...step7DesignBlocks().sight!, cone: coneAt(28) }, places }, undefined)).toThrow(/the places block \(pocket\.places\) on shape S/);
    const l = step7OverlayAt({ ...step7DesignBlocks(), places }, clockOfGrid({ shape: "L", R: 6 }));
    expect(() => withOverlay(DEFAULT_TUNABLES, "pocket-1.s6" as never, l as never)).toThrow(/carries no (distance block|step-7 block|felt pressure)/);
    // ADR-089 M.12 R30 (AM-25): pocket-1.s5b carries the places without the felt pressure or giving ground; older names carry none.
    expect(() => withOverlay(DEFAULT_TUNABLES, "pocket-1.s5a" as never, l as never)).toThrow(/carries no (distance block|step-6 block|step-7 block)/);
  });

  it("each petition withheld refuses its piece by name, before any game", () => {
    const arm = at("ALL");
    const without = (name: (typeof DISTANCE_PETITION_NAMES)[number]): string | undefined => placesRefusal(arm.tunables, { [name]: false });
    expect(placesRefusal(arm.tunables)).toBeUndefined();
    expect(without("P28A")).toMatch(/^the vision cone \(pocket\.sight\.cone\) is refused before any game until petition P28A is lifted/);
    expect(without("P27")).toMatch(/^the places block \(pocket\.places\) is refused before any game until petition P27 is lifted/);
    expect(without("P28B")).toMatch(/^pocket\.places\.pressure is refused before any game until petition P28B is lifted/);
    expect(without("P28C")).toMatch(/^pocket\.places\.push is refused before any game until petition P28C is lifted/);
    expect(without("P26")).toMatch(/^pocket\.places\.giveGround is refused before any game until petition P26 is lifted/);
    for (const name of DISTANCE_PETITION_NAMES) expect(() => checkStamp(arm.tunables, S7, "arm V8", { [name]: false } as never), name).toThrow(EngineRulesError);
    expect(() => buildDistanceArm("V8", DISTANCE_START_DIALS, { petitions: { P28B: false } })).toThrow(/pocket\.places\.pressure is refused before any game until petition P28B/);
  });

  it("refuses a tree whose dial changed after stamping (the digest is the tree's)", () => {
    const arm = at("ALL");
    const moved = { ...arm.tunables, pocket: { ...arm.tunables.pocket, places: { ...arm.tunables.pocket.places!, pressure: { ...PLACES_PRESSURE_START, pressureFeltSeconds: 0.6 } } } };
    expect(() => checkStamp(moved as never, S7, "arm V8")).toThrow(/a dial changed after stamping/);
  });
});

describe("AM-23: the arms' ids", () => {
  it("are V4 to V10 and V12, VC, VP, VQ and VF1 to VF4, and clash with no earlier arm", () => {
    expect([...DISTANCE_GRID_IDS]).toEqual(["V4", "V5", "V6", "V7", "V8", "V9", "V10", "V12"]);
    expect([...DISTANCE_PIECE_IDS]).toEqual(["VC", "VP", "VQ"]);
    expect([...DISTANCE_ALL_IDS]).toEqual(["V4", "V5", "V6", "V7", "V8", "V9", "V10", "V12", "VC", "VP", "VQ", "VF1", "VF2", "VF3", "VF4"]);
    for (const id of DISTANCE_ALL_IDS) expect(isAnyArmId(id), id).toBe(false);
    expect(Object.keys(PIECES_OF).sort()).toEqual([...DISTANCE_ALL_IDS].sort());
  });
  it("the grid is every piece on at its own clock; the pieces alone are at R = 8", () => {
    for (const id of DISTANCE_GRID_IDS) {
      const a = buildDistanceArm(id, DISTANCE_START_DIALS);
      expect(a.at).toEqual({ shape: "L", R: Number(id.slice(1)) });
      expect(a.tunables.passRush.repClock?.fullExpressionSeconds).toBe(Number(id.slice(1)));
      expect(a.pieces).toBe("ALL");
    }
    for (const id of DISTANCE_PIECE_IDS) expect(buildDistanceArm(id, DISTANCE_START_DIALS).at).toEqual({ shape: "L", R: 8 });
    expect(buildDistanceArm("VC", DISTANCE_START_DIALS).pieces).toBe("CONE");
    expect(buildDistanceArm("VP", DISTANCE_START_DIALS).pieces).toBe("PRESSURE");
    expect(buildDistanceArm("VQ", DISTANCE_START_DIALS).pieces).toBe("PUSH");
    expect(() => buildDistanceArm("N8", DISTANCE_START_DIALS)).toThrow(/not a distance arm/);
  });
  it("POCKET_1_S5A_OVERLAY is untouched by any of it (no places, no cone)", () => {
    expect(POCKET_1_S5A_OVERLAY.pocket?.places).toBeUndefined();
    expect(POCKET_1_S5A_OVERLAY.pocket?.sight).toBeUndefined();
  });
});
