/**
 * ADR-105 (players act on their moods): contracts edits B1 and B2, approved by the owner's typed yes of
 * 2026-12-25 ("Yes, make contracts edits B1 and B2"), at the note's build step 1 (§15, §16); and B6, by their
 * typed yes of the same day ("Yes to B6"), at step 2's second half; and B3 and B4, by their typed yes of 2026-12-26
 * ("Yes, make contract edits B3 and B4."), at steps 7 and 8.
 */
import { describe, expect, it } from "vitest";
import {
  playerId, staffId, teamId, tradeId,
  type Authority, type CalendarStamp, type FranchiseEvent, type NeedId, type PlayerId, type PlayerStance, type ReserveEntry, type StaffId, type TeamId,
  type TradeId,
} from "../src/index.js";
import type { Is, OptionalKeys } from "./typePins.js";

type Taken = Extract<FranchiseEvent, { type: "PLAYER_STANCE_TAKEN" }>["payload"];
type Ended = Extract<FranchiseEvent, { type: "PLAYER_STANCE_ENDED" }>["payload"];
type Answered = Extract<FranchiseEvent, { type: "STANCE_ANSWERED" }>["payload"];
type Complaint = Extract<FranchiseEvent, { type: "UNIT_COMPLAINT" }>["payload"];
type SteppedIn = Extract<FranchiseEvent, { type: "PRESIDENT_STEPPED_IN" }>["payload"];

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

describe("B6: the reserve list's did-not-report kind (ADR-105 §4.1)", () => {
  const opener: CalendarStamp = { season: 2026, phase: "PRESEASON", week: 3, day: 7 };

  it("marks a holdout still away at the first game; an entry without a kind is injured reserve's, as in older saves", () => {
    const away: ReserveEntry = { player: playerId("P2"), placed: opener, kind: "DID_NOT_REPORT" };
    const hurt: ReserveEntry = { player: playerId("P3"), placed: opener };
    const log: ReserveEntry[] = [away, { ...away, returned: { season: 2026, phase: "REGULAR_SEASON", week: 7, day: 7 } }, hurt];
    expect(JSON.parse(JSON.stringify(log))).toEqual(log);
    expect(log.filter((e) => e.kind === undefined)).toEqual([hurt]);
  });

  it("has exactly ADR-105 §15's shape: the kind may be left out", () => {
    const pins: readonly true[] = [
      true as Is<NonNullable<ReserveEntry["kind"]>, "DID_NOT_REPORT">,
      true as Is<OptionalKeys<ReserveEntry>, "returned" | "kind">,
      true as Is<Required<ReserveEntry>, { player: PlayerId; placed: CalendarStamp; returned: CalendarStamp; kind: "DID_NOT_REPORT" }>,
    ];
    expect(pins.every((p) => p)).toBe(true);
  });
});

describe("B3: a unit's complaint about its coordinator, and the head coach's answer (ADR-105 §10.1, Iron Rule 6)", () => {
  it("names the coordinator and how his head coach answered, by the computer or the user", () => {
    const gone: FranchiseEvent = {
      type: "UNIT_COMPLAINT", payload: { team: teamId("T1"), seat: "DC", coach: staffId("S1"), answer: "FIRED", authority: "COACH", decidedBy: "NPC" },
    };
    const kept: FranchiseEvent = {
      type: "UNIT_COMPLAINT", payload: { team: teamId("T2"), seat: "OC", coach: staffId("S2"), answer: "BACKED", authority: "COACH", decidedBy: "HUMAN" },
    };
    for (const e of [gone, kept]) roundTrip(e);
  });

  it("has exactly ADR-105 §15's shape, nothing left out: the choice is the head coach's", () => {
    const pins: readonly true[] = [
      true as Is<Complaint, { team: TeamId; seat: "OC" | "DC" | "STC"; coach: StaffId; answer: "FIRED" | "BACKED"; authority: "COACH"; decidedBy: "HUMAN" | "NPC" }>,
      true as Is<OptionalKeys<Complaint>, never>,
    ];
    expect(pins.every((p) => p)).toBe(true);
  });
});

describe("B4: the president steps in himself (ADR-105 §10.2, Iron Rule 6)", () => {
  it("names what he did and whom it was about, and a stopped trade's talk", () => {
    const talks: FranchiseEvent = {
      type: "PRESIDENT_STEPPED_IN", payload: { team: teamId("T1"), act: "TOOK_OVER_TALKS", subject: playerId("P1"), authority: "PRESIDENT", decidedBy: "NPC" },
    };
    const signing: FranchiseEvent = {
      type: "PRESIDENT_STEPPED_IN", payload: { team: teamId("T2"), act: "OVERRULED_SIGNING", subject: playerId("P2"), authority: "PRESIDENT", decidedBy: "NPC" },
    };
    const trade: FranchiseEvent = {
      type: "PRESIDENT_STEPPED_IN",
      payload: { team: teamId("T3"), act: "OVERRULED_TRADE", subject: playerId("P3"), talk: tradeId("K1"), authority: "PRESIDENT", decidedBy: "NPC" },
    };
    const interim: FranchiseEvent = {
      type: "PRESIDENT_STEPPED_IN", payload: { team: teamId("T4"), act: "PICKED_INTERIM", subject: staffId("S4"), authority: "PRESIDENT", decidedBy: "NPC" },
    };
    for (const e of [talks, signing, trade, interim]) roundTrip(e);
  });

  it("has exactly ADR-105 §15's shape: the choice is the president's, never a human's", () => {
    const pins: readonly true[] = [
      true as Is<SteppedIn["act"], "TOOK_OVER_TALKS" | "OVERRULED_SIGNING" | "OVERRULED_TRADE" | "PICKED_INTERIM">,
      true as Is<Required<SteppedIn>, { team: TeamId; act: SteppedIn["act"]; subject: PlayerId | StaffId; talk: TradeId; authority: "PRESIDENT"; decidedBy: "NPC" }>,
      true as Is<OptionalKeys<SteppedIn>, "subject" | "talk">,
    ];
    expect(pins.every((p) => p)).toBe(true);
  });
});
