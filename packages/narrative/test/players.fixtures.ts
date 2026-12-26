/**
 * Made-up men and moves for the players' storylines' tests (ADR-100 step 3), and a paper that reads them week by week.
 */
import type {
  CalendarPhase, CalendarStamp, ContractKind, DepthChartSituation, FranchiseEvent, GameResult, PlayerId, Position,
  StaffId, StaffRole, StorylineState, TeamId, TradePiece,
} from "@ff/contracts";
import { createPlayerBook, type PlayerCard } from "../src/news/players.js";
import { applyResults, type Records } from "../src/news/records.js";
import type { Candidate } from "../src/news/stories.js";
import { createStoryRoom, type WeekContext } from "../src/stories/room.js";
import { ALL, EMPTY, LEAGUE, T, day } from "./fixtures.js";

export const A1 = T.A1!, A2 = T.A2!, A3 = T.A3!, B1 = T.B1!;
export const pid = (s: string) => s as PlayerId;
export const sid = (s: string) => s as StaffId;
export const SEATS = ALL.flatMap((team) => [
  { id: sid(`H-${String(team)}`), team, role: "HEAD_COACH" as StaffRole },
  { id: sid(`G-${String(team)}`), team, role: "GM" as StaffRole },
]);

/** A well-known starter of A1's (10% of the cap, nine seasons in, drafted long ago), and what a test changes. */
export const man = (id: string, over: Partial<PlayerCard> = {}): PlayerCard => ({
  id: pid(id), name: `Dale ${id}`, position: "WR", age: 27, seasons: 6, draft: { round: 2, pick: 40, year: 2021 }, team: A1, starter: true, pay: 0.1, ...over,
});
export const without = (c: PlayerCard, ...keys: (keyof PlayerCard)[]): PlayerCard => Object.fromEntries(Object.entries(c).filter(([k]) => !keys.includes(k as keyof PlayerCard))) as unknown as PlayerCard;

export const on = (phase: CalendarPhase, week = 1, d = 7, season = 2027): CalendarStamp => ({ season, phase, week, day: d });
export const enter = (phase: CalendarPhase): FranchiseEvent => ({ type: "CALENDAR_PHASE_ENTERED", payload: { phase } });
export const signed = (id: string, team: TeamId, more: { kind?: ContractKind; years?: number; value?: number } = {}): FranchiseEvent => ({ type: "CONTRACT_SIGNED", payload: { player: pid(id), team, kind: "VETERAN", years: 2, value: 40_000_000, ...more } });
export const released = (id: string, team: TeamId): FranchiseEvent => ({ type: "PLAYER_RELEASED", payload: { player: pid(id), team, postJune1: false } });
export const expired = (id: string, team: TeamId): FranchiseEvent => ({ type: "CONTRACT_EXPIRED", payload: { player: pid(id), team } });
export const retired = (id: string, team?: TeamId): FranchiseEvent => ({ type: "PLAYER_RETIRED", payload: { player: pid(id), timing: "IMMEDIATE", reason: "OWN_CHOICE", ...(team === undefined ? {} : { team }) } });
export const hurt = (id: string, weeks: number): FranchiseEvent => ({ type: "INJURY_OCCURRED", payload: { player: pid(id), kind: "KNEE_ACL", weeks, setting: "GAME", band: "MAJOR" } as never });
export const chart = (team: TeamId, situation: DepthChartSituation, up?: string, down?: string, position: Position = "WR"): FranchiseEvent => ({ type: "DEPTH_CHART_CHANGED", payload: { team, position, situation, authority: "COACH", decidedBy: "NPC", ...(up === undefined ? {} : { up: pid(up) }), ...(down === undefined ? {} : { down: pid(down) }) } as never });
export const traded = (from: TeamId, to: TeamId, ...ids: string[]): FranchiseEvent => ({ type: "TRADE_EXECUTED", payload: { teams: [from, to], pieces: ids.map((id): TradePiece => ({ kind: "PLAYER", player: pid(id), from, to }) as TradePiece) } });
export const cap = (season: number, size = 300_000_000): FranchiseEvent => ({ type: "CAP_SET", payload: { season, cap: size } });
export const battle = (team: TeamId, had: string, wants: string, position: Position = "WR"): FranchiseEvent => ({ type: "POSITION_BATTLE_DECLARED", payload: { team, position, players: [pid(had), pid(wants)], authority: "COACH", decidedBy: "NPC" } });
export const named = (team: TeamId, starter: string, position: Position = "WR"): FranchiseEvent => ({ type: "POSITION_BATTLE_ENDED", payload: { team, position, starter: pid(starter), authority: "COACH", decidedBy: "NPC" } });
export const fired = (id: string, team: TeamId): FranchiseEvent => ({ type: "STAFF_DEPARTED", payload: { staff: sid(id), team, reason: "FIRED" } });
export const hired = (id: string, team: TeamId, role: StaffRole = "HEAD_COACH"): FranchiseEvent => ({ type: "STAFF_HIRED", payload: { staff: sid(id), team, role } });

export type Change = Extract<FranchiseEvent, { type: "STORYLINE_CHANGED" }>;

/** A room and its book, driven week by week as the desk drives them: the room reads each event before the book. */
export function paper(cards: PlayerCard[], more: { focus?: TeamId; storylines?: StorylineState[] } = {}) {
  const book = createPlayerBook(cards, 2027);
  const room = createStoryRoom({ league: LEAGUE, seats: SEATS, players: book, ...more });
  const changes: Change[] = [];
  const told: Candidate[] = [];
  let records: Records = EMPTY;
  return {
    book, room, changes, told,
    week(at: CalendarStamp, events: FranchiseEvent[], context: WeekContext = {}, results: GameResult[] = []) {
      for (const r of results) { const e: FranchiseEvent = { type: "GAME_COMPLETED", payload: { result: r, kind: "REGULAR" } }; room.take(e, at); book.take(e, at); }
      for (const e of events) { room.take(e, at); book.take(e, at); }
      if (at.phase === "REGULAR_SEASON") records = applyResults(records, results);
      const out = room.close(at, records, { weeksLeft: 17, ...context });
      changes.push(...out.changes);
      told.push(...out.headlines);
      return out;
    },
    /** Each change of a man's storyline of a kind, in order: its stage or its ending. */
    story: (template: string, id?: string) => changes.filter((c) => c.payload.storyline.template === template && (id === undefined || c.payload.storyline.cast.players[0] === pid(id)))
      .map((c) => c.payload.storyline.ended?.outcome ?? c.payload.storyline.stage),
    lines: () => told.map((c) => `${c.kind}.${c.flavor ?? ""}`),
  };
}
