import { describe, it, expect } from "vitest";
import {
  ATTRIBUTE_REGISTRY_V1, MIGRATION_V1_TO_V2, MIGRATION_V2_TO_V3, MIGRATION_V3_TO_V4, MIGRATION_V4_TO_V5,
  MIGRATION_V5_TO_V6, MIGRATION_V6_TO_V7, applyMigration, getAttr, setAttr,
} from "../src/registry.js";
import { POSITION_PROFILES } from "../src/measures.js";
import { attrId } from "../src/ids.js";

/** ADR-102 P1: registry v5 -> v6 adds three parts of a player's personality sheet. */
const ADDED = ["footballIdentity", "bodyControl", "leadership"] as const;
const NAMES: Record<(typeof ADDED)[number], string> = {
  footballIdentity: "Football Identity",
  bodyControl: "Body Control",
  leadership: "Leadership",
};

describe("registry v6: football identity, body control and leadership", () => {
  it("the migration runs from version 5 to version 6, and the registry is at 6 or later", () => {
    expect(ATTRIBUTE_REGISTRY_V1.schemaVersion).toBeGreaterThanOrEqual(6);
    expect(MIGRATION_V5_TO_V6.fromVersion).toBe(5);
    expect(MIGRATION_V5_TO_V6.fromVersion).toBe(MIGRATION_V4_TO_V5.toVersion);
    expect(MIGRATION_V5_TO_V6.toVersion).toBe(6);
  });

  it("the exported migrations run in one unbroken chain from version 1 to the registry's own version", () => {
    const chain = [MIGRATION_V1_TO_V2, MIGRATION_V2_TO_V3, MIGRATION_V3_TO_V4, MIGRATION_V4_TO_V5, MIGRATION_V5_TO_V6, MIGRATION_V6_TO_V7];
    expect(chain[0]!.fromVersion).toBe(1);
    for (let i = 1; i < chain.length; i++) expect(chain[i]!.fromVersion).toBe(chain[i - 1]!.toVersion);
    expect(chain[chain.length - 1]!.toVersion).toBe(ATTRIBUTE_REGISTRY_V1.schemaVersion);
  });

  it("each is every position's, mental, active, and introduced in version 6", () => {
    for (const id of ADDED) {
      const d = ATTRIBUTE_REGISTRY_V1.attributes[id];
      expect(d, id).toBeDefined();
      expect(d!.id).toBe(attrId(id));
      expect(d!.name).toBe(NAMES[id]);
      expect(d!.category).toBe("mental");
      expect(d!.status).toBe("active");
      expect(d!.introducedIn).toBe(6);
      expect(d!.description).toContain("ADR-102");
      expect([...d!.positionGroups].sort()).toEqual(["DB", "DL", "FB", "LB", "OL", "QB", "RB", "ST", "TE", "WR"]);
    }
  });

  it("come right after pocketFeel, in this order, so every earlier rating keeps its place", () => {
    const ids = Object.keys(ATTRIBUTE_REGISTRY_V1.attributes);
    const at = ids.indexOf("pocketFeel");
    expect(ids.slice(at + 1, at + 4)).toEqual([...ADDED]);
  });

  it("no position's overall reads them (kept out of his overall)", () => {
    for (const [pos, p] of Object.entries(POSITION_PROFILES)) {
      for (const id of ADDED) expect([...p.core, ...p.secondary, ...p.keyPhysical], `${pos} ${id}`).not.toContain(id);
    }
  });

  it("the migration is three adds with no default: a v5 map comes through unchanged and reads 50 on each", () => {
    expect(MIGRATION_V5_TO_V6.ops).toHaveLength(3);
    MIGRATION_V5_TO_V6.ops.forEach((op, i) => {
      expect(op.op).toBe("add");
      if (op.op !== "add") return;
      expect(op.attr).toBe(ATTRIBUTE_REGISTRY_V1.attributes[ADDED[i]!]);
      expect(op.defaultFrom).toBeUndefined();
    });
    const v5 = setAttr(setAttr(setAttr({}, attrId("volatility"), 81), attrId("discipline"), 34), attrId("pocketFeel"), 62);
    const v6 = applyMigration(v5, MIGRATION_V5_TO_V6);
    expect(v6).toEqual(v5);
    for (const id of ADDED) expect(getAttr(v6, attrId(id))).toBe(50);
  });
});
