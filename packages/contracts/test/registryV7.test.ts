import { describe, it, expect } from "vitest";
import { ATTRIBUTE_REGISTRY_V1, MIGRATION_V5_TO_V6, MIGRATION_V6_TO_V7, applyMigration, getAttr, setAttr } from "../src/registry.js";
import { POSITION_PROFILES } from "../src/measures.js";
import { attrId } from "../src/ids.js";

/** ADR-105 B5: registry v6 -> v7 adds how likely a man is to find trouble away from the field. */
const ID = "offFieldRisk";

describe("registry v7: off-field risk", () => {
  it("the migration runs from version 6 to version 7, and the registry is at 7 or later", () => {
    expect(ATTRIBUTE_REGISTRY_V1.schemaVersion).toBeGreaterThanOrEqual(7);
    expect(MIGRATION_V6_TO_V7.fromVersion).toBe(MIGRATION_V5_TO_V6.toVersion);
    expect(MIGRATION_V6_TO_V7.toVersion).toBe(7);
  });

  it("is every position's, mental, active, and introduced in version 7", () => {
    const d = ATTRIBUTE_REGISTRY_V1.attributes[ID]!;
    expect(d.id).toBe(attrId(ID));
    expect(d.name).toBe("Off-Field Risk");
    expect(d.category).toBe("mental");
    expect(d.status).toBe("active");
    expect(d.introducedIn).toBe(7);
    expect(d.description).toContain("ADR-105");
    expect([...d.positionGroups].sort()).toEqual(["DB", "DL", "FB", "LB", "OL", "QB", "RB", "ST", "TE", "WR"]);
  });

  it("comes right after leadership, so every earlier rating keeps its place", () => {
    const ids = Object.keys(ATTRIBUTE_REGISTRY_V1.attributes);
    expect(ids[ids.indexOf("leadership") + 1]).toBe(ID);
  });

  it("no position's overall reads it", () => {
    for (const [pos, p] of Object.entries(POSITION_PROFILES)) expect([...p.core, ...p.secondary, ...p.keyPhysical], pos).not.toContain(ID);
  });

  it("the migration is one add with no default: a v6 map comes through unchanged and reads 50", () => {
    expect(MIGRATION_V6_TO_V7.ops).toEqual([{ op: "add", attr: ATTRIBUTE_REGISTRY_V1.attributes[ID] }]);
    const v6 = setAttr(setAttr({}, attrId("volatility"), 81), attrId("leadership"), 62);
    const v7 = applyMigration(v6, MIGRATION_V6_TO_V7);
    expect(v7).toEqual(v6);
    expect(getAttr(v7, attrId(ID))).toBe(50);
  });
});
