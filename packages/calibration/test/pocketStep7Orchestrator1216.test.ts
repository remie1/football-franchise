/**
 * ADR-089 step 7: THE ORCHESTRATOR'S RULINGS OF 2026-12-16 (R1 to R7), each on constructed streams
 * (`s7Fixtures.ts`). They are CHOSEN readings of structural checks, not game rules; each is written at its
 * check with "Orchestrator ruling 2026-12-16" and its plan grounds.
 */
import type { MatchEventEnvelope } from "@ff/contracts";
import type { Tunables } from "@ff/engine";
import { describe, expect, it } from "vitest";
import { forcedActsOf, readS2Play } from "../src/pocket/s2Stream.js";
import type { S5Dropback } from "../src/pocket/s5Stream.js";
import { checkS6Play, emptyStep6LeagueFolds, indexed } from "../src/pocket/s6Checks.js";
import { readS6Play } from "../src/pocket/s6Stream.js";
import { applyS33Replacements, checkStep7Play, emptyStep7LeagueFolds, firstHemmedIndexOf, rollAuditProblems, s7ProofBinds } from "../src/pocket/s7Checks.js";
import { readS7Play } from "../src/pocket/s7Stream.js";
import { dropbacksOf, playsOf, readDropback } from "../src/pocket/throwClass.js";
import { constructedGame, decision, onePlay, status, thrown, tick, type Body, type PlaySpec } from "./s6Fixtures.js";
import { drillRep, escapeRoll, hemmedDrillRepWhole, hemmedPick, hemmedThrowaway, look, pick, pushLookBody, S7, spentHoldWithAlarmBody, step7TreeOf, threat7 } from "./s7Fixtures.js";

const J0 = step7TreeOf("J0");
const JF = step7TreeOf("JF");

function s7Of(body: readonly Body[], tunables: Tunables) {
  const events = onePlay({ rules: S7, body });
  const slice = playsOf(events)[0]!;
  return { events, d: readDropback(slice)!, s7: readS7Play(slice.events, tunables)! };
}
function folds(body: readonly Body[], tunables: Tunables, x5?: Partial<S5Dropback>) {
  const { d, s7 } = s7Of(body, tunables);
  const L = emptyStep7LeagueFolds();
  checkStep7Play(L, tunables, d, s7, x5 === undefined ? {} : { x5: { playId: d.playId, floorSeconds: 0, cleanExpiries: [], picks: [], ...x5 } as unknown as S5Dropback });
  return L;
}
const n = (L: ReturnType<typeof emptyStep7LeagueFolds>, id: string): number => L.faults[id]?.n ?? 0;

describe("Orchestrator ruling 2026-12-16 R1: S-21, a look on a PUSH man whose window reports no tick", () => {
  it("is no fault when his beat tick is below 1.0 (the first tick 0.5), a fault from 1.0 on, and a fault with no tunables read", () => {
    const early = s7Of(pushLookBody(0, 1), J0).s7;
    expect(rollAuditProblems(early, J0).join(";")).not.toContain("PUSH");
    expect(rollAuditProblems(early).join(";")).toContain("a die for a PUSH man");
    const late = s7Of(pushLookBody(2, 2), J0).s7;
    expect(rollAuditProblems(late, J0).join(";")).toContain("a die for a PUSH man");
  });
  it("the proof reads it as ruled, through checkStep7Play", () => {
    expect(n(folds(pushLookBody(0, 1).concat([thrown("wr1")]), J0), "S-21")).toBe(0);
  });
});

describe("Orchestrator ruling 2026-12-16 R2: S-31's first-hemmed finder reads roll.rngLabel", () => {
  it("finds the first :hemmed CHECK by its rngLabel, and null when a game has none", () => {
    const events = onePlay({ rules: S7, body: [tick(2), status("CLEAN"), hemmedPick(2, "SOUND"), decision("HOLD"), thrown("wr1")] });
    const at = firstHemmedIndexOf(events);
    expect(at).not.toBeNull();
    expect(events[at!]!.event.type).toBe("CHECK");
    expect(firstHemmedIndexOf(onePlay({ rules: S7, body: [tick(1), status("CLEAN"), thrown("wr1")] }))).toBeNull();
    // A `roll.label` (the old reading's field) names nothing.
    const wrong = events.map((e) => (e.event.type === "CHECK" ? ({ ...e, event: { ...e.event, payload: { ...(e.event as { payload: object }).payload, roll: { label: "x:hemmed" } } } } as unknown as MatchEventEnvelope) : e));
    expect(firstHemmedIndexOf(wrong)).toBeNull();
  });
});

describe("Orchestrator ruling 2026-12-16 R3: S-33.11 also replaces S-11c", () => {
  it("clears step 6's S-11 and S-11c faults on an arm with the hemmed-in pick, and leaves them on one without", () => {
    const mk = () => {
      const L = emptyStep7LeagueFolds();
      for (const id of ["S-11", "S-11c", "S-15", "S-17", "S-20", "S-12"]) L.s6.faults[id] = { n: 2, first: ["x"] };
      return L;
    };
    const on = mk();
    applyS33Replacements(on, s7ProofBinds(JF));
    expect(["S-11", "S-11c", "S-15", "S-17", "S-20", "S-12"].map((id) => on.s6.faults[id]!.n)).toEqual([0, 0, 0, 0, 0, 2]);
    const off = mk();
    applyS33Replacements(off, s7ProofBinds(step7TreeOf("J1")));
    expect(["S-11", "S-11c", "S-15", "S-17", "S-20"].map((id) => off.s6.faults[id]!.n)).toEqual([2, 2, 2, 2, 2]);
  });
});

describe("Orchestrator ruling 2026-12-16 R4: S-16 allows a :drill whose rollRef is a :hemmed CHECK", () => {
  const spec = (rep: Body): PlaySpec => ({ rules: S7, yards: 6, body: [tick(2), status("CLEAN"), hemmedPick(2, "SOUND"), rep, decision("HOLD"), thrown("wr1")] });
  const run = (s: PlaySpec, tunables: Tunables) => {
    const L = emptyStep6LeagueFolds();
    const events = onePlay(s);
    const d = dropbacksOf(constructedGame("g", [s]))[0]!;
    checkS6Play(L, tunables, d, readS6Play(events, tunables)!, undefined, indexed(events), {});
    return L;
  };
  it("passes a whole hemmed-in drill rep on an arm with the hemmed-in pick, and faults the same rep on an arm without it", () => {
    expect(run(spec(hemmedDrillRepWhole("wr1", 2)), JF).faults["S-16"]?.n ?? 0).toBe(0);
    expect(run(spec(hemmedDrillRepWhole("wr1", 2)), J0).faults["S-16"]?.n ?? 0).toBeGreaterThan(0);
  });
  it("still reads the rep itself: a rep with one actor is a fault on the hemmed-in arm", () => {
    expect(run(spec(drillRep("wr1", 2)), JF).faults["S-16"]!.first.join(";")).toContain("actors");
  });
});

describe("Orchestrator ruling 2026-12-16 R5: S-20 and S-33.20 skip a tick that carries an :alarm pick", () => {
  const spec = (withAlarm: boolean): PlaySpec => ({ rules: S7, yards: 6, body: spentHoldWithAlarmBody(withAlarm) });
  const x5 = { cleanExpiries: [{ tick: 3, outcome: "HOLD" }], picks: [] } as unknown as Partial<S5Dropback>;
  const x5Throwaway = { cleanExpiries: [{ tick: 3, outcome: "THROWAWAY" }], picks: [] } as unknown as Partial<S5Dropback>;
  it("S-20 (step 6's reading on an arm with the alarm) faults the spent-case THROWAWAY without the alarm and not with it", () => {
    const run = (withAlarm: boolean) => {
      const L = emptyStep6LeagueFolds();
      const s = spec(withAlarm);
      const events = onePlay(s);
      const d = dropbacksOf(constructedGame("g", [s]))[0]!;
      checkS6Play(L, J0, d, readS6Play(events, J0)!, { playId: d.playId, floorSeconds: 0, ...x5Throwaway } as unknown as S5Dropback, indexed(events), {});
      return L.faults["S-20"]?.n ?? 0;
    };
    const without = run(false);
    expect(without).toBeGreaterThan(0);
    expect(run(true)).toBe(0);
  });
  it("S-33.20 faults a bare HOLD clean expiry with no hemmed-in pick, and not on an alarm's tick", () => {
    const body = (withAlarm: boolean): Body[] => [...spentHoldWithAlarmBody(withAlarm).slice(0, 4), escapeRoll(1.5, "ESCAPED"), ...spentHoldWithAlarmBody(withAlarm).slice(4)];
    expect(n(folds(body(false), JF, x5), "S-33.20")).toBe(1);
    expect(n(folds(body(true), JF, x5), "S-33.20")).toBe(0);
  });
});

describe("Orchestrator ruling 2026-12-16 R6: S-33.17, the side-naming decision on an arm with the slide", () => {
  it("passes a slide with LEFT or RIGHT and an escape's first decision with its side", () => {
    expect(n(folds([tick(1), decision("SLIDE_POCKET", { direction: "LEFT" }), status("CLEAN"), thrown("wr1")], J0), "S-33.17")).toBe(0);
    expect(n(folds([tick(1), decision("SLIDE_POCKET", { direction: "RIGHT" }), status("CLEAN"), thrown("wr1")], J0), "S-33.17")).toBe(0);
    expect(n(folds([tick(2), status("CLEAN"), escapeRoll(2, "ESCAPED"), decision("SCRAMBLE", { direction: "LEFT" }), thrown("wr1")], J0), "S-33.17")).toBe(0);
  });
  it("faults a slide with no side, and any other side-naming choice", () => {
    expect(n(folds([tick(1), decision("SLIDE_POCKET"), status("CLEAN"), thrown("wr1")], J0), "S-33.17")).toBe(1);
    expect(n(folds([tick(1), decision("SLIDE_POCKET", { direction: "UP" }), status("CLEAN"), thrown("wr1")], J0), "S-33.17")).toBe(1);
    expect(n(folds([tick(1), decision("STEP_UP", { direction: "LEFT" }), status("CLEAN"), thrown("wr1")], J0), "S-33.17")).toBe(1);
  });
  it("is bound to the slide part: an arm without it is not read", () => {
    expect(s7ProofBinds(J0)["S-33.17"]).toBe(true);
    expect(s7ProofBinds(step7TreeOf("J1"))["S-33.17"]).toBe(false);
  });
});

describe("Orchestrator ruling 2026-12-16 R7: step 2's forced acts leave out the hemmed-in pick and its throwaway", () => {
  const acts = (body: Body[]) => forcedActsOf(readS2Play("g:play:1", onePlay({ rules: S7, body }))!, JF).map((a) => a.kind);
  it("counts a must act's MOVEMENT and no hemmed-in pick, and no hemmed-in THROWAWAY", () => {
    expect(acts([tick(2), status("CLEAN"), hemmedPick(2, "SOUND"), ...hemmedThrowaway(2)])).toEqual([]);
    expect(acts([tick(2), status("CLEAN"), pick("alarm", "de1", 2), decision("HOLD"), tick(2.5), decision("HOLD")])).toEqual([]);
  });
  it("still counts a movement pick of must act's own and a POCKET_DURESS throwaway that names none", () => {
    const must = { type: "CHECK", payload: { checkKind: "pocket_movement", actors: ["qb"], roll: { die: "d100", raw: 50, modifiers: [], total: 50, rngLabel: "g:play:1/movement/t2.0:movement" }, tier: "TIE", band: "SOUND", margin: 0, testsAttrs: [] } } as Body;
    expect(acts([tick(2), status("CLEAN"), must])).toEqual(["MOVEMENT"]);
    expect(acts([tick(2), status("CLEAN"), { type: "THROWAWAY", payload: { cause: "POCKET_DURESS", outsideTackleBox: false } } as Body])).toEqual(["POCKET_DURESS"]);
  });
});

describe("Orchestrator ruling 2026-12-16 J2: S-21 on a ONE_ROLL tree allows a :return look on the man's :sense tick", () => {
  const J10 = step7TreeOf("J10");
  const both = (first: "sense" | "return"): Body[] => [
    threat7("de1", "TRAVELLING", 2.5, { approach: "FREE" }),
    tick(1),
    look("de1", 1, "EARLY", { label: first }),
    look("de1", 1, "EARLY", { label: first === "sense" ? "return" : "sense" }),
    status("CLEAN"),
    thrown("wr1"),
  ];
  it("ONE_ROLL: no two-looks-a-tick fault in either order (:sense then :return, :return then :sense)", () => {
    for (const first of ["sense", "return"] as const) {
      const { s7 } = s7Of(both(first), J10);
      expect(rollAuditProblems(s7, J10).join(";")).not.toContain("two looks a tick");
    }
  });
  it("ONE_ROLL: two looks of the same label on a tick are still a fault", () => {
    const body: Body[] = [threat7("de1", "TRAVELLING", 2.5, { approach: "FREE" }), tick(1), look("de1", 1, "EARLY"), look("de1", 1, "LATE"), status("CLEAN"), thrown("wr1")];
    expect(rollAuditProblems(s7Of(body, J10).s7, J10).join(";")).toContain("two looks a tick");
  });
  it("LOOKS: the audit is as it was, a :sense and a :return on one tick are two looks a tick (and with no tunables)", () => {
    for (const first of ["sense", "return"] as const) {
      const { s7 } = s7Of(both(first), J0);
      expect(rollAuditProblems(s7, J0).join(";")).toContain("two looks a tick");
      expect(rollAuditProblems(s7).join(";")).toContain("two looks a tick");
    }
  });
});
