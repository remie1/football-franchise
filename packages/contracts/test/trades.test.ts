import { describe, it, expect } from "vitest";
import {
  DEFAULT_LEAGUE_RULES, SAVE_FORMAT_VERSION, playerId, teamId, tradeId,
  type FranchiseEvent, type MedicalFinding, type PendingPhysical, type PlayerContract,
  type SaveFile, type TradePiece, type TradeTalk, type TradeTalkEndReason,
} from "../src/index.js";

// ADR-095 X1-X4: trade shapes are plain data and survive a save round-trip unchanged.
const at = { season: 2026, phase: "REGULAR_SEASON" as const, week: 9, day: 3 };
const T1 = teamId("T1"), T2 = teamId("T2");
const talk = tradeId("TR-2026-1");

const pieces: TradePiece[] = [
  { kind: "PLAYER", player: playerId("P1"), from: T1, to: T2 },
  {
    kind: "PICK", draft: 2027, round: 3, originalTeam: T2, pickKind: "REGULAR", from: T2, to: T1,
    condition: { text: "becomes a 2nd if he plays half the snaps", rule: { kind: "PLAYING_TIME", player: playerId("P1"), season: 2026, snapShare: 0.5, round: 2 } },
  },
];

const open: TradeTalk = {
  id: talk, teams: [T2, T1], openedBy: T2, openedAt: at, direction: "BUYING_PLAYER",
  about: [pieces[0]!], stage: "OFFER",
  offer: { by: T2, pieces, reasons: ["HELP_NOW", "SALARY"] }, rounds: 1, lastAt: at,
};
const physical: PendingPhysical = { talk, player: playerId("P1"), examiningTeam: T2, agreedAt: at, dueBy: { ...at, day: 7 } };
const finding: MedicalFinding = { player: playerId("P1"), examiningTeam: T2, at, result: "CONCERN", gamesLess: 2, leaked: false };

describe("trade shapes (ADR-095 X1-X4)", () => {
  it("X4: a SaveFile with trades in progress round-trips through JSON unchanged; absent stays absent", () => {
    const save: SaveFile = {
      formatVersion: SAVE_FORMAT_VERSION, createdBy: "test", registrySchemaVersion: 1,
      worldSeed: "w", calendar: at, leagueRules: DEFAULT_LEAGUE_RULES,
      world: {
        teams: [], players: [], staff: [], contracts: [], perceptions: [],
        league: { conferences: [], divisions: [] }, season: null, narrativeState: null, fashion: null,
        trades: { talks: [open], physicals: [physical], findings: [finding] },
      },
      history: { seasons: [], transactions: [] },
    };
    expect(JSON.parse(JSON.stringify(save))).toEqual(save);
    const { trades: _, ...older } = save.world;
    expect(JSON.parse(JSON.stringify({ ...save, world: older })).world.trades).toBeUndefined();
  });

  it("X1: every step of a talk is an event, and TRADE_EXECUTED still takes its old payload", () => {
    const events: FranchiseEvent[] = [
      { type: "TRADE_CALL", payload: { talk, from: T2, to: T1, direction: "BUYING_PLAYER", about: [pieces[0]!] } },
      { type: "TRADE_OFFER", payload: { talk, by: T2, pieces, reasons: ["HELP_NOW"], counter: false } },
      { type: "TRADE_AGREED", payload: { talk, pieces } },
      { type: "TRADE_PHYSICAL", payload: { talk, player: playerId("P1"), examiningTeam: T2, result: "CONCERN" } },
      { type: "TRADE_ADJUSTED", payload: { talk, by: T2, pieces } },
      { type: "TRADE_VOIDED", payload: { talk, by: T2, reason: "PHYSICAL_CONCERN", pretext: true } },
      { type: "TRADE_EXECUTED", payload: { teams: [T1, T2], talk, pieces, capMoves: [{ team: T1, season: 2026, change: -4_000_000 }] } },
      { type: "TRADE_EXECUTED", payload: { teams: [T1, T2] } },
    ];
    expect(JSON.parse(JSON.stringify(events))).toEqual(events);
  });

  it("X5: the draft buzz names prospects with their projected range and the teams seen to need a position", () => {
    const buzz: FranchiseEvent = {
      type: "DRAFT_BUZZ",
      payload: { draft: 2027, prospects: [{ player: playerId("D1"), position: "QB", from: 1, to: 5 }], needs: [{ team: T1, positions: ["QB", "LT"] }] },
    };
    expect(JSON.parse(JSON.stringify(buzz))).toEqual(buzz);
  });

  it("X6: an ended talk says who ended it, why and when, and the news is told the same end", () => {
    const lowball: TradeTalk = {
      id: talk, teams: [T1, T2], openedBy: T1, openedAt: at, direction: "BUYING_PLAYER", about: pieces.slice(0, 1),
      stage: "ENDED", rounds: 1, lastAt: at, ended: { by: T2, reason: "LOWBALL", at },
    };
    expect(JSON.parse(JSON.stringify(lowball))).toEqual(lowball);
    // Neither side ended it: the window closed or an offer lapsed.
    const lapsed: TradeTalk = { ...lowball, ended: { reason: "EXPIRED", at } };
    expect(JSON.parse(JSON.stringify(lapsed)).ended.by).toBeUndefined();
    const reasons: TradeTalkEndReason[] = ["NO_DEAL", "LOWBALL", "EXPIRED", "WINDOW_CLOSED", "VETOED", "VOIDED"];
    const told: FranchiseEvent[] = reasons.map((reason) => ({ type: "TRADE_TALKS_ENDED", payload: { talk, teams: [T1, T2], reason, ...(reason === "LOWBALL" ? { by: T2 } : {}) } }));
    expect(JSON.parse(JSON.stringify(told))).toEqual(told);
    // An open talk has no end; older saves' talks load as they were.
    const { ended: _e, ...open } = lowball;
    expect({ ...open, stage: "OFFER" as const }.stage).toBe("OFFER");
    expect((open as TradeTalk).ended).toBeUndefined();
  });

  it("X3: a contract may carry a no-trade clause; absent means none", () => {
    const c: PlayerContract = { player: playerId("P1"), team: T1, years: [], signedAt: at, noTradeClause: true };
    expect(JSON.parse(JSON.stringify(c)).noTradeClause).toBe(true);
    const { noTradeClause: _, ...plain } = c;
    expect((plain as PlayerContract).noTradeClause).toBeUndefined();
  });
});
