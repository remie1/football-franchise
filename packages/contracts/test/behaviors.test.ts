/**
 * ADR-105 (players act on their moods): contracts edits B1 and B2, approved by the owner's typed yes of
 * 2026-12-25 ("Yes, make contracts edits B1 and B2"), at the note's build step 1 (§15, §16).
 */
import { describe, expect, it } from "vitest";
import { playerId, teamId, type Authority, type FranchiseEvent, type NeedId, type PlayerId, type PlayerStance, type TeamId } from "../src/index.js";
import type { Is, OptionalKeys } from "./typePins.js";

type Taken = Extract<FranchiseEvent, { type: "PLAYER_STANCE_TAKEN" }>["payload"];
type Ended = Extract<FranchiseEvent, { type: "PLAYER_STANCE_ENDED" }>["payload"];
type Answered = Extract<FranchiseEvent, { type: "STANCE_ANSWERED" }>["payload"];

const roundTrip = (e: FranchiseEvent) => expect(JSON.parse(JSON.stringify(e))).toEqual(e);

describe("B1: a player's stance, taken and ended (ADR-105 §3)", () => {
  it("names the five stances", () => {
    const pins: readonly true[] = [true as Is<PlayerStance, "HOLDOUT" | "HOLD_IN" | "TRADE_REQUEST" | "OWN_REHAB" | "RETIREMENT_WATCH">];
    expect(pins.every((p) => p)).toBe(true);
  });

  it("takes a stance with its cause, private or public, and sends it again when a private request goes public", () => {
    const quiet: FranchiseEvent = {
      type: "PLAYER_STANCE_TAKEN", payload: { player: playerId("P1"), team: teamId("T1"), stance: "TRADE_REQUEST", cause: "playingTime", public: false },
    };
    const heard: FranchiseEvent = { type: "PLAYER_STANCE_TAKEN", payload: { ...(quiet.payload as Taken), public: true } };
    const away: FranchiseEvent = {
      type: "PLAYER_STANCE_TAKEN", payload: { player: playerId("P2"), team: teamId("T2"), stance: "HOLDOUT", cause: "money", public: true },
    };
    for (const e of [quiet, heard, away]) roundTrip(e);
  });

  it("ends a stance with how it ended and the money it cost, each left out when there is none", () => {
    const settled: FranchiseEvent = {
      type: "PLAYER_STANCE_ENDED", payload: { player: playerId("P2"), team: teamId("T2"), stance: "HOLDOUT", how: "DEAL", fines: 1_200_000 },
    };
    const late: FranchiseEvent = {
      type: "PLAYER_STANCE_ENDED",
      payload: { player: playerId("P3"), team: teamId("T3"), stance: "HOLDOUT", how: "GAVE_IN", fines: 1_500_000, bonusTaken: 2_250_000, payLost: 4_750_000 },
    };
    const played: FranchiseEvent = { type: "PLAYER_STANCE_ENDED", payload: { player: playerId("P4"), team: teamId("T4"), stance: "HOLD_IN", how: "FIRST_GAME" } };
    for (const e of [settled, late, played]) roundTrip(e);
  });

  it("has exactly ADR-105 §15's shapes: only the money may be left out", () => {
    const pins: readonly true[] = [
      true as Is<Taken, { player: PlayerId; team: TeamId; stance: PlayerStance; cause: NeedId; public: boolean }>,
      true as Is<OptionalKeys<Taken>, never>,
      true as Is<Ended["how"], "DEAL" | "TRADED" | "GAVE_IN" | "FIRST_GAME" | "WITHDRAWN" | "BACK" | "RETIRED" | "RELEASED" | "SEASON_END">,
      true as Is<OptionalKeys<Ended>, "fines" | "bonusTaken" | "payLost">,
      true as Is<Required<Ended>, { player: PlayerId; team: TeamId; stance: PlayerStance; how: Ended["how"]; fines: number; bonusTaken: number; payLost: number }>,
    ];
    expect(pins.every((p) => p)).toBe(true);
  });
});

describe("B2: his team's answer, with its authority tag (ADR-105 §3, Iron Rule 6)", () => {
  it("answers a camp stance as the GM and a rehab plan as the coach, by the computer or the user", () => {
    const shop: FranchiseEvent = {
      type: "STANCE_ANSWERED", payload: { player: playerId("P2"), team: teamId("T2"), stance: "HOLDOUT", answer: "SHOP", authority: "GM", decidedBy: "NPC" },
    };
    const insist: FranchiseEvent = {
      type: "STANCE_ANSWERED", payload: { player: playerId("P5"), team: teamId("T5"), stance: "OWN_REHAB", answer: "INSIST", authority: "COACH", decidedBy: "HUMAN" },
    };
    for (const e of [shop, insist]) roundTrip(e);
  });

  it("has exactly ADR-105 §15's shape, nothing left out", () => {
    const pins: readonly true[] = [
      true as Is<Answered["answer"], "EXTEND" | "SHOP" | "WAIT" | "TALK" | "REFUSE" | "AGREE_PLAN" | "INSIST">,
      true as Is<Answered, { player: PlayerId; team: TeamId; stance: PlayerStance; answer: Answered["answer"]; authority: Authority; decidedBy: "HUMAN" | "NPC" }>,
      true as Is<OptionalKeys<Answered>, never>,
    ];
    expect(pins.every((p) => p)).toBe(true);
  });
});
