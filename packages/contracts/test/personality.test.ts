/**
 * ADR-102 (player personality, first part): contracts edits P2 and P3, approved by the owner's typed yes
 * of 2026-12-18 ("Yes, make contracts edits P1, P2 and P3."). P1 lands with the sheets (ADR-102 §10).
 */
import { describe, expect, it } from "vitest";
import {
  COACH_ATTRIBUTE_REGISTRY_V1, coachAttrId, teamId,
  type FranchiseEvent, type PositionGroup, type TeamId,
} from "../src/index.js";
import type { Is, OptionalKeys } from "./typePins.js";

type RoomRead = Extract<FranchiseEvent, { type: "LOCKER_ROOM_READ" }>["payload"];

describe("P2: the coaches' personality traits (ADR-102 §3, §8)", () => {
  it("appends every coach's edge and the president's three traits after the meeting's five", () => {
    const ids = Object.keys(COACH_ATTRIBUTE_REGISTRY_V1);
    expect(ids).toHaveLength(28);
    expect(ids.slice(19, 24)).toEqual(["performanceAnalysis", "forecasting", "capManagement", "marketSense", "nuance"]);
    expect(ids.slice(24)).toEqual(["edge", "patience", "handsOn", "playersVoice"]);
  });

  it("names each one and keeps it for a career (a trait, not a skill that comes and goes in a season)", () => {
    const names = { edge: "Edge", patience: "Patience", handsOn: "Hands-On", playersVoice: "Players' Voice" };
    for (const [id, name] of Object.entries(names)) {
      const d = COACH_ATTRIBUTE_REGISTRY_V1[id];
      expect(d, id).toBeDefined();
      expect(d!.id).toBe(coachAttrId(id));
      expect(d!.name).toBe(name);
      expect(d!.timescale).toBe("career");
      expect(d!.description.length, id).toBeGreaterThan(0);
    }
    // The three read only on the president say so, so no other seat's code mistakes them for its own.
    for (const id of ["patience", "handsOn", "playersVoice"]) expect(COACH_ATTRIBUTE_REGISTRY_V1[id]!.description.startsWith("President: "), id).toBe(true);
  });
});

describe("P3: the weekly locker-room reading (ADR-102 §6.1, ADR-101 G3)", () => {
  it("carries the team, the whole room and each group read, and survives a save's round trip", () => {
    const read: FranchiseEvent = { type: "LOCKER_ROOM_READ", payload: { team: teamId("T1"), room: -42, groups: { DL: -71, OL: 12 } } };
    expect(JSON.parse(JSON.stringify(read))).toEqual(read);
    const neutral: FranchiseEvent = { type: "LOCKER_ROOM_READ", payload: { team: teamId("T2"), room: 0, groups: {} } };
    expect(JSON.parse(JSON.stringify(neutral))).toEqual(neutral);
  });

  it("has exactly ADR-102 §9's shape: a group may be left out, nothing else may", () => {
    const pins: readonly true[] = [
      true as Is<RoomRead, { team: TeamId; room: number; groups: Partial<Record<PositionGroup, number>> }>,
      true as Is<OptionalKeys<RoomRead>, never>,
      true as Is<OptionalKeys<RoomRead["groups"]>, PositionGroup>,
    ];
    expect(pins.every((p) => p)).toBe(true);
  });
});
