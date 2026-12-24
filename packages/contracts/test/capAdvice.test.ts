/**
 * ADR-103 (the GM's cap advice to the coach): contracts edit C3, the GM's cap briefing, approved by the
 * owner's typed yes of 2026-12-19 ("Yes, make contracts edit C3").
 */
import { describe, expect, it } from "vitest";
import {
  playerId, staffId, teamId,
  type CalendarStamp, type CapBriefing, type CapMoment, type CapSeasonBooks, type CapWarning, type CapWarningLevel, type FranchiseEvent,
  type PlayerId, type StaffId, type TeamId,
} from "../src/index.js";
import type { Is, OptionalKeys } from "./typePins.js";

type Briefing = Extract<FranchiseEvent, { type: "GM_CAP_BRIEFING" }>["payload"];

const books = (season: number): CapSeasonBooks => ({
  season, cap: 303_000_000, pay: 250_000_000, dead: 6_000_000, men: 47, fill: 3_900_000, draftClass: 11_000_000,
  room: 47_000_000, effective: 32_100_000, fixable: 14_000_000,
});

describe("C3: the GM's cap briefing (ADR-103 §4, §9)", () => {
  it("carries the moment, the GM, five seasons of books, his warnings and his first restructures, and survives a save's round trip", () => {
    const at: CalendarStamp = { season: 2026, phase: "OFF_EVAL", week: 4, day: 1 };
    const briefing: FranchiseEvent = {
      type: "GM_CAP_BRIEFING",
      payload: {
        team: teamId("T1"), gm: staffId("gm-1"), moment: "FREE_AGENCY", at,
        books: [2027, 2028, 2029, 2030, 2031].map(books),
        warnings: [
          { kind: "FUTURE_CAP", level: "CONFIRM", season: 2029, amount: 14_000_000, against: 6_000_000 },
          { kind: "CUSHION", level: "NOTE", season: 2027, amount: 1_000_000, against: 5_000_000 },
        ],
        restructures: [{ player: playerId("p-9"), frees: 9_000_000 }, { player: playerId("p-4"), frees: 5_000_000 }],
      },
    };
    expect(JSON.parse(JSON.stringify(briefing))).toEqual(briefing);
  });

  it("names the six money moments and the three levels", () => {
    const moments: Record<CapMoment, true> = { SEASON_END: true, RESIGNING: true, FREE_AGENCY: true, DRAFT: true, CUTDOWN: true, TRADE_DEADLINE: true };
    const levels: Record<CapWarningLevel, true> = { NOTE: true, CAUTION: true, CONFIRM: true };
    expect(Object.keys(moments)).toHaveLength(6);
    expect(Object.keys(levels)).toEqual(["NOTE", "CAUTION", "CONFIRM"]);
  });

  it("has exactly ADR-103 §9's shape: a warning's season and what it is weighed against may be left out, nothing else may", () => {
    const pins: readonly true[] = [
      true as Is<Briefing, CapBriefing>,
      true as Is<CapBriefing, {
        team: TeamId; gm: StaffId; moment: CapMoment; at: CalendarStamp; books: CapSeasonBooks[]; warnings: CapWarning[];
        restructures: { player: PlayerId; frees: number }[];
      }>,
      true as Is<OptionalKeys<CapBriefing>, never>,
      true as Is<keyof CapSeasonBooks, "season" | "cap" | "pay" | "dead" | "men" | "fill" | "draftClass" | "room" | "effective" | "fixable">,
      true as Is<OptionalKeys<CapSeasonBooks>, never>,
      true as Is<CapWarning, { kind: string; level: CapWarningLevel; season?: number; amount: number; against?: number }>,
      true as Is<OptionalKeys<CapWarning>, "season" | "against">,
      true as Is<CapMoment, "SEASON_END" | "RESIGNING" | "FREE_AGENCY" | "DRAFT" | "CUTDOWN" | "TRADE_DEADLINE">,
      true as Is<CapWarningLevel, "NOTE" | "CAUTION" | "CONFIRM">,
    ];
    expect(pins.every((p) => p)).toBe(true);
  });
});
