/**
 * ADR-087 §12.1 (step AB3): the aging options on the command line (`agingFlags.ts`), and how they
 * travel: into the players' switches (`PlayerSwitches`) and from there to the stand-in loader, the
 * generator and franchise's players' steps, so a run with `aging: "ability"` reaches the steps with
 * every man's 12 fade shifts (the AB2 trap: the loader drops them unless the switches carry the
 * aging). Also the calibration copy of the ability groups against franchise's own table (§12.2.7,
 * test 11: one digest, pinned on both sides).
 */
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { ABILITY_GROUPS, type CalendarStamp, type PlayerState } from "@ff/contracts";
import { generateDraftClass } from "@ff/attributes";
import {
  CURVE_SMARTS_SNAPS, DURABILITY_PER_POINT, SET_SMARTS_SNAPS, actingRules, agingFromRecord, agingLabel, assertRulesAct, readAgingFlag, sameAging, seasonAging,
  seasonPlayers, settleAging, type AgingFlags, type AgingSwitches,
} from "../src/season/agingFlags.js";
import { draftClassOptions, runCapCheck, type CapCheckInput } from "../src/season/capCheck.js";
import { ABILITY_GROUP_COPY, ABILITY_GROUP_DIGEST, CONTACT_ROLL_SETS, CONTACT_ROLL_SETS_DIGEST, contactOf } from "../src/season/careerAging.js";
import { armInput, careerFingerprint } from "../src/season/careerCheckRun.js";
import { ARMS, agingActsOn, agingForArms, armRules, armSwitches, injuryRiskActsOn, retirementActsOn } from "../src/season/playerChecksRun.js";
import { agingOf, growthCurveOn, runRealSeason } from "../src/season/realSeason.js";
import { participationFrom } from "../src/season/participation.js";
import { readStandInFile } from "../src/season/standInLeague.js";
import type { SeasonPeople } from "../src/season/realSeason.js";

const FILE = join(__dirname, "..", "..", "attributes", "leagues", "standin-2026-10-23.json");
const text = readFileSync(FILE, "utf8");
const file = readStandInFile(text);

/** The flags of one command line, read and settled as the commands read them. */
function flags(...argv: string[]) {
  const into: AgingFlags = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]!;
    if (!readAgingFlag(arg, () => { const v = argv[++i]; if (v === undefined) throw new SyntaxError(`${arg} requires a value`); return v; }, into)) {
      throw new SyntaxError(`not an aging flag: ${arg}`);
    }
  }
  return settleAging(into);
}

describe("the aging flags (§12.1)", () => {
  it("reads --aging, the tuning flags and --ability-rules, and drops the defaults", () => {
    expect(flags()).toEqual({});
    expect(flags("--aging", "position")).toEqual({});
    expect(flags("--aging", "ability")).toEqual({ aging: "ability" });
    // AB5 and AB8: --ability-rules sets --injury-risk spot and --retirement choice beside --aging ability.
    expect(flags("--ability-rules")).toStrictEqual({ aging: "ability", injuryRisk: "spot", retirement: "choice" });
    expect(flags("--aging", "ability", "--ability-rules")).toStrictEqual({ aging: "ability", injuryRisk: "spot", retirement: "choice" });
    expect(flags("--aging", "ability", "--ability-curves", "D")).toEqual({ aging: "ability" });
    expect(flags("--aging", "ability", "--ability-curves", "B", "--technique-knee", "--smarts-snaps", "0.225"))
      .toEqual({ aging: "ability", abilityCurves: "B", techniqueKnee: true, smartsSnaps: 0.225 });
    expect(flags("--ability-rules", "--smarts-snaps", "0")).toStrictEqual({ aging: "ability", smartsSnaps: 0, injuryRisk: "spot", retirement: "choice" });
    // A smarts-snaps value equal to the chosen set's own is that set's rules: dropped, one name for one set of rules.
    expect(flags("--aging", "ability", "--smarts-snaps", "0.45")).toStrictEqual({ aging: "ability" });
    expect(flags("--aging", "ability", "--ability-curves", "B", "--smarts-snaps", "0.45")).toStrictEqual({ aging: "ability", abilityCurves: "B" });
    expect(agingLabel({ aging: "ability", smartsSnaps: 0.45 })).toBe("ability");
    expect(agingFromRecord({ development: true, injuries: true, aging: "ability", smartsSnaps: 0.45 })).toStrictEqual({ aging: "ability" });
  });

  it("holds each set's own smarts snaps as franchise's table does (ABILITY_CURVES, read from its source)", () => {
    const source = readFileSync(join(__dirname, "..", "..", "franchise", "src", "players", "aging.ts"), "utf8");
    const own = (set: "D" | "B") => Number(new RegExp(`\\n  ${set}: \\{[\\s\\S]*?\\n    smartsSnaps: ([0-9.]+),`).exec(source)?.[1]);
    expect(own("D")).toBe(SET_SMARTS_SNAPS.D);
    expect(own("B")).toBe(SET_SMARTS_SNAPS.B);
    expect(SET_SMARTS_SNAPS).toEqual({ D: 0.45, B: 0.45 });
  });

  it("reads --free-agents-retire (§12.14) with --retirement choice only, keeps it beside retirement, and names it choice-fa", () => {
    expect(flags("--injury-risk", "spot", "--retirement", "choice", "--free-agents-retire")).toStrictEqual({ injuryRisk: "spot", retirement: "choice", freeAgentsRetire: true });
    expect(flags("--ability-rules", "--free-agents-retire")).toStrictEqual({ aging: "ability", injuryRisk: "spot", retirement: "choice", freeAgentsRetire: true });
    expect(() => flags("--free-agents-retire")).toThrow(/add --retirement choice/);
    expect(() => flags("--retirement", "unsigned", "--free-agents-retire")).toThrow(/add --retirement choice/);
    expect(agingLabel(flags("--ability-rules", "--free-agents-retire"))).toBe("ability-spot-choice-fa");
    expect(agingLabel(flags("--retirement", "choice", "--free-agents-retire"))).toBe("choice-fa");
    expect(sameAging(flags("--ability-rules", "--free-agents-retire"), flags("--ability-rules"))).toBe(false);
    expect(agingFromRecord({ development: true, injuries: true, retirement: "choice", freeAgentsRetire: true })).toStrictEqual({ retirement: "choice", freeAgentsRetire: true });
    expect(() => agingFromRecord({ development: true, injuries: true, retirement: "choice", freeAgentsRetire: "yes" })).toThrow(/not true or false/);
    // It travels with retirement (either switch on), never with the aging options alone.
    expect(actingRules({ retirement: "choice", freeAgentsRetire: true }, { development: false, injuries: true })).toStrictEqual({ retirement: "choice", freeAgentsRetire: true });
    expect(actingRules({ retirement: "choice", freeAgentsRetire: true }, { development: false, injuries: false })).toStrictEqual({});
    expect(agingOf({ injuries: true, retirement: "choice", freeAgentsRetire: true })).toStrictEqual({ retirement: "choice", freeAgentsRetire: true });
    expect(agingOf({ injuries: true, retirement: "choice" })).toStrictEqual({ retirement: "choice" });
  });

  it("reads --let-go-stop (§12.15) with --retirement choice only, keeps it beside retirement, and names it -stop", () => {
    expect(flags("--injury-risk", "spot", "--retirement", "choice", "--let-go-stop")).toStrictEqual({ injuryRisk: "spot", retirement: "choice", letGoStop: true });
    expect(flags("--ability-rules", "--let-go-stop")).toStrictEqual({ aging: "ability", injuryRisk: "spot", retirement: "choice", letGoStop: true });
    expect(() => flags("--let-go-stop")).toThrow(/add --retirement choice/);
    expect(() => flags("--retirement", "unsigned", "--let-go-stop")).toThrow(/add --retirement choice/);
    expect(agingLabel(flags("--retirement", "choice", "--let-go-stop"))).toBe("choice-stop");
    expect(agingLabel(flags("--retirement", "choice", "--free-agents-retire", "--let-go-stop"))).toBe("choice-fa-stop");
    expect(agingLabel(flags("--ability-rules", "--let-go-stop"))).toBe("ability-spot-choice-stop");
    expect(agingLabel(flags("--ability-rules", "--free-agents-retire", "--let-go-stop"))).toBe("ability-spot-choice-fa-stop");
    expect(sameAging(flags("--ability-rules", "--let-go-stop"), flags("--ability-rules"))).toBe(false);
    expect(agingFromRecord({ development: true, injuries: true, retirement: "choice", letGoStop: true })).toStrictEqual({ retirement: "choice", letGoStop: true });
    expect(() => agingFromRecord({ development: true, injuries: true, retirement: "choice", letGoStop: "yes" })).toThrow(/not true or false/);
    expect(actingRules({ retirement: "choice", letGoStop: true }, { development: false, injuries: true })).toStrictEqual({ retirement: "choice", letGoStop: true });
    expect(actingRules({ retirement: "choice", letGoStop: true }, { development: false, injuries: false })).toStrictEqual({});
    expect(agingOf({ injuries: true, retirement: "choice", letGoStop: true })).toStrictEqual({ retirement: "choice", letGoStop: true });
  });

  it("reads --hurt-retire (§12.16) with --retirement choice only, keeps it beside retirement, and names it -hurt", () => {
    expect(flags("--injury-risk", "spot", "--retirement", "choice", "--hurt-retire")).toStrictEqual({ injuryRisk: "spot", retirement: "choice", hurtRetire: true });
    expect(flags("--ability-rules", "--hurt-retire")).toStrictEqual({ aging: "ability", injuryRisk: "spot", retirement: "choice", hurtRetire: true });
    expect(() => flags("--hurt-retire")).toThrow(/add --retirement choice/);
    expect(() => flags("--retirement", "unsigned", "--hurt-retire")).toThrow(/add --retirement choice/);
    expect(agingLabel(flags("--retirement", "choice", "--hurt-retire"))).toBe("choice-hurt");
    expect(agingLabel(flags("--retirement", "choice", "--free-agents-retire", "--hurt-retire"))).toBe("choice-fa-hurt");
    expect(agingLabel(flags("--retirement", "choice", "--let-go-stop", "--hurt-retire"))).toBe("choice-stop-hurt");
    expect(agingLabel(flags("--retirement", "choice", "--free-agents-retire", "--let-go-stop", "--hurt-retire"))).toBe("choice-fa-stop-hurt");
    expect(agingLabel(flags("--ability-rules", "--let-go-stop", "--hurt-retire"))).toBe("ability-spot-choice-stop-hurt");
    expect(sameAging(flags("--ability-rules", "--hurt-retire"), flags("--ability-rules"))).toBe(false);
    expect(agingFromRecord({ development: true, injuries: true, retirement: "choice", hurtRetire: true })).toStrictEqual({ retirement: "choice", hurtRetire: true });
    expect(() => agingFromRecord({ development: true, injuries: true, retirement: "choice", hurtRetire: "yes" })).toThrow(/not true or false/);
    expect(actingRules({ retirement: "choice", hurtRetire: true }, { development: false, injuries: true })).toStrictEqual({ retirement: "choice", hurtRetire: true });
    expect(actingRules({ retirement: "choice", hurtRetire: true }, { development: false, injuries: false })).toStrictEqual({});
    expect(agingOf({ injuries: true, retirement: "choice", hurtRetire: true })).toStrictEqual({ retirement: "choice", hurtRetire: true });
    // off adds no key anywhere
    expect(Object.keys(flags("--ability-rules", "--let-go-stop"))).not.toContain("hurtRetire");
    expect(Object.keys(agingOf({ injuries: true, retirement: "choice" }))).not.toContain("hurtRetire");
  });

  it("reads --deal-rates (§12.19) with --retirement choice only, keeps it beside retirement, and names it -deal", () => {
    expect(flags("--injury-risk", "spot", "--retirement", "choice", "--deal-rates")).toStrictEqual({ injuryRisk: "spot", retirement: "choice", dealRates: true });
    expect(flags("--ability-rules", "--deal-rates")).toStrictEqual({ aging: "ability", injuryRisk: "spot", retirement: "choice", dealRates: true });
    expect(() => flags("--deal-rates")).toThrow(/add --retirement choice/);
    expect(() => flags("--retirement", "unsigned", "--deal-rates")).toThrow(/add --retirement choice/);
    expect(agingLabel(flags("--retirement", "choice", "--deal-rates"))).toBe("choice-deal");
    expect(agingLabel(flags("--retirement", "choice", "--free-agents-retire", "--deal-rates"))).toBe("choice-fa-deal");
    expect(agingLabel(flags("--retirement", "choice", "--let-go-stop", "--hurt-retire", "--deal-rates"))).toBe("choice-stop-hurt-deal");
    expect(agingLabel(flags("--ability-rules", "--let-go-stop", "--hurt-retire", "--deal-rates"))).toBe("ability-spot-choice-stop-hurt-deal");
    expect(sameAging(flags("--ability-rules", "--deal-rates"), flags("--ability-rules"))).toBe(false);
    expect(agingFromRecord({ development: true, injuries: true, retirement: "choice", dealRates: true })).toStrictEqual({ retirement: "choice", dealRates: true });
    expect(agingFromRecord({ development: true, injuries: true, retirement: "choice", hurtRetire: true, dealRates: true })).toStrictEqual({ retirement: "choice", hurtRetire: true, dealRates: true });
    expect(() => agingFromRecord({ development: true, injuries: true, retirement: "choice", dealRates: "yes" })).toThrow(/not true or false/);
    expect(actingRules({ retirement: "choice", dealRates: true }, { development: false, injuries: true })).toStrictEqual({ retirement: "choice", dealRates: true });
    expect(actingRules({ retirement: "choice", dealRates: true }, { development: false, injuries: false })).toStrictEqual({});
    expect(agingOf({ injuries: true, retirement: "choice", dealRates: true })).toStrictEqual({ retirement: "choice", dealRates: true });
    // off adds no key anywhere
    expect(Object.keys(flags("--ability-rules", "--let-go-stop", "--hurt-retire"))).not.toContain("dealRates");
    expect(Object.keys(agingOf({ injuries: true, retirement: "choice" }))).not.toContain("dealRates");
  });

  it("reads --growth (§12.13) on the ability path only, never beside --ability-curves, and names it", () => {
    expect(flags("--aging", "ability", "--growth", "standard")).toStrictEqual({ aging: "ability" });
    expect(flags("--aging", "ability", "--growth", "curve")).toStrictEqual({ aging: "ability", growth: "curve" });
    expect(flags("--ability-rules", "--growth", "curve")).toStrictEqual({ aging: "ability", growth: "curve", injuryRisk: "spot", retirement: "choice" });
    // The curve's set takes 0.15 smarts snaps of its own: that value is its rules, D's 0.45 is not.
    expect(flags("--aging", "ability", "--growth", "curve", "--smarts-snaps", "0.15")).toStrictEqual({ aging: "ability", growth: "curve" });
    expect(flags("--aging", "ability", "--growth", "curve", "--smarts-snaps", "0.45")).toStrictEqual({ aging: "ability", growth: "curve", smartsSnaps: 0.45 });
    expect(() => flags("--growth", "curve")).toThrow(/act only on the ability path/);
    expect(() => flags("--aging", "ability", "--growth", "Curve")).toThrow(/standard or curve/);
    expect(() => flags("--aging", "ability", "--growth", "curve", "--ability-curves", "D")).toThrow(/drop --ability-curves/);
    expect(agingLabel({ aging: "ability", growth: "curve" })).toBe("ability-curve");
    expect(agingLabel({ aging: "ability", growth: "curve", smartsSnaps: 0.15 })).toBe("ability-curve");
    expect(agingLabel({ ...flags("--ability-rules", "--growth", "curve", "--technique-knee") })).toBe("ability-curve-knee-spot-choice");
    expect(sameAging({ aging: "ability", growth: "curve" }, { aging: "ability" })).toBe(false);
    expect(agingFromRecord({ development: true, injuries: true, aging: "ability", growth: "curve" })).toStrictEqual({ aging: "ability", growth: "curve" });
    expect(() => agingFromRecord({ development: true, injuries: true, aging: "ability", growth: "wavy" })).toThrow(/does not know/);
    expect(actingRules({ aging: "ability", growth: "curve" }, { development: false, injuries: true })).toStrictEqual({});
    expect(actingRules({ aging: "ability", growth: "curve" }, { development: true, injuries: false })).toStrictEqual({ aging: "ability", growth: "curve" });
    expect(agingOf({ development: true, aging: "ability", growth: "curve" })).toStrictEqual({ aging: "ability", growth: "curve" });
    expect([growthCurveOn({ development: true, aging: "ability", growth: "curve" }), growthCurveOn({ development: false, aging: "ability", growth: "curve" }),
      growthCurveOn({ development: true, aging: "ability" }), growthCurveOn(undefined)]).toEqual([true, false, false, false]);
  });

  it("holds the growth curve's set's own smarts snaps as franchise's GROWTH_CURVE_SET does (read from its source)", () => {
    const source = readFileSync(join(__dirname, "..", "..", "franchise", "src", "players", "aging.ts"), "utf8");
    const own = Number(/\nexport const GROWTH_CURVE_SET: AbilityCurves = \{[\s\S]*?\n  smartsSnaps: ([0-9.]+),/.exec(source)?.[1]);
    expect(own).toBe(CURVE_SMARTS_SNAPS);
  });

  it("refuses the season command's aging flags with --load and --aging ability without --development, and carries a save's own on", () => {
    const typed = (...argv: string[]) => { const into: AgingFlags = {}; for (let i = 0; i < argv.length; i++) readAgingFlag(argv[i]!, () => argv[++i]!, into); return into; };
    expect(seasonAging({}, { load: true, development: false })).toEqual({});
    expect(seasonAging(typed("--aging", "ability"), { load: false, development: true })).toEqual({ aging: "ability" });
    expect(() => seasonAging(typed("--aging", "ability"), { load: true, development: false })).toThrow(/--load carries on with the save's own aging options/);
    expect(() => seasonAging(typed("--aging", "position"), { load: true, development: false })).toThrow(/--load carries on/);
    expect(() => seasonAging(typed("--aging", "ability"), { load: false, development: false })).toThrow(/add --development/);
    expect(() => seasonAging(typed("--ability-rules"), { load: false, development: false })).toThrow(/add --development/);
    expect(seasonAging(typed("--aging", "position"), { load: false, development: false })).toEqual({});
    // A new league: the flags' switches, only with a switch on; the aging options only when not the default.
    expect(seasonPlayers({ loaded: false, development: false, injuries: false, aging: {} })).toBeUndefined();
    expect(seasonPlayers({ loaded: false, development: true, injuries: false, aging: {} })).toStrictEqual({ development: true, injuries: false });
    expect(seasonPlayers({ loaded: false, development: true, injuries: true, aging: { aging: "ability", techniqueKnee: true } }))
      .toStrictEqual({ development: true, injuries: true, aging: "ability", techniqueKnee: true });
    // Carrying on: the save's own, aging options restored, whatever the command line held.
    expect(seasonPlayers({ loaded: true, development: false, injuries: false, aging: {} })).toBeUndefined();
    expect(seasonPlayers({ loaded: true, saved: { development: true, injuries: false }, development: false, injuries: false, aging: {} }))
      .toStrictEqual({ development: true, injuries: false });
    expect(seasonPlayers({ loaded: true, saved: { development: true, injuries: true, aging: "ability", abilityCurves: "B" }, development: false, injuries: false, aging: {} }))
      .toStrictEqual({ development: true, injuries: true, aging: "ability", abilityCurves: "B" });
    expect(() => seasonPlayers({ loaded: true, saved: { development: true, injuries: true, aging: "abilty" }, development: false, injuries: false, aging: {} }))
      .toThrow(/does not know/);
  });

  it("refuses a value it does not take, a tuning flag off the ability path, and --ability-rules beside --aging position", () => {
    expect(() => flags("--aging", "Ability")).toThrow(/position or ability/);
    expect(() => flags("--aging")).toThrow(/requires a value/);
    expect(() => flags("--ability-curves", "C", "--aging", "ability")).toThrow(/D or B/);
    for (const bad of ["-1", "", " ", "x", "NaN", "Infinity"]) expect(() => flags("--aging", "ability", "--smarts-snaps", bad), bad).toThrow(/0 or more/);
    expect(() => flags("--ability-curves", "B")).toThrow(/act only on the ability path/);
    expect(() => flags("--aging", "position", "--technique-knee")).toThrow(/act only on the ability path/);
    expect(() => flags("--smarts-snaps", "0.225")).toThrow(/act only on the ability path/);
    expect(() => flags("--aging", "position", "--ability-rules")).toThrow(/drop --aging position/);
  });

  it("names the options for cache keys and file names, and nothing at the defaults", () => {
    expect(agingLabel({})).toBeUndefined();
    expect(agingLabel({ aging: "position" })).toBeUndefined();
    expect(agingLabel({ aging: "ability" })).toBe("ability");
    expect(agingLabel({ aging: "ability", abilityCurves: "B" })).toBe("ability-B");
    expect(agingLabel({ aging: "ability", techniqueKnee: true, smartsSnaps: 0.225 })).toBe("ability-knee-smarts0.225");
    expect(sameAging({}, { aging: "position" })).toBe(true);
    expect(sameAging({ aging: "ability" }, { aging: "ability", abilityCurves: "D" })).toBe(true);
    expect(sameAging({ aging: "ability" }, {})).toBe(false);
    expect(sameAging({ aging: "ability" }, { aging: "ability", smartsSnaps: 0.225 })).toBe(false);
  });

  it("carries on with what a save recorded, at the defaults when it recorded nothing, and refuses what it does not know", () => {
    expect(agingFromRecord(undefined)).toEqual({});
    expect(agingFromRecord({ development: true, injuries: true })).toEqual({});
    expect(agingFromRecord({ development: true, injuries: false, aging: "ability" })).toEqual({ aging: "ability" });
    expect(agingFromRecord({ development: true, injuries: false, aging: "ability", abilityCurves: "B", techniqueKnee: true, smartsSnaps: 0.225 }))
      .toEqual({ aging: "ability", abilityCurves: "B", techniqueKnee: true, smartsSnaps: 0.225 });
    expect(() => agingFromRecord({ aging: "abilty" })).toThrow(/does not know/);
    expect(() => agingFromRecord({ aging: "ability", abilityCurves: "Z" })).toThrow(/does not know/);
    expect(() => agingFromRecord({ aging: "ability", techniqueKnee: "yes" })).toThrow(/true or false/);
    expect(() => agingFromRecord({ aging: "ability", smartsSnaps: -1 })).toThrow(/0 or more/);
  });

  it("hands on the options a set of switches carries, and nothing at the defaults (so a default run passes what it did)", () => {
    expect(agingOf(undefined)).toEqual({});
    expect(Object.keys(agingOf({ development: true, injuries: true }))).toEqual([]);
    expect(agingOf({ development: true, aging: "ability", abilityCurves: "B", techniqueKnee: true, smartsSnaps: 0.225 }))
      .toEqual({ aging: "ability", abilityCurves: "B", techniqueKnee: true, smartsSnaps: 0.225 });
  });
});

describe("player-checks with the aging flags", () => {
  it("plays them in the arms with development on only, so the others are a default run's seasons", () => {
    expect(agingActsOn("development")).toBe(true);
    expect(agingActsOn("both")).toBe(true);
    expect(agingActsOn("off")).toBe(false);
    expect(agingActsOn("injuries")).toBe(false);
    const ability = { aging: "ability", abilityCurves: "B", smartsSnaps: 0.225 } as const;
    expect(armSwitches("development", ability)).toStrictEqual({ development: true, injuries: false, ...ability });
    expect(armSwitches("both", ability)).toStrictEqual({ development: true, injuries: true, ...ability });
    expect(armSwitches("injuries", ability)).toBe(ARMS.injuries);
    expect(armSwitches("off", ability)).toBeUndefined();
    // At the defaults every arm is its own switches, the same objects as before.
    for (const arm of ["off", "development", "injuries", "both"] as const) {
      expect(armSwitches(arm, {})).toBe(ARMS[arm]);
      expect(armSwitches(arm)).toBe(ARMS[arm]);
    }
  });

  it("refuses them when no chosen arm has development on", () => {
    const ability = { aging: "ability" } as const;
    expect(() => agingForArms(["off", "injuries"], ability)).toThrow(/act only on the arms with development on/);
    expect(agingForArms(["off", "both"], ability)).toBe(ability);
    expect(agingForArms(["off", "injuries"], {})).toEqual({});
  });
});

describe("--injury-risk (§12.1, AB5)", () => {
  const typed = (...argv: string[]) => { const into: AgingFlags = {}; for (let i = 0; i < argv.length; i++) readAgingFlag(argv[i]!, () => argv[++i]!, into); return into; };

  it("reads group or spot, drops the default, and is set by --ability-rules beside --aging ability", () => {
    expect(flags("--injury-risk", "group")).toStrictEqual({});
    expect(flags("--injury-risk", "spot")).toStrictEqual({ injuryRisk: "spot" });
    expect(flags("--aging", "ability", "--injury-risk", "spot")).toStrictEqual({ aging: "ability", injuryRisk: "spot" });
    expect(flags("--aging", "ability", "--injury-risk", "group")).toStrictEqual({ aging: "ability" });
    expect(flags("--ability-rules", "--injury-risk", "spot")).toStrictEqual({ aging: "ability", injuryRisk: "spot", retirement: "choice" });
    expect(flags("--ability-rules", "--ability-curves", "B")).toStrictEqual({ aging: "ability", abilityCurves: "B", injuryRisk: "spot", retirement: "choice" });
    expect(() => flags("--injury-risk", "Spot")).toThrow(/group or spot/);
    expect(() => flags("--injury-risk", "")).toThrow(/group or spot/);
    expect(() => flags("--injury-risk")).toThrow(/requires a value/);
    expect(() => flags("--ability-rules", "--injury-risk", "group")).toThrow(/drop --injury-risk group/);
    // The spot path is not the ability path: the tuning flags still need --aging ability.
    expect(() => flags("--injury-risk", "spot", "--technique-knee")).toThrow(/act only on the ability path/);
  });

  it("is refused by the season command without --injuries and with --load; --ability-rules needs both switches", () => {
    expect(seasonAging(typed("--injury-risk", "spot"), { load: false, development: false, injuries: true })).toStrictEqual({ injuryRisk: "spot" });
    expect(seasonAging(typed("--injury-risk", "group"), { load: false, development: false, injuries: false })).toStrictEqual({});
    expect(() => seasonAging(typed("--injury-risk", "spot"), { load: false, development: true, injuries: false })).toThrow(/--injury-risk spot acts on injuries; add --injuries/);
    expect(() => seasonAging(typed("--injury-risk", "spot"), { load: false, development: true })).toThrow(/add --injuries/);
    expect(() => seasonAging(typed("--injury-risk", "spot"), { load: true, development: false, injuries: true })).toThrow(/--load carries on/);
    expect(() => seasonAging(typed("--injury-risk", "group"), { load: true, development: false, injuries: false })).toThrow(/--load carries on/);
    expect(seasonAging(typed("--ability-rules"), { load: false, development: true, injuries: true })).toStrictEqual({ aging: "ability", injuryRisk: "spot", retirement: "choice" });
    expect(() => seasonAging(typed("--ability-rules"), { load: false, development: true, injuries: false })).toThrow(/--ability-rules sets --injury-risk spot too/);
    expect(() => seasonAging(typed("--ability-rules"), { load: false, development: false, injuries: true })).toThrow(/add --development/);
    // --aging ability alone still needs development only.
    expect(seasonAging(typed("--aging", "ability"), { load: false, development: true, injuries: false })).toStrictEqual({ aging: "ability" });
  });

  it("joins a new league's switches, and a save's own carries on", () => {
    expect(seasonPlayers({ loaded: false, development: false, injuries: true, aging: { injuryRisk: "spot" } }))
      .toStrictEqual({ development: false, injuries: true, injuryRisk: "spot" });
    expect(seasonPlayers({ loaded: false, development: true, injuries: true, aging: { aging: "ability", injuryRisk: "spot" } }))
      .toStrictEqual({ development: true, injuries: true, aging: "ability", injuryRisk: "spot" });
    expect(seasonPlayers({ loaded: true, saved: { development: false, injuries: true, injuryRisk: "spot" }, development: false, injuries: false, aging: {} }))
      .toStrictEqual({ development: false, injuries: true, injuryRisk: "spot" });
    expect(seasonPlayers({ loaded: true, saved: { development: true, injuries: true, aging: "ability", injuryRisk: "spot" }, development: false, injuries: false, aging: {} }))
      .toStrictEqual({ development: true, injuries: true, aging: "ability", injuryRisk: "spot" });
    expect(() => seasonPlayers({ loaded: true, saved: { development: false, injuries: true, injuryRisk: "spots" }, development: false, injuries: false, aging: {} }))
      .toThrow(/injuryRisk is "spots", which this version does not know/);
  });

  it("names the spot path (spot, ability-spot, ability-B-spot), and nothing at the default", () => {
    expect(agingLabel({ injuryRisk: "group" })).toBeUndefined();
    expect(agingLabel({ aging: "position", injuryRisk: "group" })).toBeUndefined();
    expect(agingLabel({ injuryRisk: "spot" })).toBe("spot");
    expect(agingLabel({ aging: "position", injuryRisk: "spot" })).toBe("spot");
    expect(agingLabel({ aging: "ability", injuryRisk: "spot" })).toBe("ability-spot");
    expect(agingLabel({ aging: "ability", abilityCurves: "B", injuryRisk: "spot" })).toBe("ability-B-spot");
    expect(agingLabel({ aging: "ability", techniqueKnee: true, smartsSnaps: 0.225, injuryRisk: "spot" })).toBe("ability-knee-smarts0.225-spot");
    expect(sameAging({ injuryRisk: "spot" }, {})).toBe(false);
    expect(sameAging({ injuryRisk: "group" }, {})).toBe(true);
    expect(sameAging({ aging: "ability", injuryRisk: "spot" }, { aging: "ability" })).toBe(false);
    expect(sameAging({ aging: "ability", injuryRisk: "spot" }, { aging: "ability", abilityCurves: "D", injuryRisk: "spot" })).toBe(true);
  });

  it("is read back from a record, dropped at the default, refused when unknown, and handed on by agingOf", () => {
    expect(agingFromRecord({ development: false, injuries: true, injuryRisk: "spot" })).toStrictEqual({ injuryRisk: "spot" });
    expect(agingFromRecord({ development: false, injuries: true, injuryRisk: "group" })).toStrictEqual({});
    expect(agingFromRecord({ development: true, injuries: true, aging: "ability", abilityCurves: "B", injuryRisk: "spot" }))
      .toStrictEqual({ aging: "ability", abilityCurves: "B", injuryRisk: "spot" });
    expect(() => agingFromRecord({ injuryRisk: "position" })).toThrow(/does not know/);
    expect(() => agingFromRecord({ injuryRisk: 1 })).toThrow(/does not know/);
    expect(agingOf({ development: false, injuries: true, injuryRisk: "spot" })).toStrictEqual({ injuryRisk: "spot" });
    expect(agingOf({ development: true, injuries: true, aging: "ability", injuryRisk: "spot" })).toStrictEqual({ aging: "ability", injuryRisk: "spot" });
  });

  it("acts only where its switch is on (actingRules), and is refused where it would not (assertRulesAct)", () => {
    const rules = { aging: "ability", abilityCurves: "B", injuryRisk: "spot" } as const;
    expect(actingRules(rules, { development: true, injuries: true })).toStrictEqual(rules);
    expect(actingRules(rules, { development: true, injuries: false })).toStrictEqual({ aging: "ability", abilityCurves: "B" });
    expect(actingRules(rules, { development: false, injuries: true })).toStrictEqual({ injuryRisk: "spot" });
    expect(actingRules(rules, { development: false, injuries: false })).toStrictEqual({});
    expect(actingRules({}, { development: true, injuries: true })).toStrictEqual({});
    expect(() => assertRulesAct(rules, { development: true, injuries: true }, "this run")).not.toThrow();
    expect(() => assertRulesAct(rules, { development: true, injuries: false }, "the development arm")).toThrow(/--injury-risk spot acts on injuries, which the development arm has off/);
    expect(() => assertRulesAct(rules, { development: false, injuries: true }, "this run")).toThrow(/--aging ability acts on the players' growth and aging, which this run has off/);
    expect(() => assertRulesAct({ injuryRisk: "spot" }, { development: true, injuries: false }, "x")).toThrow(/add --injuries/);
    expect(() => assertRulesAct({}, { development: false, injuries: false }, "x")).not.toThrow();
  });

  it("plays in player-checks' arms with injuries on, cached under the name of what acts on each arm", () => {
    expect(injuryRiskActsOn("injuries")).toBe(true);
    expect(injuryRiskActsOn("both")).toBe(true);
    expect(injuryRiskActsOn("development")).toBe(false);
    expect(injuryRiskActsOn("off")).toBe(false);
    const spot = { injuryRisk: "spot" } as const;
    expect(armSwitches("injuries", spot)).toStrictEqual({ development: false, injuries: true, injuryRisk: "spot" });
    expect(armSwitches("both", spot)).toStrictEqual({ development: true, injuries: true, injuryRisk: "spot" });
    expect(armSwitches("development", spot)).toBe(ARMS.development);
    expect(armSwitches("off", spot)).toBeUndefined();
    const all = { aging: "ability", injuryRisk: "spot" } as const;
    expect(armSwitches("both", all)).toStrictEqual({ development: true, injuries: true, aging: "ability", injuryRisk: "spot" });
    expect(armSwitches("development", all)).toStrictEqual({ development: true, injuries: false, aging: "ability" });
    expect(armSwitches("injuries", all)).toStrictEqual({ development: false, injuries: true, injuryRisk: "spot" });
    expect(armSwitches("off", all)).toBeUndefined();
    expect(agingLabel(armRules("both", all))).toBe("ability-spot");
    expect(agingLabel(armRules("development", all))).toBe("ability");
    expect(agingLabel(armRules("injuries", all))).toBe("spot");
    expect(agingLabel(armRules("off", all))).toBeUndefined();
    for (const arm of ["off", "development", "injuries", "both"] as const) expect(agingLabel(armRules(arm, {}))).toBeUndefined();
    // Refused when no chosen arm has injuries on; the aging part as before.
    expect(() => agingForArms(["off", "development"], spot)).toThrow(/--injury-risk spot acts only on the arms with injuries on/);
    expect(() => agingForArms(["development"], all)).toThrow(/--injury-risk spot acts only on the arms with injuries on/);
    expect(() => agingForArms(["injuries"], all)).toThrow(/act only on the arms with development on/);
    expect(agingForArms(["injuries"], spot)).toBe(spot);
    expect(agingForArms(["off", "both"], all)).toBe(all);
  });
});

describe("the spot path's two tuning flags (§12.3.3, §12.3.6; AB6, AB9-T5 and -T6)", () => {
  const typed = (...argv: string[]) => { const into: AgingFlags = {}; for (let i = 0; i < argv.length; i++) readAgingFlag(argv[i]!, () => argv[++i]!, into); return into; };
  const SPOT = { aging: "ability", injuryRisk: "spot" } as const;
  const KNOBS = { ...SPOT, healingByAge: false, perContact: 0.002 } as const;
  // --ability-rules sets AB8's --retirement choice too (§12.1).
  const RULES = { ...SPOT, retirement: "choice" } as const;

  it("reads --no-healing-by-age and --per-contact <n> on the spot path, and drops the defaults", () => {
    expect(flags("--ability-rules", "--no-healing-by-age")).toStrictEqual({ ...RULES, healingByAge: false });
    expect(flags("--injury-risk", "spot", "--no-healing-by-age")).toStrictEqual({ injuryRisk: "spot", healingByAge: false });
    expect(flags("--ability-rules", "--per-contact", "0.002")).toStrictEqual({ ...RULES, perContact: 0.002 });
    expect(flags("--aging", "ability", "--injury-risk", "spot", "--per-contact", "1e-3")).toStrictEqual({ ...SPOT, perContact: 0.001 });
    expect(flags("--ability-rules", "--per-contact", "0.002", "--no-healing-by-age")).toStrictEqual({ ...KNOBS, retirement: "choice" });
    // --per-contact 0 is the default: dropped, one name for one set of rules.
    expect(flags("--ability-rules", "--per-contact", "0")).toStrictEqual(RULES);
    expect(flags("--ability-rules", "--ability-curves", "B", "--per-contact", "0.01")).toStrictEqual({ ...RULES, abilityCurves: "B", perContact: 0.01 });
  });

  it("refuses a value --per-contact does not take, and either flag off the spot path (--per-contact off the ability path too)", () => {
    // A plain decimal only (the AB6 review): no hex, binary or octal form, no sign, no padding.
    for (const bad of ["-1", "", " ", "x", "NaN", "Infinity", "0x10", "0b1", "0o7", "+0.002", " 0.002", "0.002 ", "1e", ".", "1_000", "-0"]) {
      expect(() => flags("--ability-rules", "--per-contact", bad), bad).toThrow(/--per-contact is years of wear per contest, a plain decimal 0 or more/);
    }
    for (const [good, v] of [["2e-3", 0.002], [".5", 0.5], ["5.", 5], ["0.0020", 0.002], ["1E-3", 0.001]] as const) {
      expect(flags("--ability-rules", "--per-contact", good), good).toStrictEqual({ ...RULES, perContact: v });
    }
    expect(() => flags("--ability-rules", "--per-contact")).toThrow(/requires a value/);
    expect(() => flags("--no-healing-by-age")).toThrow(/--no-healing-by-age act only on the spot path; add --injury-risk spot/);
    expect(() => flags("--aging", "ability", "--per-contact", "0.002")).toThrow(/--per-contact act only on the spot path/);
    expect(() => flags("--aging", "ability", "--injury-risk", "group", "--no-healing-by-age", "--per-contact", "0")).toThrow(/--no-healing-by-age, --per-contact act only on the spot path/);
    expect(() => flags("--injury-risk", "spot", "--per-contact", "0.002")).toThrow(/--per-contact wears the ability path's curves.*add --aging ability/);
  });

  it("is refused by the season command without --injuries and with --load, and a save's own carries on", () => {
    expect(seasonAging(typed("--ability-rules", "--no-healing-by-age", "--per-contact", "0.002"), { load: false, development: true, injuries: true })).toStrictEqual({ ...KNOBS, retirement: "choice" });
    expect(() => seasonAging(typed("--ability-rules", "--per-contact", "0.002"), { load: false, development: true, injuries: false })).toThrow(/add --injuries/);
    expect(() => seasonAging(typed("--ability-rules", "--no-healing-by-age"), { load: false, development: true })).toThrow(/add --injuries/);
    expect(() => seasonAging(typed("--injury-risk", "spot", "--no-healing-by-age"), { load: false, development: false, injuries: false })).toThrow(/--injury-risk spot acts on injuries; add --injuries/);
    expect(() => seasonAging(typed("--no-healing-by-age"), { load: false, development: true, injuries: false })).toThrow(/act only on the spot path/);
    expect(() => seasonAging(typed("--ability-rules", "--per-contact", "0.002"), { load: true, development: false, injuries: false })).toThrow(/--load carries on/);
    expect(() => seasonAging(typed("--no-healing-by-age"), { load: true, development: false, injuries: false })).toThrow(/act only on the spot path/);
    // A new league's switches, and a save's own carried on, knobs and all.
    expect(seasonPlayers({ loaded: false, development: true, injuries: true, aging: KNOBS })).toStrictEqual({ development: true, injuries: true, ...KNOBS });
    const saved = { development: true, injuries: true, ...KNOBS };
    expect(seasonPlayers({ loaded: true, saved, development: false, injuries: false, aging: {} })).toStrictEqual(saved);
    expect(seasonPlayers({ loaded: true, saved: { development: false, injuries: true, injuryRisk: "spot", healingByAge: false }, development: false, injuries: false, aging: {} }))
      .toStrictEqual({ development: false, injuries: true, injuryRisk: "spot", healingByAge: false });
  });

  it("names them on the spot path (healflat, wear<n>) for cache keys and file names, and nothing at their defaults", () => {
    expect(agingLabel({ injuryRisk: "spot", healingByAge: false })).toBe("spot-healflat");
    expect(agingLabel({ ...SPOT, perContact: 0.002 })).toBe("ability-spot-wear0.002");
    expect(agingLabel(KNOBS)).toBe("ability-spot-healflat-wear0.002");
    expect(agingLabel({ ...KNOBS, abilityCurves: "B", techniqueKnee: true })).toBe("ability-B-knee-spot-healflat-wear0.002");
    expect(agingLabel({ ...SPOT, healingByAge: true, perContact: 0 })).toBe("ability-spot");
    expect(agingLabel({ injuryRisk: "spot", healingByAge: true })).toBe("spot");
    expect(sameAging({ ...SPOT, perContact: 0.002 }, SPOT)).toBe(false);
    expect(sameAging({ ...SPOT, perContact: 0.002 }, { ...SPOT, perContact: 0.003 })).toBe(false);
    expect(sameAging({ ...SPOT, healingByAge: false }, SPOT)).toBe(false);
    expect(sameAging({ ...SPOT, healingByAge: true, perContact: 0 }, SPOT)).toBe(true);
  });

  it("is read back from a record, dropped at the defaults, refused when it is not a value it takes, and handed on by agingOf", () => {
    expect(agingFromRecord({ development: true, injuries: true, ...KNOBS })).toStrictEqual(KNOBS);
    expect(agingFromRecord({ development: true, injuries: true, ...SPOT, healingByAge: true, perContact: 0 })).toStrictEqual(SPOT);
    expect(agingFromRecord({ development: false, injuries: true, injuryRisk: "spot", healingByAge: false })).toStrictEqual({ injuryRisk: "spot", healingByAge: false });
    expect(() => agingFromRecord({ ...SPOT, healingByAge: "no" })).toThrow(/healingByAge is "no", not true or false/);
    expect(() => agingFromRecord({ ...SPOT, perContact: -0.1 })).toThrow(/perContact is -0.1, not a number of years 0 or more/);
    expect(() => agingFromRecord({ ...SPOT, perContact: "0.1" })).toThrow(/not a number of years/);
    expect(agingOf({ development: true, injuries: true, ...KNOBS })).toStrictEqual(KNOBS);
    expect(Object.keys(agingOf({ development: true, injuries: true, ...SPOT }))).toStrictEqual(["aging", "injuryRisk"]);
  });

  it("acts where its switches are on (actingRules: healing with injuries, wear with both), and is refused where it would not (assertRulesAct)", () => {
    expect(actingRules(KNOBS, { development: true, injuries: true })).toStrictEqual(KNOBS);
    expect(actingRules(KNOBS, { development: true, injuries: false })).toStrictEqual({ aging: "ability" });
    expect(actingRules(KNOBS, { development: false, injuries: true })).toStrictEqual({ injuryRisk: "spot", healingByAge: false });
    expect(actingRules(KNOBS, { development: false, injuries: false })).toStrictEqual({});
    expect(() => assertRulesAct(KNOBS, { development: true, injuries: true }, "this run")).not.toThrow();
    expect(() => assertRulesAct({ healingByAge: false }, { development: true, injuries: false }, "the development arm")).toThrow(/--no-healing-by-age acts on injuries, which the development arm has off/);
    expect(() => assertRulesAct({ perContact: 0.002 }, { development: false, injuries: true }, "this run")).toThrow(/--per-contact acts with growth and injuries both on, which this run does not have/);
    expect(() => assertRulesAct({ perContact: 0.002 }, { development: true, injuries: false }, "this run")).toThrow(/--per-contact acts with growth and injuries both on/);
  });

  it("plays in player-checks' arms where they act, cached under the name of what acts on each arm", () => {
    expect(armSwitches("both", KNOBS)).toStrictEqual({ development: true, injuries: true, ...KNOBS });
    expect(armSwitches("injuries", KNOBS)).toStrictEqual({ development: false, injuries: true, injuryRisk: "spot", healingByAge: false });
    expect(armSwitches("development", KNOBS)).toStrictEqual({ development: true, injuries: false, aging: "ability" });
    expect(armSwitches("off", KNOBS)).toBeUndefined();
    expect(agingLabel(armRules("both", KNOBS))).toBe("ability-spot-healflat-wear0.002");
    expect(agingLabel(armRules("injuries", KNOBS))).toBe("spot-healflat");
    expect(agingLabel(armRules("development", KNOBS))).toBe("ability");
    // Refused when no chosen arm plays them.
    expect(() => agingForArms(["development", "injuries"], KNOBS)).toThrow(/--per-contact acts only on the arm with growth and injuries both on \(both\)/);
    expect(() => agingForArms(["off", "development"], { ...SPOT, healingByAge: false })).toThrow(/--injury-risk spot acts only on the arms with injuries on/);
    expect(agingForArms(["injuries"], { injuryRisk: "spot", healingByAge: false })).toStrictEqual({ injuryRisk: "spot", healingByAge: false });
    expect(agingForArms(["off", "both"], KNOBS)).toBe(KNOBS);
  });
});

describe("the calibration copy of the contact roll sets (§12.3.6, AB1 and AB6)", () => {
  it("is franchise's own table: the digest franchise's wear test pins is calibration's", () => {
    // Franchise's wear.ts copies the reader's table (calibration may not import it, nor franchise this
    // one); franchise's test pins sha256(JSON.stringify(CONTACT_ROLL_SETS)) to a literal, and this reads that literal.
    const pinned = readFileSync(join(__dirname, "..", "..", "franchise", "test", "players.wear.test.ts"), "utf8");
    const m = /JSON\.stringify\(CONTACT_ROLL_SETS\)\)\.digest\("hex"\)\)\s*\.toBe\("([0-9a-f]{64})"\)/.exec(pinned);
    expect(m, "franchise's pin of CONTACT_ROLL_SETS").not.toBeNull();
    expect(m![1]).toBe(CONTACT_ROLL_SETS_DIGEST);
    expect(createHash("sha256").update(JSON.stringify(CONTACT_ROLL_SETS)).digest("hex")).toBe(CONTACT_ROLL_SETS_DIGEST);
    // And franchise's counter is the reader's count: the same function body, roll sets and all.
    const wear = readFileSync(join(__dirname, "..", "..", "franchise", "src", "players", "wear.ts"), "utf8");
    const body = (text: string) => /export function contactOf\([^)]*\): number \{([\s\S]*?)\n\}/.exec(text)?.[1]?.replace("contests ?? []", "contests");
    const own = readFileSync(join(__dirname, "..", "src", "season", "careerAging.ts"), "utf8");
    expect(body(wear)).toBeDefined();
    expect(body(wear)).toBe(body(own));
  });
});

describe("the walk's draft classes with aging \"ability\" (runCapCheck's makeClass)", () => {
  it("asks the generator for every prospect's fade shifts with development on and aging ability, and for none at the default", () => {
    const used = new Set<string>();
    const ability = draftClassOptions({ seed: "aging-class", players: { development: true, injuries: true, aging: "ability", techniqueKnee: true } }, 2027, used);
    expect(ability).toStrictEqual({ seed: "aging-class", draft: 2027, usedNames: used, development: true, aging: "ability" });
    expect(draftClassOptions({ seed: "aging-class", players: { development: true, injuries: true } }, 2027, used))
      .toStrictEqual({ seed: "aging-class", draft: 2027, usedNames: used, development: true });
    expect(draftClassOptions({ seed: "aging-class", players: { development: false, injuries: true, aging: "ability" } }, 2027, used))
      .toStrictEqual({ seed: "aging-class", draft: 2027, usedNames: used });
    expect(draftClassOptions({ seed: "aging-class" }, 2027, used)).toStrictEqual({ seed: "aging-class", draft: 2027, usedNames: used });
    // And the class those options make: every prospect with all 12 shifts, and none at the default.
    const made = generateDraftClass(ability);
    expect(made.players.length).toBeGreaterThan(200);
    expect(made.players.filter((p) => !allShifts(p)).length).toBe(0);
    const plain = generateDraftClass(draftClassOptions({ seed: "aging-class", players: { development: true, injuries: true } }, 2027, used));
    expect(plain.players.filter(anyShift).length).toBe(0);
  });
});

describe("the calibration copy of the ability groups (§12.2.7, test 11)", () => {
  it("is franchise's own table: the digest franchise's test pins is the copy's", () => {
    // Calibration may not import franchise's table (ADR-078 R1), so the two are held to one digest:
    // franchise's test pins sha256(JSON.stringify(ABILITY_GROUP_MEMBERS)) to a literal, and this reads that literal.
    const pinned = readFileSync(join(__dirname, "..", "..", "franchise", "test", "players.aging.test.ts"), "utf8");
    const m = /JSON\.stringify\(ABILITY_GROUP_MEMBERS\)\)\.digest\("hex"\)\)\s*\.toBe\("([0-9a-f]{64})"\)/.exec(pinned);
    expect(m, "franchise's pin of ABILITY_GROUP_MEMBERS").not.toBeNull();
    expect(m![1]).toBe(ABILITY_GROUP_DIGEST);
    expect(createHash("sha256").update(JSON.stringify(ABILITY_GROUP_COPY)).digest("hex")).toBe(ABILITY_GROUP_DIGEST);
  });
});

// --- the trap (AB2's note): the options must reach the steps with the shifts ----------------------

function allShifts(p: PlayerState): boolean {
  const s = p.attributes.development?.fadeShift;
  return s !== undefined && ABILITY_GROUPS.every((g) => typeof s[g] === "number" && Number.isFinite(s[g]));
}
function anyShift(p: PlayerState): boolean { return p.attributes.development?.fadeShift !== undefined; }
/** The first week of camp: the players' steps have run once (their memory is written at the week's end). */
const campWeek1 = (season: number): CalendarStamp => ({ season, phase: "TRAINING_CAMP", week: 1, day: 7 });
/** The file at `standin-development/1`: the same records with no fade shifts. */
const asVersion1 = () => readStandInFile(JSON.stringify({
  ...JSON.parse(text) as object,
  startingDevelopment: { ...file.startingDevelopment!, version: "standin-development/1" },
  league: {
    ...file.league,
    players: file.league.players.map((p) => {
      const d = p.attributes.development;
      if (d === undefined) return p;
      const { fadeShift: _f, ...development } = d;
      return { ...p, attributes: { ...p.attributes, development } };
    }),
  },
}, (_k, v) => (v instanceof Set ? [...v] : v)));

describe("a stand-in run with aging \"ability\" (the AB2 trap)", () => {
  it("reaches the players' steps with all 12 shifts on every man, and the steps run the ability path", () => {
    const players = { development: true, injuries: true, aging: "ability" } as const;
    const { run } = runRealSeason({ seed: "aging-trap", rosters: "standin", standIn: file, players, stopAfter: campWeek1(file.season) });
    const people = run.people!;
    expect(people.playerMemory!.switches).toStrictEqual(players);
    const signed = people.players.filter((p) => p.teamId !== undefined);
    expect(signed.length).toBeGreaterThan(1500);
    expect(signed.filter((p) => !allShifts(p)).map((p) => String(p.bio.id))).toEqual([]);
    // The reserve pool is drawn with its shifts too.
    expect(people.players.filter((p) => !allShifts(p)).length).toBe(0);
    // At the default aging the shifts never reach the run, and the week is another.
    const byPosition = runRealSeason({ seed: "aging-trap", rosters: "standin", standIn: file, players: { development: true, injuries: true }, stopAfter: campWeek1(file.season) }).run;
    expect(byPosition.people!.players.filter(anyShift).length).toBe(0);
    expect(byPosition.people!.playerMemory!.switches).toStrictEqual({ development: true, injuries: true });
    expect(JSON.stringify(byPosition.events)).not.toBe(JSON.stringify(run.events));
  }, 300_000);

  it("is refused on a /1 file, which has no shifts, and plays it at the default aging", () => {
    const one = asVersion1();
    expect(() => runRealSeason({ seed: "aging-trap", rosters: "standin", standIn: one, players: { development: true, aging: "ability" }, stopAfter: campWeek1(one.season) }))
      .toThrow(/no fade shifts for every ability group/);
    expect(() => runCapCheck({ seed: "aging-trap", file: one as CapCheckInput["file"], seasons: 1, players: { development: true, injuries: true, aging: "ability" } }))
      .toThrow(/no fade shifts for every ability group/);
    expect(() => runRealSeason({ seed: "aging-trap", rosters: "standin", standIn: one, players: { development: true }, stopAfter: campWeek1(one.season) })).not.toThrow();
  }, 300_000);

  it("reaches the steps with the shifts in the cap check's walk too (the career check's), recorded in the memory", () => {
    const seen: SeasonPeople[] = [];
    const stop = new Error("seen");
    const watch = (players: NonNullable<CapCheckInput["players"]>) => {
      seen.length = 0;
      try {
        runCapCheck({
          seed: "aging-trap", file: file as CapCheckInput["file"], seasons: 1, players,
          onDay: (_s, _day, people) => { if (people.playerMemory?.switches !== undefined) { seen.push(people); throw stop; } },
        });
      } catch (e) {
        if (e !== stop) throw e;
      }
      return seen[0]!;
    };
    const ability = watch({ development: true, injuries: true, aging: "ability", techniqueKnee: true });
    expect(ability.playerMemory!.switches).toStrictEqual({ development: true, injuries: true, aging: "ability", techniqueKnee: true });
    expect(ability.players.filter((p) => p.teamId !== undefined && !allShifts(p)).length).toBe(0);
    const byPosition = watch({ development: true, injuries: true });
    expect(byPosition.playerMemory!.switches).toStrictEqual({ development: true, injuries: true });
    expect(byPosition.players.filter(anyShift).length).toBe(0);
  }, 300_000);
});

describe("a generated league with aging \"ability\"", () => {
  it("draws every man's shifts (the reserve pool's too) and records the options; at the default, none", () => {
    const players = { development: true, injuries: false, aging: "ability", abilityCurves: "B" } as const;
    const { run } = runRealSeason({ seed: "aging-made-up", season: 2027, players, stopAfter: campWeek1(2027) });
    expect(run.people!.playerMemory!.switches).toStrictEqual(players);
    expect(run.people!.players.filter((p) => !allShifts(p)).length).toBe(0);
    const byPosition = runRealSeason({ seed: "aging-made-up", season: 2027, players: { development: true, injuries: false }, stopAfter: campWeek1(2027) }).run;
    expect(byPosition.people!.players.filter(anyShift).length).toBe(0);
  }, 300_000);
});

describe("a run with injury-risk \"spot\" (AB5): the option reaches the steps and is recorded where it acts", () => {
  it("is recorded in a generated league's memory with injuries on, and not with injuries off (where it does not act)", () => {
    const spot = { development: false, injuries: true, injuryRisk: "spot" } as const;
    const { run } = runRealSeason({ seed: "spot-made-up", season: 2027, players: spot, stopAfter: campWeek1(2027) });
    expect(run.people!.playerMemory!.switches).toStrictEqual(spot);
    const off = runRealSeason({ seed: "spot-made-up", season: 2027, players: { development: true, injuries: false, injuryRisk: "spot" }, stopAfter: campWeek1(2027) }).run;
    expect(off.people!.playerMemory!.switches).toStrictEqual({ development: true, injuries: false });
  }, 300_000);

  it("plays the games with it: the same seed gives the same weeks, and other injuries than the group path's", () => {
    const week2 = { season: 2027, phase: "REGULAR_SEASON", week: 2, day: 7 } as const;
    const play = (injuryRisk?: "spot" | "group") =>
      runRealSeason({ seed: "spot-games", season: 2027, players: { development: false, injuries: true, ...(injuryRisk ? { injuryRisk } : {}) }, stopAfter: week2 }).run;
    const spot = play("spot");
    const hurt = (r: typeof spot) => JSON.stringify(r.events.filter((e) => e.event.type === "INJURY_OCCURRED"));
    expect(spot.events.some((e) => e.event.type === "INJURY_OCCURRED" && e.event.payload.setting === "GAME")).toBe(true);
    expect(JSON.stringify(play("spot").events)).toBe(JSON.stringify(spot.events));
    const group = play();
    expect(hurt(group)).not.toBe(hurt(spot));
    // "group" typed is the default, byte for byte.
    expect(JSON.stringify(play("group").events)).toBe(JSON.stringify(group.events));
  }, 600_000);

  it("is recorded beside aging \"ability\" in the cap check's walk (the career check's)", () => {
    const stop = new Error("seen");
    let seen: SeasonPeople | undefined;
    const players = { development: true, injuries: true, aging: "ability", injuryRisk: "spot" } as const;
    try {
      runCapCheck({
        seed: "spot-trap", file: file as CapCheckInput["file"], seasons: 1, players,
        onDay: (_s, _day, people) => { if (people.playerMemory?.switches !== undefined) { seen = people; throw stop; } },
      });
    } catch (e) {
      if (e !== stop) throw e;
    }
    expect(seen!.playerMemory!.switches).toStrictEqual(players);
    expect(seen!.players.filter((p) => p.teamId !== undefined && !allShifts(p)).length).toBe(0);
  }, 300_000);
});

describe("a run with the spot path's tuning options (AB6): they reach the steps, and the count is the engine's who-played reports'", () => {
  it("records them in a generated league's memory, and keeps each man's contact as the reader counts the games' reports", () => {
    const players = { development: true, injuries: true, aging: "ability", injuryRisk: "spot", healingByAge: false, perContact: 0.002 } as const;
    const week1 = { season: 2027, phase: "REGULAR_SEASON", week: 1, day: 7 } as const;
    const count = new Map<string, number>();
    const { run } = runRealSeason({
      seed: "wear-made-up", season: 2027, players, stopAfter: week1,
      onGame: (observation, _game, snapshot) => {
        for (const r of participationFrom(observation.events, snapshot)) {
          const n = contactOf(r.contests);
          if (n > 0) count.set(String(r.player), (count.get(String(r.player)) ?? 0) + n);
        }
      },
    });
    const memory = run.people!.playerMemory!;
    expect(memory.switches).toStrictEqual(players);
    expect(count.size).toBeGreaterThan(300);
    expect(memory.contact).toStrictEqual(Object.fromEntries(count));
    // At the defaults the memory keeps no count.
    const plain = runRealSeason({ seed: "wear-made-up", season: 2027, players: { development: true, injuries: true }, stopAfter: { season: 2027, phase: "TRAINING_CAMP", week: 1, day: 7 } }).run;
    expect(plain.people!.playerMemory!.switches).toStrictEqual({ development: true, injuries: true });
    expect("contact" in plain.people!.playerMemory!).toBe(false);
  }, 600_000);
});

describe("--retirement (§12.1, AB8)", () => {
  const typed = (...argv: string[]) => { const into: AgingFlags = {}; for (let i = 0; i < argv.length; i++) readAgingFlag(argv[i]!, () => argv[++i]!, into); return into; };

  it("reads unsigned or choice, drops the default, and is set by --ability-rules beside the other two", () => {
    expect(flags("--retirement", "unsigned")).toStrictEqual({});
    expect(flags("--retirement", "choice")).toStrictEqual({ retirement: "choice" });
    expect(flags("--injury-risk", "spot", "--retirement", "choice")).toStrictEqual({ injuryRisk: "spot", retirement: "choice" });
    expect(flags("--aging", "ability", "--retirement", "choice")).toStrictEqual({ aging: "ability", retirement: "choice" });
    expect(flags("--aging", "ability", "--retirement", "unsigned")).toStrictEqual({ aging: "ability" });
    expect(flags("--ability-rules", "--retirement", "choice")).toStrictEqual({ aging: "ability", injuryRisk: "spot", retirement: "choice" });
    expect(() => flags("--retirement", "Choice")).toThrow(/unsigned or choice/);
    expect(() => flags("--retirement", "own")).toThrow(/unsigned or choice/);
    expect(() => flags("--retirement")).toThrow(/requires a value/);
    expect(() => flags("--ability-rules", "--retirement", "unsigned")).toThrow(/drop --retirement unsigned/);
    // Retirement by choice is not the ability path: the tuning flags still need --aging ability.
    expect(() => flags("--retirement", "choice", "--technique-knee")).toThrow(/act only on the ability path/);
  });

  it("is refused by the season command with neither switch on and with --load; either switch is enough", () => {
    expect(seasonAging(typed("--retirement", "choice"), { load: false, development: false, injuries: true })).toStrictEqual({ retirement: "choice" });
    expect(seasonAging(typed("--retirement", "choice"), { load: false, development: true, injuries: false })).toStrictEqual({ retirement: "choice" });
    expect(seasonAging(typed("--retirement", "choice"), { load: false, development: true })).toStrictEqual({ retirement: "choice" });
    expect(seasonAging(typed("--retirement", "unsigned"), { load: false, development: false, injuries: false })).toStrictEqual({});
    expect(() => seasonAging(typed("--retirement", "choice"), { load: false, development: false, injuries: false })).toThrow(/--retirement choice acts in the players' steps; add --development or --injuries/);
    expect(() => seasonAging(typed("--retirement", "choice"), { load: false, development: false })).toThrow(/add --development or --injuries/);
    expect(() => seasonAging(typed("--retirement", "choice"), { load: true, development: false, injuries: true })).toThrow(/--load carries on/);
    expect(() => seasonAging(typed("--retirement", "unsigned"), { load: true, development: false, injuries: false })).toThrow(/--load carries on/);
    // --ability-rules still needs both switches (aging and injury risk do).
    expect(() => seasonAging(typed("--ability-rules"), { load: false, development: true, injuries: false })).toThrow(/--ability-rules sets --injury-risk spot too/);
    expect(() => seasonAging(typed("--ability-rules"), { load: false, development: false, injuries: true })).toThrow(/add --development/);
  });

  it("joins a new league's switches, and a save's own carries on", () => {
    expect(seasonPlayers({ loaded: false, development: false, injuries: true, aging: { retirement: "choice" } }))
      .toStrictEqual({ development: false, injuries: true, retirement: "choice" });
    expect(seasonPlayers({ loaded: false, development: true, injuries: true, aging: { aging: "ability", injuryRisk: "spot", retirement: "choice" } }))
      .toStrictEqual({ development: true, injuries: true, aging: "ability", injuryRisk: "spot", retirement: "choice" });
    expect(seasonPlayers({ loaded: true, saved: { development: true, injuries: false, retirement: "choice" }, development: false, injuries: false, aging: {} }))
      .toStrictEqual({ development: true, injuries: false, retirement: "choice" });
    expect(seasonPlayers({ loaded: true, saved: { development: true, injuries: true, aging: "ability", injuryRisk: "spot", retirement: "choice" }, development: false, injuries: false, aging: {} }))
      .toStrictEqual({ development: true, injuries: true, aging: "ability", injuryRisk: "spot", retirement: "choice" });
    expect(() => seasonPlayers({ loaded: true, saved: { development: false, injuries: true, retirement: "own" }, development: false, injuries: false, aging: {} }))
      .toThrow(/retirement is "own", which this version does not know/);
  });

  it("names retirement by choice last (choice, spot-choice, ability-spot-choice), and nothing at the default", () => {
    expect(agingLabel({ retirement: "unsigned" })).toBeUndefined();
    expect(agingLabel({ aging: "position", injuryRisk: "group", retirement: "unsigned" })).toBeUndefined();
    expect(agingLabel({ retirement: "choice" })).toBe("choice");
    expect(agingLabel({ injuryRisk: "spot", retirement: "choice" })).toBe("spot-choice");
    expect(agingLabel({ aging: "ability", retirement: "choice" })).toBe("ability-choice");
    expect(agingLabel({ aging: "ability", injuryRisk: "spot", retirement: "choice" })).toBe("ability-spot-choice");
    expect(agingLabel({ aging: "ability", abilityCurves: "B", techniqueKnee: true, injuryRisk: "spot", retirement: "choice" })).toBe("ability-B-knee-spot-choice");
    // AB5's names are unchanged.
    expect(agingLabel({ aging: "ability", injuryRisk: "spot" })).toBe("ability-spot");
    expect(agingLabel({ injuryRisk: "spot" })).toBe("spot");
    expect(sameAging({ retirement: "choice" }, {})).toBe(false);
    expect(sameAging({ retirement: "unsigned" }, {})).toBe(true);
    expect(sameAging({ aging: "ability", injuryRisk: "spot", retirement: "choice" }, { aging: "ability", injuryRisk: "spot" })).toBe(false);
    expect(sameAging({ aging: "ability", injuryRisk: "spot", retirement: "choice" }, { aging: "ability", abilityCurves: "D", injuryRisk: "spot", retirement: "choice" })).toBe(true);
  });

  it("is read back from a record, dropped at the default, refused when unknown, and handed on by agingOf", () => {
    expect(agingFromRecord({ development: false, injuries: true, retirement: "choice" })).toStrictEqual({ retirement: "choice" });
    expect(agingFromRecord({ development: false, injuries: true, retirement: "unsigned" })).toStrictEqual({});
    expect(agingFromRecord({ development: true, injuries: true, aging: "ability", injuryRisk: "spot", retirement: "choice" }))
      .toStrictEqual({ aging: "ability", injuryRisk: "spot", retirement: "choice" });
    expect(() => agingFromRecord({ retirement: "CHOICE" })).toThrow(/does not know/);
    expect(() => agingFromRecord({ retirement: true })).toThrow(/does not know/);
    expect(agingOf({ development: false, injuries: true, retirement: "choice" })).toStrictEqual({ retirement: "choice" });
    expect(agingOf({ development: true, injuries: true, aging: "ability", injuryRisk: "spot", retirement: "choice" }))
      .toStrictEqual({ aging: "ability", injuryRisk: "spot", retirement: "choice" });
  });

  it("acts with either switch on (actingRules), and is refused with both off (assertRulesAct)", () => {
    const rules = { aging: "ability", injuryRisk: "spot", retirement: "choice" } as const;
    expect(actingRules(rules, { development: true, injuries: true })).toStrictEqual(rules);
    expect(actingRules(rules, { development: true, injuries: false })).toStrictEqual({ aging: "ability", retirement: "choice" });
    expect(actingRules(rules, { development: false, injuries: true })).toStrictEqual({ injuryRisk: "spot", retirement: "choice" });
    expect(actingRules(rules, { development: false, injuries: false })).toStrictEqual({});
    expect(() => assertRulesAct({ retirement: "choice" }, { development: true, injuries: false }, "x")).not.toThrow();
    expect(() => assertRulesAct({ retirement: "choice" }, { development: false, injuries: true }, "x")).not.toThrow();
    expect(() => assertRulesAct({ retirement: "choice" }, { development: false, injuries: false }, "this run"))
      .toThrow(/--retirement choice acts in the players' steps, which this run has off; add --development or --injuries/);
  });

  it("plays in every player-checks arm with a switch on, cached under the name of what acts on each arm", () => {
    expect(retirementActsOn("development")).toBe(true);
    expect(retirementActsOn("injuries")).toBe(true);
    expect(retirementActsOn("both")).toBe(true);
    expect(retirementActsOn("off")).toBe(false);
    const choice = { retirement: "choice" } as const;
    expect(armSwitches("development", choice)).toStrictEqual({ development: true, injuries: false, retirement: "choice" });
    expect(armSwitches("injuries", choice)).toStrictEqual({ development: false, injuries: true, retirement: "choice" });
    expect(armSwitches("both", choice)).toStrictEqual({ development: true, injuries: true, retirement: "choice" });
    expect(armSwitches("off", choice)).toBeUndefined();
    const all = { aging: "ability", injuryRisk: "spot", retirement: "choice" } as const;
    expect(agingLabel(armRules("both", all))).toBe("ability-spot-choice");
    expect(agingLabel(armRules("development", all))).toBe("ability-choice");
    expect(agingLabel(armRules("injuries", all))).toBe("spot-choice");
    expect(agingLabel(armRules("off", all))).toBeUndefined();
    expect(() => agingForArms(["off"], choice)).toThrow(/--retirement choice acts only on the arms with a players' switch on/);
    expect(agingForArms(["off", "injuries"], choice)).toBe(choice);
    expect(agingForArms(["development"], choice)).toBe(choice);
  });
});

describe("a run with retirement \"choice\" (AB8): the option reaches the steps and is recorded", () => {
  it("is recorded in a generated league's memory with either switch on, beside the other rules", () => {
    const play = (players: NonNullable<Parameters<typeof runRealSeason>[0]["players"]>) =>
      runRealSeason({ seed: "choice-made-up", season: 2027, players, stopAfter: campWeek1(2027) }).run.people!.playerMemory!.switches;
    expect(play({ development: false, injuries: true, retirement: "choice" })).toStrictEqual({ development: false, injuries: true, retirement: "choice" });
    expect(play({ development: true, injuries: false, retirement: "choice" })).toStrictEqual({ development: true, injuries: false, retirement: "choice" });
    expect(play({ development: false, injuries: true, retirement: "unsigned" })).toStrictEqual({ development: false, injuries: true });
  }, 300_000);

  it("is recorded with the other two in the cap check's walk (the career check's)", () => {
    const stop = new Error("seen");
    let seen: SeasonPeople | undefined;
    const players = { development: true, injuries: true, aging: "ability", injuryRisk: "spot", retirement: "choice" } as const;
    try {
      runCapCheck({
        seed: "choice-trap", file: file as CapCheckInput["file"], seasons: 1, players,
        onDay: (_s, _day, people) => { if (people.playerMemory?.switches !== undefined) { seen = people; throw stop; } },
      });
    } catch (e) {
      if (e !== stop) throw e;
    }
    expect(seen!.playerMemory!.switches).toStrictEqual(players);
  }, 300_000);
});

describe("AB6's two spot-path options with AB8's retirement (the stack, aging-m7)", () => {
  const typed = (...argv: string[]) => { const into: AgingFlags = {}; for (let i = 0; i < argv.length; i++) readAgingFlag(argv[i]!, () => argv[++i]!, into); return into; };
  const ALL = { aging: "ability", injuryRisk: "spot", healingByAge: false, perContact: 0.002, retirement: "choice" } as const;

  it("settles together, in AB5's, AB6's and AB8's order, from --ability-rules and from the flags typed one by one", () => {
    const rules = flags("--ability-rules", "--no-healing-by-age", "--per-contact", "0.002");
    expect(rules).toStrictEqual(ALL);
    expect(Object.keys(rules)).toStrictEqual(["aging", "injuryRisk", "healingByAge", "perContact", "retirement"]);
    expect(flags("--aging", "ability", "--injury-risk", "spot", "--retirement", "choice", "--per-contact", "0.002", "--no-healing-by-age")).toStrictEqual(ALL);
    expect(flags("--injury-risk", "spot", "--no-healing-by-age", "--retirement", "choice")).toStrictEqual({ injuryRisk: "spot", healingByAge: false, retirement: "choice" });
    // Each step's refusals stand beside the other's option.
    expect(() => flags("--retirement", "choice", "--no-healing-by-age")).toThrow(/act only on the spot path/);
    expect(() => flags("--ability-rules", "--retirement", "unsigned", "--per-contact", "0.002")).toThrow(/drop --retirement unsigned/);
    expect(seasonAging(typed("--ability-rules", "--no-healing-by-age", "--per-contact", "0.002"), { load: false, development: true, injuries: true })).toStrictEqual(ALL);
  });

  it("names them in one label, choice after the spot path's parts, and reads them back from a record", () => {
    expect(agingLabel(ALL)).toBe("ability-spot-healflat-wear0.002-choice");
    expect(agingLabel({ injuryRisk: "spot", healingByAge: false, retirement: "choice" })).toBe("spot-healflat-choice");
    expect(agingLabel({ ...ALL, healingByAge: true, perContact: 0 })).toBe("ability-spot-choice");
    expect(sameAging(ALL, { ...ALL, retirement: "unsigned" })).toBe(false);
    expect(agingFromRecord({ development: true, injuries: true, ...ALL })).toStrictEqual(ALL);
    expect(agingOf({ development: true, injuries: true, ...ALL })).toStrictEqual(ALL);
  });

  it("acts where each acts (actingRules), and plays in player-checks' arms accordingly", () => {
    expect(actingRules(ALL, { development: true, injuries: true })).toStrictEqual(ALL);
    expect(actingRules(ALL, { development: true, injuries: false })).toStrictEqual({ aging: "ability", retirement: "choice" });
    expect(actingRules(ALL, { development: false, injuries: true })).toStrictEqual({ injuryRisk: "spot", healingByAge: false, retirement: "choice" });
    expect(agingLabel(armRules("both", ALL))).toBe("ability-spot-healflat-wear0.002-choice");
    expect(agingLabel(armRules("injuries", ALL))).toBe("spot-healflat-choice");
    expect(agingLabel(armRules("development", ALL))).toBe("ability-choice");
    expect(armSwitches("off", ALL)).toBeUndefined();
    expect(() => agingForArms(["development", "injuries"], ALL)).toThrow(/--per-contact acts only on the arm with growth and injuries both on/);
    expect(agingForArms(["off", "both"], ALL)).toBe(ALL);
  });
});

describe("--durability-per-point (the AB9 refit's step S3): the durability slope, the league's level held", () => {
  const typed = (...argv: string[]) => { const into: AgingFlags = {}; for (let i = 0; i < argv.length; i++) readAgingFlag(argv[i]!, () => argv[++i]!, into); return into; };
  const RULES = { aging: "ability", injuryRisk: "spot", retirement: "choice" } as const;
  const STEEP = { durabilityPerPoint: 0.037 } as const;

  it("holds franchise's default and bound (INJURY_RATES.durability.perPoint, DURABILITY_SLOPE.max, read from its source)", () => {
    const source = readFileSync(join(__dirname, "..", "..", "franchise", "src", "players", "injuryTables.ts"), "utf8");
    const perPoint = /\n  durability: \{[\s\S]*?\n    perPoint: ([0-9.]+),/.exec(source)?.[1];
    const max = /\nexport const DURABILITY_SLOPE = \{[\s\S]*?\n  max: ([0-9.]+),/.exec(source)?.[1];
    expect(Number(perPoint)).toBe(DURABILITY_PER_POINT.today);
    expect(Number(max)).toBe(DURABILITY_PER_POINT.max);
    expect(DURABILITY_PER_POINT).toStrictEqual({ today: 0.02, max: 0.2 });
  });

  it("reads a plain decimal above 0 and at most 0.2, on either path, and drops 0.02, the default", () => {
    expect(flags("--durability-per-point", "0.037")).toStrictEqual(STEEP);
    expect(flags("--durability-per-point", "3.7e-2")).toStrictEqual(STEEP);
    expect(flags("--ability-rules", "--durability-per-point", "0.037")).toStrictEqual({ ...RULES, ...STEEP });
    expect(flags("--injury-risk", "spot", "--durability-per-point", ".05")).toStrictEqual({ injuryRisk: "spot", durabilityPerPoint: 0.05 });
    expect(flags("--aging", "ability", "--durability-per-point", "0.2")).toStrictEqual({ aging: "ability", durabilityPerPoint: 0.2 });
    // In AB5's, AB6's, S3's and AB8's order, beside AB6's two.
    const all = flags("--ability-rules", "--no-healing-by-age", "--per-contact", "0.002", "--durability-per-point", "0.037");
    expect(Object.keys(all)).toStrictEqual(["aging", "injuryRisk", "healingByAge", "perContact", "durabilityPerPoint", "retirement"]);
    // 0.02 is today's slope: dropped, one name for one set of rules.
    expect(flags("--durability-per-point", "0.02")).toStrictEqual({});
    expect(flags("--durability-per-point", "2e-2")).toStrictEqual({});
    expect(flags("--ability-rules", "--durability-per-point", "0.020")).toStrictEqual(RULES);
  });

  it("refuses a value it does not take", () => {
    for (const bad of ["0", "0.0", "-0", "-0.037", "+0.037", "", " ", "x", "NaN", "Infinity", "0x1", "0b1", " 0.037", "0.037 ", "1e", ".", "0.2000001", "0.21", "1", "1e3"]) {
      expect(() => flags("--durability-per-point", bad), bad).toThrow(/--durability-per-point is log-risk per durability point, a plain decimal above 0 and at most 0.2/);
    }
    expect(() => flags("--durability-per-point")).toThrow(/requires a value/);
  });

  it("is refused by the season command without --injuries (even at 0.02) and with --load, and a save's own carries on", () => {
    expect(seasonAging(typed("--durability-per-point", "0.037"), { load: false, development: false, injuries: true })).toStrictEqual(STEEP);
    expect(seasonAging(typed("--ability-rules", "--durability-per-point", "0.037"), { load: false, development: true, injuries: true })).toStrictEqual({ ...RULES, ...STEEP });
    expect(() => seasonAging(typed("--durability-per-point", "0.037"), { load: false, development: true, injuries: false })).toThrow(/--durability-per-point acts on injuries; add --injuries/);
    expect(() => seasonAging(typed("--durability-per-point", "0.02"), { load: false, development: true })).toThrow(/--durability-per-point acts on injuries; add --injuries/);
    expect(seasonAging(typed("--durability-per-point", "0.02"), { load: false, development: false, injuries: true })).toStrictEqual({});
    expect(() => seasonAging(typed("--durability-per-point", "0.037"), { load: true, development: false, injuries: false })).toThrow(/--load carries on/);
    // A new league's switches, and a save's own carried on.
    expect(seasonPlayers({ loaded: false, development: false, injuries: true, aging: STEEP })).toStrictEqual({ development: false, injuries: true, ...STEEP });
    const saved = { development: true, injuries: true, ...RULES, ...STEEP };
    expect(seasonPlayers({ loaded: true, saved, development: false, injuries: false, aging: {} })).toStrictEqual(saved);
    expect(seasonPlayers({ loaded: true, saved: { development: false, injuries: true, ...STEEP }, development: false, injuries: false, aging: {} }))
      .toStrictEqual({ development: false, injuries: true, ...STEEP });
  });

  it("names the slope for cache keys and file names (durability<x>, before choice), one name a slope, and nothing at 0.02", () => {
    expect(agingLabel(STEEP)).toBe("durability0.037");
    expect(agingLabel({ aging: "ability", ...STEEP })).toBe("ability-durability0.037");
    expect(agingLabel({ ...RULES, ...STEEP })).toBe("ability-spot-durability0.037-choice");
    expect(agingLabel({ ...RULES, healingByAge: false, perContact: 0.002, ...STEEP })).toBe("ability-spot-healflat-wear0.002-durability0.037-choice");
    expect(agingLabel({ durabilityPerPoint: 0.02 })).toBeUndefined();
    expect(agingLabel({ ...RULES, durabilityPerPoint: 0.02 })).toBe("ability-spot-choice");
    expect(sameAging(STEEP, {})).toBe(false);
    expect(sameAging({ ...RULES, ...STEEP }, { ...RULES, durabilityPerPoint: 0.04 })).toBe(false);
    expect(sameAging({ ...RULES, ...STEEP }, RULES)).toBe(false);
    expect(sameAging({ ...RULES, durabilityPerPoint: 0.02 }, RULES)).toBe(true);
    // The career check's build: one fingerprint, so one rows folder and one checkpoint, a slope; 0.02 is the default's.
    const base = { repoRoot: join(__dirname, "..", "..", ".."), leagueSha256: "a".repeat(64), engineRules: "legacy", callerVersion: "v7" };
    const fp = (aging?: AgingSwitches) => careerFingerprint({ ...base, ...(aging ? { aging } : {}) }).fingerprint;
    expect(fp({ durabilityPerPoint: 0.02 })).toBe(fp());
    expect(fp({ ...RULES, durabilityPerPoint: 0.02 })).toBe(fp(RULES));
    expect(new Set([fp(), fp(RULES), fp(STEEP), fp({ durabilityPerPoint: 0.04 }), fp({ ...RULES, ...STEEP }), fp({ ...RULES, durabilityPerPoint: 0.04 })]).size).toBe(6);
  });

  it("is read back from a record, dropped at 0.02, refused when it is not a slope it takes, and handed on by agingOf", () => {
    expect(agingFromRecord({ development: true, injuries: true, ...RULES, ...STEEP })).toStrictEqual({ ...RULES, ...STEEP });
    expect(agingFromRecord({ development: false, injuries: true, ...STEEP })).toStrictEqual(STEEP);
    expect(agingFromRecord({ development: true, injuries: true, ...RULES, durabilityPerPoint: 0.02 })).toStrictEqual(RULES);
    for (const bad of [0, -0.1, 0.3, "0.037", null, Number.NaN]) {
      expect(() => agingFromRecord({ ...RULES, durabilityPerPoint: bad }), String(bad)).toThrow(/the save's durabilityPerPoint is .*, not a slope above 0 and at most 0.2/);
    }
    expect(agingOf({ development: true, injuries: true, ...RULES, ...STEEP })).toStrictEqual({ ...RULES, ...STEEP });
    expect(agingOf({ development: false, injuries: true, ...STEEP })).toStrictEqual(STEEP);
    expect("durabilityPerPoint" in agingOf({ development: true, injuries: true, ...RULES })).toBe(false);
  });

  it("acts with injuries on (actingRules), is refused where they are off (assertRulesAct), and plays in the arms with injuries on", () => {
    const all = { ...RULES, ...STEEP } as const;
    expect(actingRules(all, { development: true, injuries: true })).toStrictEqual(all);
    expect(actingRules(all, { development: false, injuries: true })).toStrictEqual({ injuryRisk: "spot", ...STEEP, retirement: "choice" });
    expect(actingRules(all, { development: true, injuries: false })).toStrictEqual({ aging: "ability", retirement: "choice" });
    expect(actingRules(STEEP, { development: false, injuries: false })).toStrictEqual({});
    expect(() => assertRulesAct(STEEP, { development: true, injuries: true }, "this run")).not.toThrow();
    expect(() => assertRulesAct(STEEP, { development: true, injuries: false }, "the development arm")).toThrow(/--durability-per-point acts on injuries, which the development arm has off/);
    // player-checks: the arms with injuries on, cached under the name of what acts on each.
    expect(armSwitches("injuries", all)).toStrictEqual({ development: false, injuries: true, injuryRisk: "spot", ...STEEP, retirement: "choice" });
    expect(armSwitches("both", all)).toStrictEqual({ development: true, injuries: true, ...all });
    expect(armSwitches("development", all)).toStrictEqual({ development: true, injuries: false, aging: "ability", retirement: "choice" });
    expect(armSwitches("injuries", STEEP)).toStrictEqual({ development: false, injuries: true, ...STEEP });
    expect(armSwitches("development", STEEP)).toStrictEqual({ development: true, injuries: false });
    expect(agingLabel(armRules("injuries", STEEP))).toBe("durability0.037");
    expect(agingLabel(armRules("both", all))).toBe("ability-spot-durability0.037-choice");
    expect(agingLabel(armRules("development", all))).toBe("ability-choice");
    expect(() => agingForArms(["off", "development"], STEEP)).toThrow(/--durability-per-point acts only on the arms with injuries on \(injuries, both\)/);
    expect(agingForArms(["injuries"], STEEP)).toBe(STEEP);
    // The career check: every arm with injuries on, refused on the development arm.
    expect(armInput("both", all).players).toStrictEqual({ development: true, injuries: true, ...all });
    expect(armInput("form", STEEP).players).toStrictEqual({ development: true, injuries: true, ...STEEP });
    expect(() => armInput("development", STEEP)).toThrow(/--durability-per-point acts on injuries, which the development arm has off/);
  });

  it("reaches the players' steps and is recorded in a generated league's memory with injuries on, and not with injuries off", () => {
    const play = (players: NonNullable<Parameters<typeof runRealSeason>[0]["players"]>) =>
      runRealSeason({ seed: "slope-made-up", season: 2027, players, stopAfter: campWeek1(2027) }).run.people!.playerMemory!.switches;
    expect(play({ development: false, injuries: true, ...STEEP })).toStrictEqual({ development: false, injuries: true, ...STEEP });
    expect(play({ development: true, injuries: false, ...STEEP })).toStrictEqual({ development: true, injuries: false });
    expect(play({ development: false, injuries: true, durabilityPerPoint: 0.02 })).toStrictEqual({ development: false, injuries: true });
  }, 300_000);

  it("is recorded beside the other rules in the cap check's walk (the career check's)", () => {
    const stop = new Error("seen");
    let seen: SeasonPeople | undefined;
    const players = { development: true, injuries: true, ...RULES, ...STEEP } as const;
    try {
      runCapCheck({
        seed: "slope-trap", file: file as CapCheckInput["file"], seasons: 1, players,
        onDay: (_s, _day, people) => { if (people.playerMemory?.switches !== undefined) { seen = people; throw stop; } },
      });
    } catch (e) {
      if (e !== stop) throw e;
    }
    expect(seen!.playerMemory!.switches).toStrictEqual(players);
  }, 300_000);
});

describe("--keep-injury-record (the AB9 refit's injury record, for the GM read)", () => {
  const typed = (...argv: string[]) => { const into: AgingFlags = {}; for (let i = 0; i < argv.length; i++) readAgingFlag(argv[i]!, () => argv[++i]!, into); return into; };
  const RULES = { aging: "ability", injuryRisk: "spot", retirement: "choice" } as const;
  const KEEP = { keepInjuryRecord: true } as const;

  it("reads the flag, which takes no value, on either path, in its place after S3's slope and before AB8's retirement", () => {
    expect(flags("--keep-injury-record")).toStrictEqual(KEEP);
    expect(flags("--ability-rules", "--keep-injury-record")).toStrictEqual({ ...RULES, ...KEEP });
    expect(flags("--injury-risk", "spot", "--keep-injury-record")).toStrictEqual({ injuryRisk: "spot", ...KEEP });
    expect(flags("--aging", "ability", "--keep-injury-record")).toStrictEqual({ aging: "ability", ...KEEP });
    expect(flags("--keep-injury-record", "--durability-per-point", "0.037")).toStrictEqual({ durabilityPerPoint: 0.037, ...KEEP });
    const all = flags("--keep-injury-record", "--ability-rules", "--no-healing-by-age", "--per-contact", "0.002", "--durability-per-point", "0.037");
    expect(Object.keys(all)).toStrictEqual(["aging", "injuryRisk", "healingByAge", "perContact", "durabilityPerPoint", "keepInjuryRecord", "retirement"]);
    expect(() => flags("--keep-injury-record", "yes")).toThrow(/not an aging flag: yes/);
  });

  it("is refused by the season command without --injuries and with --load, and a save's own carries on", () => {
    expect(seasonAging(typed("--keep-injury-record"), { load: false, development: false, injuries: true })).toStrictEqual(KEEP);
    expect(seasonAging(typed("--ability-rules", "--keep-injury-record"), { load: false, development: true, injuries: true })).toStrictEqual({ ...RULES, ...KEEP });
    expect(() => seasonAging(typed("--keep-injury-record"), { load: false, development: true, injuries: false })).toThrow(/--keep-injury-record counts injuries; add --injuries/);
    expect(() => seasonAging(typed("--keep-injury-record"), { load: false, development: true })).toThrow(/--keep-injury-record counts injuries; add --injuries/);
    expect(() => seasonAging(typed("--keep-injury-record"), { load: true, development: false, injuries: false })).toThrow(/--load carries on/);
    expect(seasonPlayers({ loaded: false, development: false, injuries: true, aging: KEEP })).toStrictEqual({ development: false, injuries: true, ...KEEP });
    const saved = { development: true, injuries: true, ...RULES, ...KEEP };
    expect(seasonPlayers({ loaded: true, saved, development: false, injuries: false, aging: {} })).toStrictEqual(saved);
    expect(seasonPlayers({ loaded: true, saved: { development: true, injuries: true, ...RULES }, development: false, injuries: false, aging: {} }))
      .toStrictEqual({ development: true, injuries: true, ...RULES });
  });

  it("names the record for cache keys and file names (injuryrecord, after the slope and before choice), so the career check's rows never share a cache", () => {
    expect(agingLabel(KEEP)).toBe("injuryrecord");
    expect(agingLabel({ ...RULES, ...KEEP })).toBe("ability-spot-injuryrecord-choice");
    expect(agingLabel({ ...RULES, durabilityPerPoint: 0.037, ...KEEP })).toBe("ability-spot-durability0.037-injuryrecord-choice");
    expect(agingLabel({ injuryRisk: "spot", healingByAge: false, ...KEEP })).toBe("spot-healflat-injuryrecord");
    expect(sameAging(KEEP, {})).toBe(false);
    expect(sameAging({ ...RULES, ...KEEP }, RULES)).toBe(false);
    expect(sameAging({ ...RULES, ...KEEP }, { ...RULES, ...KEEP })).toBe(true);
    // The career check's build: one fingerprint, so one rows folder and one checkpoint, with the record and without it.
    const base = { repoRoot: join(__dirname, "..", "..", ".."), leagueSha256: "a".repeat(64), engineRules: "legacy", callerVersion: "v7" };
    const fp = (aging?: AgingSwitches) => careerFingerprint({ ...base, ...(aging ? { aging } : {}) }).fingerprint;
    const slope = { durabilityPerPoint: 0.037 } as const;
    expect(new Set([fp(), fp(KEEP), fp(RULES), fp({ ...RULES, ...KEEP }), fp(slope), fp({ ...slope, ...KEEP })]).size).toBe(6);
  });

  it("is read back from a record, refused when it is not true or false, and handed on by agingOf", () => {
    expect(agingFromRecord({ development: true, injuries: true, ...RULES, ...KEEP })).toStrictEqual({ ...RULES, ...KEEP });
    expect(agingFromRecord({ development: false, injuries: true, ...KEEP })).toStrictEqual(KEEP);
    expect(agingFromRecord({ development: false, injuries: true, keepInjuryRecord: false })).toStrictEqual({});
    for (const bad of ["true", 1, null]) {
      expect(() => agingFromRecord({ ...RULES, keepInjuryRecord: bad }), String(bad)).toThrow(/the save's keepInjuryRecord is .*, not true or false/);
    }
    expect(agingOf({ development: false, injuries: true, ...KEEP })).toStrictEqual(KEEP);
    expect(agingOf({ development: true, injuries: true, ...RULES, ...KEEP })).toStrictEqual({ ...RULES, ...KEEP });
    expect("keepInjuryRecord" in agingOf({ development: true, injuries: true, ...RULES })).toBe(false);
  });

  it("acts with injuries on (actingRules), is refused where they are off (assertRulesAct), and plays in the arms with injuries on", () => {
    const all = { ...RULES, ...KEEP } as const;
    expect(actingRules(all, { development: true, injuries: true })).toStrictEqual(all);
    expect(actingRules(all, { development: false, injuries: true })).toStrictEqual({ injuryRisk: "spot", ...KEEP, retirement: "choice" });
    expect(actingRules(all, { development: true, injuries: false })).toStrictEqual({ aging: "ability", retirement: "choice" });
    expect(() => assertRulesAct(KEEP, { development: false, injuries: true }, "this run")).not.toThrow();
    expect(() => assertRulesAct(KEEP, { development: true, injuries: false }, "the development arm")).toThrow(/--keep-injury-record counts injuries, which the development arm has off/);
    // player-checks: the arms with injuries on, cached under the name of what acts on each.
    expect(armSwitches("injuries", KEEP)).toStrictEqual({ development: false, injuries: true, ...KEEP });
    expect(armSwitches("both", all)).toStrictEqual({ development: true, injuries: true, ...all });
    expect(armSwitches("development", KEEP)).toStrictEqual({ development: true, injuries: false });
    expect(agingLabel(armRules("injuries", all))).toBe("spot-injuryrecord-choice");
    expect(agingLabel(armRules("development", all))).toBe("ability-choice");
    expect(() => agingForArms(["off", "development"], KEEP)).toThrow(/--keep-injury-record counts injuries, only on the arms with injuries on \(injuries, both\)/);
    expect(agingForArms(["both"], KEEP)).toBe(KEEP);
    // The career check: every arm with injuries on, refused on the development arm.
    expect(armInput("both", all).players).toStrictEqual({ development: true, injuries: true, ...all });
    expect(armInput("incumbent", KEEP).players).toStrictEqual({ development: true, injuries: true, ...KEEP });
    expect(() => armInput("development", KEEP)).toThrow(/--keep-injury-record counts injuries, which the development arm has off/);
  });

  it("reaches the players' steps through the season runner: recorded, each man's record kept in the regular season, and no draw changed", () => {
    const week1: CalendarStamp = { season: 2027, phase: "REGULAR_SEASON", week: 1, day: 7 };
    const play = (players: NonNullable<Parameters<typeof runRealSeason>[0]["players"]>) => runRealSeason({ seed: "record-made-up", season: 2027, players, stopAfter: week1 }).run;
    const plain = play({ development: false, injuries: true });
    const kept = play({ development: false, injuries: true, ...KEEP });
    expect(kept.people!.playerMemory!.switches).toStrictEqual({ development: false, injuries: true, ...KEEP });
    expect(JSON.stringify(kept.events)).toBe(JSON.stringify(plain.events));
    expect("injuryRecord" in plain.people!.playerMemory!).toBe(false);
    const record = kept.people!.playerMemory!.injuryRecord!;
    expect(Object.keys(record).length).toBeGreaterThan(1000);
    for (const seasons of Object.values(record)) {
      expect(Object.keys(seasons)).toStrictEqual(["2027"]);
      expect(seasons["2027"]![1]).toBeGreaterThan(0);
    }
  }, 600_000);

  it("is recorded beside the other rules in the cap check's walk (the career check's)", () => {
    const stop = new Error("seen");
    let seen: SeasonPeople | undefined;
    const players = { development: true, injuries: true, ...RULES, durabilityPerPoint: 0.037, ...KEEP } as const;
    try {
      runCapCheck({
        seed: "record-trap", file: file as CapCheckInput["file"], seasons: 1, players,
        onDay: (_s, _day, people) => { if (people.playerMemory?.switches !== undefined) { seen = people; throw stop; } },
      });
    } catch (e) {
      if (e !== stop) throw e;
    }
    expect(seen!.playerMemory!.switches).toStrictEqual(players);
  }, 300_000);
});
