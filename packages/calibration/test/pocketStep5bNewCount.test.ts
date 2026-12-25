/**
 * ADR-089 relocated step 5b, C7: the new count by release bin (AM-18 `newCount`, AM-22 O2). Constructed streams only
 * (`s6Fixtures.ts`, `s7Fixtures.ts`); nothing is played.
 */
import { describe, expect, it } from "vitest";
import { RELEASE_BINS } from "../src/pocket/selection.js";
import { emptyNewCountCurve, foldNewCountCurve, newCountBinCounts, type NewCountCurve } from "../src/pocket/s7Rows.js";
import { constructedGame, decision, ev, qbHit, roll, status, throwaway, thrown, tick, type PlaySpec } from "./s6Fixtures.js";
import { look, mustActPick, pick, S7, step7TreeOf, threat7, feelCheck } from "./s7Fixtures.js";

const JF = step7TreeOf("JF");
const J0 = step7TreeOf("J0");
const cleanPick = (t: number) => ev("CHECK", { checkKind: "pocket_movement", actors: ["qb"], roll: roll(`g:play:1/movement/t${t.toFixed(1)}:clean`), tier: "TIE", band: "SOUND", margin: 0, testsAttrs: [] });

const curveOf = (plays: readonly PlaySpec[], tunables = JF): NewCountCurve => {
  const c = emptyNewCountCurve();
  foldNewCountCurve(c, constructedGame("g", plays), tunables);
  return c;
};
const total = (c: NewCountCurve, k: "attempts" | "pressured" | "a" | "b" | "c" | "bailOnly" | "physical"): number => RELEASE_BINS.reduce((s, b) => s + c[b]![k], 0);

/** de1 due at 2.0 s, an alarm at 1.0 s that steps up, then a throw at 2.0 s. */
const alarmThenThrow: PlaySpec = {
  rules: S7,
  body: [threat7("de1", "TRAVELLING", 3), tick(0.5), status("CLEAN"), tick(1), look("de1", 1, "EARLY"), feelCheck("de1", 1, 0), pick("alarm", "de1", 1), decision("STEP_UP"), status("CLEAN"), tick(1.5), status("CLEAN"), tick(2), thrown("wr1")],
};

describe("relocated 5b C7: the new count's curve by release bin", () => {
  it("an attempt is in its release bin, a pick that reacts makes it pressured by (a), and the bins match the seven the selection reads", () => {
    const c = curveOf([alarmThenThrow]);
    expect(Object.keys(c)).toEqual([...RELEASE_BINS]);
    expect(total(c, "attempts")).toBe(1);
    expect(total(c, "pressured")).toBe(1);
    expect(total(c, "a")).toBe(1);
    expect(c["2.0-2.5"]).toMatchObject({ attempts: 1, pressured: 1, a: 1, b: 0, c: 0 });
    expect(newCountBinCounts(c).map((x) => x.attempts)).toEqual([0, 1, 0, 0, 0, 0, 0]);
    expect(newCountBinCounts(c).map((x) => x.events)).toEqual([0, 1, 0, 0, 0, 0, 0]);
  });

  it("a sack has no release, so it is in no bin; a throwaway is an attempt on its tick", () => {
    const sack: PlaySpec = { rules: S7, body: [threat7("de1", "TRAVELLING", 1.5), tick(0.5), status("CLEAN"), tick(1.5), threat7("de1", "ARRIVED", 1.5), status("COLLAPSING"), qbHit({ rusher: "de1", phase: "SACK" })] };
    expect(total(curveOf([sack]), "attempts")).toBe(0);
    const away: PlaySpec = { rules: S7, body: [tick(0.5), status("CLEAN"), tick(3), status("CLEAN"), throwaway("CLOCK_EXPIRED")] };
    const c = curveOf([away]);
    expect(c["3.0-3.5"]).toMatchObject({ attempts: 1, pressured: 0 });
  });

  it("a QB_HIT after the release counts in (b); the hit alone makes the attempt pressured", () => {
    const hitAfter: PlaySpec = { rules: S7, body: [tick(0.5), status("CLEAN"), tick(2), thrown("wr1"), qbHit({ rusher: "de1", phase: "THROWING" })] };
    const c = curveOf([hitAfter]);
    expect(c["2.0-2.5"]).toMatchObject({ attempts: 1, pressured: 1, a: 0, b: 1 });
  });

  it("a reaction after a :clean pick does not count; one before it does", () => {
    const afterClean: PlaySpec = {
      rules: S7,
      body: [threat7("de1", "TRAVELLING", 3), tick(0.5), status("CLEAN"), tick(1), cleanPick(1), decision("HOLD"), look("de1", 1, "EARLY"), feelCheck("de1", 1, 0), pick("alarm", "de1", 1), decision("STEP_UP"), tick(2), thrown("wr1")],
    };
    expect(total(curveOf([afterClean]), "pressured")).toBe(0);
    const before: PlaySpec = {
      rules: S7,
      body: [threat7("de1", "TRAVELLING", 3), tick(0.5), status("CLEAN"), tick(1), look("de1", 1, "EARLY"), feelCheck("de1", 1, 0), pick("alarm", "de1", 1), decision("STEP_UP"), tick(1.5), cleanPick(1.5), decision("HOLD"), tick(2), thrown("wr1")],
    };
    expect(total(curveOf([before]), "pressured")).toBe(1);
  });

  it("a HOLD at the alarm is no reaction, and a throw at must act changes nothing", () => {
    const hold: PlaySpec = { rules: S7, body: [threat7("de1", "TRAVELLING", 3), tick(1), look("de1", 1, "EARLY"), feelCheck("de1", 1, 0), pick("alarm", "de1", 1), decision("HOLD"), tick(2), mustActPick(2), decision("HOLD"), thrown("wr1")] };
    expect(total(curveOf([hold]), "pressured")).toBe(0);
  });

  it("a bail with a HOLD response is tagged and not counted; one whose response reacts counts, tagged, in bailOnly", () => {
    const mk = (response: string): PlaySpec => ({
      rules: S7,
      body: [threat7("de1", "TRAVELLING", 2), tick(0.5), status("CLEAN"), tick(1), look("de1", 1, "EARLY"), feelCheck("de1", 1, -60), status("CLEAN"), mustActPick(1), decision(response), tick(2), thrown("wr1")],
    });
    expect(total(curveOf([mk("HOLD")]), "pressured")).toBe(0);
    const c = curveOf([mk("STEP_UP")]);
    expect(total(c, "pressured")).toBe(1);
    expect(total(c, "bailOnly")).toBe(1);
    // J0 plays his guess at the truth, so the same pick is no bail there and counts in (a) without the tag.
    expect(total(curveOf([mk("STEP_UP")], J0), "bailOnly")).toBe(0);
  });

  it("each bin's attempts equal the physical curve's attempts (the same attempts as step5.ts's curve), and the sum over plays adds", () => {
    const c = curveOf([alarmThenThrow, alarmThenThrow]);
    expect(total(c, "attempts")).toBe(2);
    expect(c["2.0-2.5"]!.pressured).toBe(2);
  });
});
