import { describe, it, expect } from "vitest";
import {
  ATTRIBUTE_REGISTRY_V1, MIGRATION_V1_TO_V2, MIGRATION_V2_TO_V3, MIGRATION_V3_TO_V4, MIGRATION_V4_TO_V5,
  applyMigration, getAttr, setAttr,
} from "../src/registry.js";
import { POSITION_PROFILES } from "../src/measures.js";
import { attrId } from "../src/ids.js";

/** ADR-089 P19: registry v4 -> v5 adds `pocketFeel`. */
describe("registry v5: pocket feel", () => {
  it("the migration runs from version 4 to version 5, and the registry is at 5 or later", () => {
    expect(ATTRIBUTE_REGISTRY_V1.schemaVersion).toBeGreaterThanOrEqual(5);
    expect(MIGRATION_V4_TO_V5.fromVersion).toBe(4);
    expect(MIGRATION_V4_TO_V5.fromVersion).toBe(MIGRATION_V3_TO_V4.toVersion);
    expect(MIGRATION_V4_TO_V5.toVersion).toBe(5);
  });

  it("the exported migrations run in one unbroken chain from version 1 to version 5 (ADR-102 P1 carries it on to 6)", () => {
    const chain = [MIGRATION_V1_TO_V2, MIGRATION_V2_TO_V3, MIGRATION_V3_TO_V4, MIGRATION_V4_TO_V5];
    expect(chain[0]!.fromVersion).toBe(1);
    for (let i = 1; i < chain.length; i++) expect(chain[i]!.fromVersion).toBe(chain[i - 1]!.toVersion);
    expect(chain[chain.length - 1]!.toVersion).toBe(5);
  });

  it("pocketFeel is Pocket Feel, every position's, mental, active, and introduced in version 5", () => {
    const d = ATTRIBUTE_REGISTRY_V1.attributes["pocketFeel"];
    expect(d).toBeDefined();
    expect(d!.id).toBe(attrId("pocketFeel"));
    expect(d!.name).toBe("Pocket Feel");
    expect(d!.category).toBe("mental");
    expect(d!.status).toBe("active");
    expect(d!.introducedIn).toBe(5);
    expect([...d!.positionGroups].sort()).toEqual(["DB", "DL", "FB", "LB", "OL", "QB", "RB", "ST", "TE", "WR"]);
  });

  it("its description names its three uses: his clock, the tackle box and slipping a rusher who reaches him (ADR-089 P19, P19r, P32)", () => {
    const text = ATTRIBUTE_REGISTRY_V1.attributes["pocketFeel"]!.description;
    expect(text).toContain("how long a spotted rusher needs to reach him");
    expect(text).toContain("whether he is outside the tackle box");
    expect(text).toContain("how well he slips a rusher who reaches him");
  });

  it("comes right after discipline, so every earlier rating keeps its place", () => {
    const ids = Object.keys(ATTRIBUTE_REGISTRY_V1.attributes);
    expect(ids.indexOf("pocketFeel")).toBe(ids.indexOf("discipline") + 1);
  });

  it("no position's overall reads it (kept out of his overall)", () => {
    for (const [pos, p] of Object.entries(POSITION_PROFILES)) {
      expect([...p.core, ...p.secondary, ...p.keyPhysical], pos).not.toContain("pocketFeel");
    }
  });

  it("the migration is one add with no default: a v4 map comes through unchanged and reads 50", () => {
    expect(MIGRATION_V4_TO_V5.ops).toHaveLength(1);
    const op = MIGRATION_V4_TO_V5.ops[0]!;
    expect(op.op).toBe("add");
    if (op.op !== "add") return;
    expect(op.attr).toBe(ATTRIBUTE_REGISTRY_V1.attributes["pocketFeel"]);
    expect(op.defaultFrom).toBeUndefined();
    const v4 = setAttr(setAttr(setAttr({}, attrId("pocketPatience"), 74), attrId("poise"), 66), attrId("awareness"), 58);
    const v5 = applyMigration(v4, MIGRATION_V4_TO_V5);
    expect(v5).toEqual(v4);
    expect(getAttr(v5, attrId("pocketFeel"))).toBe(50);
  });
});
