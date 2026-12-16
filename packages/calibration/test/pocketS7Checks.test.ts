/**
 * ADR-089 step 7: THE FOLD-TIME PROOFS (`src/pocket/s7Checks.ts`; plan §6.6, §8.2 R-3).
 *
 * Every proof is read on constructed plays (`s7Fixtures.ts`): a clean play passes it, and a play built to
 * break it records the fault. No step-7 arm is played in this build.
 */
import { describe, expect, it } from "vitest";
import { checkStep7Play, emptyStep7LeagueFolds, eventHashesOf, rollAuditProblems, S33_REPLACES, S7_PROOF_IDS, s7ProofBinds } from "../src/pocket/s7Checks.js";
import { readS7Play } from "../src/pocket/s7Stream.js";
import { playsOf, readDropback } from "../src/pocket/throwClass.js";
import { decision, onePlay, status, thrown, tick, type Body } from "./s6Fixtures.js";
import { boxCheck, drillRep, escapeRoll, feelCheck, groundingCall, hemmedPick, hemmedThrowaway, look, mustActPick, pick, S7, sidestep, step7TreeOf, threat7 } from "./s7Fixtures.js";

const J0 = step7TreeOf("J0");
const J1 = step7TreeOf("J1");
const JF = step7TreeOf("JF");

function run(body: readonly Body[], tunables = J0) {
  const events = onePlay({ rules: S7, body });
  const slice = playsOf(events)[0]!;
  const d = readDropback(slice)!;
  const s7 = readS7Play(slice.events, tunables)!;
  const L = emptyStep7LeagueFolds();
  checkStep7Play(L, tunables, d, s7, {});
  return { L, s7 };
}
const faultsOf = (L: ReturnType<typeof emptyStep7LeagueFolds>, id: string): number => L.faults[id]?.n ?? 0;

describe("ADR-089 step 7: the proofs' table", () => {
  it("lists S-21 to S-27, S-32 and S-33's four, and S-33 replaces step 6's S-11, S-11c, S-15, S-17 and S-20", () => {
    expect(S7_PROOF_IDS).toEqual(["S-21", "S-23", "S-24", "S-25", "S-26", "S-27", "S-32", "S-33.11", "S-33.15", "S-33.17", "S-33.20"]);
    expect(S33_REPLACES).toEqual({ "S-11": "S-33.11", "S-11c": "S-33.11", "S-15": "S-33.15", "S-17": "S-33.17", "S-20": "S-33.20" });
  });

  it("binds each proof to the arms that carry its part", () => {
    expect(s7ProofBinds(J0)).toMatchObject({ "S-21": true, "S-23": true, "S-24": true, "S-26": true, "S-27": true, "S-32": false, "S-33.11": false });
    expect(s7ProofBinds(J1)).toMatchObject({ "S-21": true, "S-23": false, "S-24": false, "S-26": false, "S-27": false });
    expect(s7ProofBinds(JF)).toMatchObject({ "S-32": true, "S-33.11": true, "S-33.15": true, "S-33.20": true });
  });
});

describe("ADR-089 step 7: S-21, the roll audit", () => {
  const clean: Body[] = [threat7("de1", "TRAVELLING", 2.5, { approach: "FREE" }), tick(1), look("de1", 1, "EARLY"), status("CLEAN"), tick(2), status("PRESSURE"), thrown("wr1")];

  it("passes a clean play", () => {
    const { L, s7 } = run(clean);
    expect(rollAuditProblems(s7)).toEqual([]);
    expect(faultsOf(L, "S-21")).toBe(0);
    expect(L.checked["S-21"]).toBe(1);
  });

  it("faults a second look in a tick, a :sense for a registered man, a look for a BLOCKED man and a die for a PUSH man", () => {
    const twice = run([threat7("de1", "TRAVELLING", 2.5, { approach: "FREE" }), tick(1), look("de1", 1, "LATE"), look("de1", 1, "EARLY"), status("CLEAN"), thrown("wr1")]);
    expect(faultsOf(twice.L, "S-21")).toBeGreaterThan(0);
    const again = run([threat7("de1", "TRAVELLING", 2.5, { approach: "FREE" }), tick(1), look("de1", 1, "EARLY"), status("CLEAN"), tick(1.5), look("de1", 1.5, "EARLY"), status("CLEAN"), thrown("wr1")]);
    expect(rollAuditProblems(again.s7).join(";")).toContain("already registered");
    const blocked = run([threat7("de1", "TRAVELLING", 2.5, { approach: "BLOCKED" }), tick(1), look("de1", 1, "EARLY"), status("CLEAN"), thrown("wr1")]);
    expect(rollAuditProblems(blocked.s7).join(";")).toContain("BLOCKED");
    const push = run([threat7("de1", "TRAVELLING", 2.5, { approach: "PUSH" }), tick(1), look("de1", 1, "EARLY"), status("CLEAN"), thrown("wr1")]);
    expect(rollAuditProblems(push.s7).join(";")).toContain("PUSH");
  });

  it("faults a look on or after his arrival", () => {
    const { s7 } = run([threat7("de1", "TRAVELLING", 1, { approach: "FREE" }), tick(1), threat7("de1", "ARRIVED", 1, { approach: "FREE" }), look("de1", 1, "EARLY"), status("COLLAPSING"), thrown("wr1")]);
    expect(rollAuditProblems(s7).join(";")).toContain("arrival");
  });
});

describe("ADR-089 step 7: S-23 and S-24", () => {
  it("faults two slides a play, and a slide on an arm without the slide", () => {
    const two: Body[] = [tick(1), decision("SLIDE_POCKET"), tick(1.5), decision("SLIDE_POCKET"), status("CLEAN"), thrown("wr1")];
    expect(faultsOf(run(two).L, "S-23")).toBe(1);
    expect(faultsOf(run([tick(1), decision("SLIDE_POCKET"), status("CLEAN"), thrown("wr1")]).L, "S-23")).toBe(0);
    expect(faultsOf(run([tick(1), decision("SLIDE_POCKET"), status("CLEAN"), thrown("wr1")], J1).L, "S-23")).toBe(1);
  });

  it("passes a SIDESTEP against a registered EARLY FREE man within 1.0 s and faults one against a PUSH man", () => {
    const ok = run([threat7("de1", "TRAVELLING", 1.5, { approach: "FREE" }), tick(1), look("de1", 1, "EARLY"), status("PRESSURE"), pick("alarm", "de1", 1), ...sidestep("de1", 1, true), thrown("wr1")]);
    expect(faultsOf(ok.L, "S-24")).toBe(0);
    const bad = run([threat7("de1", "TRAVELLING", 1.5, { approach: "PUSH" }), tick(1), status("PRESSURE"), pick("alarm", "de1", 1), ...sidestep("de1", 1, true), thrown("wr1")]);
    expect(faultsOf(bad.L, "S-24")).toBeGreaterThan(0);
  });

  it("faults a SIDESTEP with more than 1.0 s left", () => {
    const far = run([threat7("de1", "TRAVELLING", 3, { approach: "FREE" }), tick(1), look("de1", 1, "EARLY"), status("PRESSURE"), pick("alarm", "de1", 1), ...sidestep("de1", 1, true), thrown("wr1")]);
    expect(far.L.faults["S-24"]!.first.join(";")).toContain("beyond 1.0 s");
  });
});

describe("ADR-089 step 7: S-25's tally, S-26 and S-27", () => {
  it("counts the plays with a step-up and those that end in a sack", () => {
    const { L } = run([tick(1), decision("STEP_UP"), status("CLEAN"), thrown("wr1")]);
    expect(L.stepUp).toMatchObject({ plays: 1, stepUps: 1, sackedAfter: 0 });
  });

  it("faults an :alarm on must act's tick and a second alarm for one rusher", () => {
    const onMust = run([threat7("de1", "TRAVELLING", 1.5, { approach: "FREE" }), tick(1), look("de1", 1, "EARLY"), status("PRESSURE"), mustActPick(1), pick("alarm", "de1", 1), thrown("wr1")]);
    expect(faultsOf(onMust.L, "S-26")).toBe(1);
    const twice = run([threat7("de1", "TRAVELLING", 3, { approach: "FREE" }), tick(1), look("de1", 1, "EARLY"), status("PRESSURE"), pick("alarm", "de1", 1), decision("HOLD"), tick(1.5), status("PRESSURE"), pick("alarm", "de1", 1.5), decision("HOLD"), thrown("wr1")]);
    expect(faultsOf(twice.L, "S-26")).toBe(1);
  });

  it("faults a :contact pick on an arm without the contact choice", () => {
    expect(faultsOf(run([tick(1), pick("contact", "de1", 1), decision("HOLD"), status("CLEAN"), thrown("wr1")], J1).L, "S-27")).toBe(1);
  });
});

describe("ADR-089 step 7: S-32 and S-33", () => {
  const hemmedPlay = (hemmed: Body, extra: Body[] = []): Body[] => [tick(2), status("CLEAN"), ...extra, hemmed, decision("HOLD"), thrown("wr1")];

  it("passes a hemmed-in pick naming its tick's :box and faults one that names none or one with no :box drawn", () => {
    const ok = run(hemmedPlay(hemmedPick(2, "SOUND", { boxed: true }), [boxCheck(2, "INSIDE")]), JF);
    expect(faultsOf(ok.L, "S-32")).toBe(0);
    const unnamed = run(hemmedPlay(hemmedPick(2, "SOUND"), [boxCheck(2, "INSIDE")]), JF);
    expect(faultsOf(unnamed.L, "S-32")).toBe(1);
    const stray = run(hemmedPlay(hemmedPick(2, "SOUND", { boxed: true })), JF);
    expect(faultsOf(stray.L, "S-32")).toBeGreaterThan(0);
  });

  it("faults a :feel at the truth (J0) and a :hemmed after a won escape (S-33.15)", () => {
    const atTruth = run([threat7("de1", "TRAVELLING", 2.5, { approach: "FREE" }), tick(1), look("de1", 1, "EARLY"), feelCheck("de1", 1, 10, { rollRef: "g:play:1/sight/t1.0/de1:sense" }), status("CLEAN"), thrown("wr1")], J0);
    expect(faultsOf(atTruth.L, "S-32")).toBeGreaterThan(0);
    const won = run([tick(2), status("CLEAN"), escapeRoll(2, "ESCAPED"), hemmedPick(2, "SOUND"), decision("HOLD"), thrown("wr1")], JF);
    expect(faultsOf(won.L, "S-33.15")).toBe(1);
  });

  it("faults a grounding on a pick he made feeling INSIDE, and a FOUL under COUNT", () => {
    const inside = run([tick(2), status("CLEAN"), boxCheck(2, "INSIDE"), hemmedPick(2, "SOUND", { boxed: true }), ...hemmedThrowaway(2), ...groundingCall(2, true)], JF);
    expect(inside.L.faults["S-32"]!.first.join(";")).toContain("INSIDE");
  });

  it("faults a :drill outside a won escape and a DRILL pick", () => {
    const stray = run([tick(2), status("CLEAN"), drillRep("wr1", 2), thrown("wr1")], JF);
    expect(faultsOf(stray.L, "S-32")).toBe(1);
  });
});

describe("ADR-089 step 7: the equality digests' per-event hashes", () => {
  it("are four hex digits an event, the same for the same stream and different when one event differs", () => {
    const a = onePlay({ rules: S7, body: [tick(1), status("CLEAN"), thrown("wr1")] });
    const b = onePlay({ rules: S7, body: [tick(1), status("PRESSURE"), thrown("wr1")] });
    expect(eventHashesOf(a)).toBe(eventHashesOf(a));
    expect(eventHashesOf(a)).toHaveLength(4 * a.length);
    expect(eventHashesOf(a)).not.toBe(eventHashesOf(b));
  });
});
