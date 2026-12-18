/**
 * ADR-099 I1 and I2: a team's two colors and its mark, on the team record and on the host's team label.
 * Both are optional, so a save or a label written before ADR-099 still reads.
 */
import { describe, expect, it } from "vitest";
import type { Team, TeamColors, TeamId, TeamLabel } from "../src/index.js";
import type { Is, OptionalKeys } from "./typePins.js";

const id = "T01" as TeamId;
const colors: TeamColors = { primary: "#45566a", secondary: "#c4703a" };

const base: Team = {
  id, displayName: "Baltimore Phantoms", city: "Baltimore", roster: [], staff: [], depthChart: {},
  capState: { capLimit: 0, committed: 0, deadMoney: 0 }, staffBudget: { limit: 0, committed: 0 },
};

// Pins: both fields optional on both shapes, and TeamColors is exactly two strings.
const PINS: readonly true[] = [
  true as Is<Extract<OptionalKeys<Team>, "colors" | "mark">, "colors" | "mark">,
  true as Is<Extract<OptionalKeys<TeamLabel>, "colors" | "mark">, "colors" | "mark">,
  true as Is<Team["colors"], TeamColors | undefined>,
  true as Is<TeamLabel["colors"], TeamColors | undefined>,
  true as Is<Team["mark"], string | undefined>,
  true as Is<TeamLabel["mark"], string | undefined>,
  true as Is<keyof TeamColors, "primary" | "secondary">,
];
void PINS;

describe("team identity (ADR-099 I1, I2)", () => {
  it("I1: a team without colors or a mark (any save before ADR-099) is still a team, and one with them survives JSON", () => {
    expect(JSON.parse(JSON.stringify(base))).toEqual(base);
    const named: Team = { ...base, colors, mark: "baltimore-phantoms.png" };
    expect(JSON.parse(JSON.stringify(named))).toEqual(named);
  });

  it("I2: the label carries the same two fields, and leaves them out when the team has none", () => {
    const plain: TeamLabel = { team: id, name: "Baltimore Phantoms", city: "Baltimore" };
    const full: TeamLabel = { ...plain, colors, mark: "baltimore-phantoms.png" };
    expect(JSON.parse(JSON.stringify(plain))).toEqual(plain);
    expect(JSON.parse(JSON.stringify(full))).toEqual(full);
    expect(Object.keys(plain)).not.toContain("colors");
  });
});
