/**
 * ADR-089 relocated step 5b: the stream readers on shape L (owner ruling Q1 of 2026-12-18T12:40:33Z): a bull rusher gets no
 * early registration there; he is looked for like any rusher. Constructed plays; nothing is played.
 */
import type { MatchEventEnvelope } from "@ff/contracts";
import type { Tunables } from "@ff/engine";
import { describe, expect, it } from "vitest";
import { emptyM4Step7Fold, foldM4Step7Play, m4Step7Summary } from "../src/pocket/m4AlarmMix.js";
import { pushOnLProblems, rollAuditProblems } from "../src/pocket/s7Checks.js";
import { readS7Play } from "../src/pocket/s7Stream.js";
import { step7Bundle, step7DesignBlocks, STEP7_ON_L_BUILT } from "../src/pocket/rules.js";
import { check, onePlay, tick, type Body } from "./s6Fixtures.js";
import { look, S7, threat7 } from "./s7Fixtures.js";

const blocks = step7DesignBlocks();
const L: Tunables = step7Bundle(blocks, { repClock: { fullExpressionSeconds: 6 } }, { STEP7_ON_L: true });
const S: Tunables = step7Bundle(blocks);

const rep = (rusher: string, margin: number): Body => check("pass_rush_rep", `rush/${rusher}:rep`, { actors: [rusher, "ol1"], margin });
const beaten = (rusher: string, band = "BLOCKER_BEATEN"): Body => check("pass_rush_tick", `rush/${rusher}:tick`, { actors: [rusher, "ol1"], band, margin: 3 });

/** A play whose dt1 rushes with `move`, stunting as a penetrator when asked. */
function play(body: readonly Body[], o: { move?: string; penetrator?: boolean } = {}): MatchEventEnvelope[] {
  const events = onePlay({ body, rules: S7 });
  return events.map((e) => {
    if (e.event.type !== "PLAY_START") return e;
    const p = (e.event as unknown as { payload: { defense: { rush: { rusher: string; move: string }[]; stunts?: unknown[] } } }).payload;
    const rush = p.defense.rush.map((r) => (r.rusher === "dt1" ? { ...r, move: o.move ?? "POWER" } : r));
    const defense = { ...p.defense, rush, ...(o.penetrator === true ? { stunts: [{ penetrator: "dt1" }] } : {}) };
    return { ...e, event: { ...e.event, payload: { ...p, defense } } } as MatchEventEnvelope;
  });
}

const PUSH_THREAT: Body[] = [tick(0.5), rep("dt1", 8), beaten("dt1"), threat7("dt1", "TRAVELLING", 3, { approach: "PUSH" })];

describe("relocated 5b: the stream readers on shape L (a bull rusher is looked for like anyone)", () => {
  it("does not register a bull rusher at his first BLOCKER_BEATEN report: with no look he is not registered", () => {
    const s7 = readS7Play(play([tick(0.5), rep("dt1", 8), beaten("dt1"), tick(1), beaten("dt1"), tick(1.5)]), L)!;
    expect(s7.steps.get("dt1") ?? []).toEqual([]);
    expect(pushOnLProblems(s7)).toEqual([]);
  });
  it("registers him by his :sense look like any man, cause LOOK, and the roll audit allows that look", () => {
    const s7 = readS7Play(play([...PUSH_THREAT, look("dt1", 0.5, "EARLY")]), L)!;
    expect(s7.threats.find((t) => t.rusher === "dt1")?.approach).toBe("PUSH");
    const steps = s7.steps.get("dt1") ?? [];
    expect(steps.map((x) => [x.registered, x.grade, x.cause])).toEqual([[true, "EARLY", "LOOK"]]);
    expect(rollAuditProblems(s7, L)).toEqual([]);
    expect(pushOnLProblems(s7)).toEqual([]);
  });
  it("the same look on a tree on shape S is still a die for a PUSH man whose window reports a tick", () => {
    const s7 = readS7Play(play([tick(0.5), tick(1), tick(1.5), rep("dt1", 8), threat7("dt1", "TRAVELLING", 4, { approach: "PUSH" }), look("dt1", 1.5, "EARLY")]), S)!;
    expect(s7.threats.find((t) => t.rusher === "dt1")?.approach).toBe("PUSH");
    expect(rollAuditProblems(s7, S).join(";")).toContain("a die for a PUSH man");
  });
  it("faults a PUSH man standing at his creation with no look or roll of his own, and a slide-owed DELAYED served at a creation", () => {
    const bare = readS7Play(play(PUSH_THREAT), L)!;
    expect(pushOnLProblems(bare).join(";")).toContain("a PUSH man not registered at his creation on shape L, with no look or roll of his own");
    const owed = readS7Play(play([...PUSH_THREAT, threat7("dt1", "DELAYED", 3.5, { approach: "PUSH" }), look("dt1", 0.5, "EARLY")]), L)!;
    expect(pushOnLProblems(owed).join(";")).toContain("a slide-owed DELAYED served at a creation on shape L");
  });
  it("folds no L row into the alarm mix, and the mirror is the engine's (true)", () => {
    const events = play([...PUSH_THREAT, look("dt1", 0.5, "EARLY")]);
    const fold = emptyM4Step7Fold();
    foldM4Step7Play(fold, events, readS7Play(events, L)!, L);
    expect(JSON.stringify(m4Step7Summary(fold))).not.toContain("lPush");
    expect(STEP7_ON_L_BUILT).toBe(true);
  });
});
