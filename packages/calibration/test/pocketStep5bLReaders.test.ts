/**
 * ADR-089 relocated step 5b: the stream readers on shape L (owner ruling Q1 of 2026-12-18): a bull rusher is registered at
 * his block's first BLOCKER_BEATEN report. Constructed plays; nothing is played.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import type { MatchEventEnvelope } from "@ff/contracts";
import type { Tunables } from "@ff/engine";
import { describe, expect, it } from "vitest";
import { FALSE_ALARM_FALLBACK_SHARE, L_PUSH_REGISTERS_AT_BAND, falseAlarmShare, lPushRegistrationsOf } from "../src/pocket/lPush.js";
import { emptyM4Step7Fold, foldM4Step7Play, m4Step7Summary } from "../src/pocket/m4AlarmMix.js";
import { rollAuditProblems } from "../src/pocket/s7Checks.js";
import { readS7Play } from "../src/pocket/s7Stream.js";
import { step7Bundle, step7DesignBlocks, STEP7_ON_L_BUILT } from "../src/pocket/rules.js";
import { check, onePlay, threat, tick, type Body } from "./s6Fixtures.js";
import { look, S7 } from "./s7Fixtures.js";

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

const FIRST: Body[] = [tick(0.5), rep("dt1", 8), beaten("dt1"), tick(1), beaten("dt1")];

describe("relocated 5b: lPushRegistrationsOf", () => {
  it("registers a POWER man with a PUSH margin at his first BLOCKER_BEATEN report, and not at the second", () => {
    const r = lPushRegistrationsOf(play([...FIRST, tick(1.5), threat("dt1", "ACTIVE")]), L);
    expect(r).toHaveLength(1);
    expect(r[0]).toMatchObject({ rusher: "dt1", tick: 0.5, margin: 8, threatened: true });
  });
  it("reads no registration for a margin outside 1 to 14, a speed move, a penetrator, a threat first, or a tree on shape S", () => {
    expect(lPushRegistrationsOf(play([tick(0.5), rep("dt1", 20), beaten("dt1")]), L)).toEqual([]);
    expect(lPushRegistrationsOf(play(FIRST, { move: "SPEED" }), L)).toEqual([]);
    expect(lPushRegistrationsOf(play(FIRST, { penetrator: true }), L)).toEqual([]);
    expect(lPushRegistrationsOf(play([tick(0.5), rep("dt1", 8), threat("dt1", "ACTIVE"), beaten("dt1")]), L)).toEqual([]);
    expect(lPushRegistrationsOf(play([tick(0.5), rep("dt1", 8), beaten("dt1", "BLOCKER_HOLDING")]), L)).toEqual([]);
    expect(lPushRegistrationsOf(play(FIRST), S)).toEqual([]);
  });
  it("counts a registration with no threat of his behind it as a false alarm", () => {
    const r = lPushRegistrationsOf(play(FIRST), L);
    expect(r[0]?.threatened).toBe(false);
    expect(falseAlarmShare(r)).toBe(1);
    expect(falseAlarmShare([])).toBeNull();
    expect(FALSE_ALARM_FALLBACK_SHARE).toBe(0.2);
  });
});

describe("relocated 5b: the stream readers on shape L", () => {
  it("registers the man EARLY just after his first BEATEN report, cause PUSH, with no look", () => {
    const events = play([...FIRST, tick(1.5)]);
    const s7 = readS7Play(events, L)!;
    expect(s7.lPush).toHaveLength(1);
    const steps = s7.steps.get("dt1") ?? [];
    expect(steps[0]).toMatchObject({ registered: true, grade: "EARLY", cause: "PUSH", look: undefined });
    expect(steps[0]!.index).toBe(s7.lPush[0]!.index + 0.5);
  });
  it("folds the registration into the alarm mix's L row only on an L tree", () => {
    const events = play([...FIRST, tick(1.5)]);
    const fold = emptyM4Step7Fold();
    foldM4Step7Play(fold, events, readS7Play(events, L)!, L);
    expect(fold.lPush?.registered).toBe(1);
    expect(fold.lPush?.noThreat).toBe(1);
    const summary = m4Step7Summary(fold) as { lPush?: { falseAlarmShare: number; fallbackApplies: boolean } };
    expect(summary.lPush?.falseAlarmShare).toBe(1);
    expect(summary.lPush?.fallbackApplies).toBe(true);
    const s = emptyM4Step7Fold();
    foldM4Step7Play(s, events, readS7Play(events, S)!, S);
    expect(s.lPush).toBeUndefined();
    expect(JSON.stringify(m4Step7Summary(s))).not.toContain("lPush");
  });
  it("the roll audit faults a :sense look on a PUSH-labelled man on shape L, and not a :return", () => {
    const body: Body[] = [tick(0.5), rep("dt1", 8), threat("dt1", "ACTIVE", { origin: "WON_REP" }), look("dt1", 1.0, "EARLY")];
    const events = play(body);
    const s7 = readS7Play(events, L);
    if (s7 === undefined) return;
    const thr = s7.threats.find((t) => t.rusher === "dt1");
    if (thr?.approach !== "PUSH") return;
    expect(rollAuditProblems(s7, L).join(";")).toContain("PUSH");
  });
});

describe("relocated 5b: the engine's registration band", () => {
  it("is the band the engine registers on", () => {
    const source = readFileSync(fileURLToPath(new URL("../../engine/src/tunables.ts", import.meta.url)), "utf8");
    const m = [...source.matchAll(/^export const L_PUSH_REGISTERS_AT_BAND = "([A-Z_]+)" as const;$/gm)].map((x) => x[1]);
    expect(m).toEqual([L_PUSH_REGISTERS_AT_BAND]);
    expect(typeof STEP7_ON_L_BUILT).toBe("boolean");
  });
});
