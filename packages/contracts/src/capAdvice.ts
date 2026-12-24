/**
 * ADR-103: the GM's cap advice to the coach. Franchise counts the books and words the warnings; these
 * are the shapes the game shows. The money is exact (the owner's 2a). Nothing in the sim reads them.
 */
import type { CalendarStamp } from "./calendar.js";
import type { PlayerId, StaffId, TeamId } from "./ids.js";

/**
 * C3: the money moments the GM briefs the coach at, each a week before its window: the season's end (the
 * offseason opens), re-signing (the tag deadline), free agency (the new league year), the draft, cut-down
 * day, the trade deadline. Franchise sets the days.
 */
export type CapMoment = "SEASON_END" | "RESIGNING" | "FREE_AGENCY" | "DRAFT" | "CUTDOWN" | "TRADE_DEADLINE";

/** C3: one league year of a team's books, dollars, as the GM counts them. */
export interface CapSeasonBooks {
  season: number;
  /** The league's cap, with the room carried over into it. */
  cap: number;
  /** Deals' cap numbers counted: the top 51 until the first game and every season ahead, every deal from it. */
  pay: number;
  dead: number;
  /** Men under contract that season. */
  men: number;
  /** Each place short of a full roster (51; the roster limit in the season) at a rookie's minimum. */
  fill: number;
  /** Room kept for a draft class still to come. */
  draftClass: number;
  /** `cap - pay - dead`. */
  room: number;
  /** `room - fill - draftClass`: the room after a full roster and the draft class. */
  effective: number;
  /** What the routine restructures could free that season. */
  fixable: number;
}

/**
 * C3: how firm a warning is: information (`NOTE`); a problem routine moves fix (`CAUTION`); one a move
 * would need the coach's second confirm for (`CONFIRM`, the owner's 1a).
 */
export type CapWarningLevel = "NOTE" | "CAUTION" | "CONFIRM";

/**
 * C3: one warning. `kind` is franchise's own short name ("OVER_CAP", "FUTURE_CAP", "CUSHION" and the
 * rest), so a new kind needs no contracts edit.
 */
export interface CapWarning {
  kind: string;
  level: CapWarningLevel;
  season?: number;
  /** Its size, dollars. */
  amount: number;
  /** What it is weighed against, dollars (the routine fixes, the cushion). */
  against?: number;
}

/** C3: the GM's cap briefing to the coach at a money moment. */
export interface CapBriefing {
  team: TeamId;
  /** The GM speaking. */
  gm: StaffId;
  moment: CapMoment;
  at: CalendarStamp;
  /** Five league years, the first the one the coach's moves count in now. */
  books: CapSeasonBooks[];
  /** Second confirms first, then cautions, then notes; by season within each. */
  warnings: CapWarning[];
  /** The routine restructures of the books' first season, biggest base first: what each frees (they sum to its `fixable`). */
  restructures: { player: PlayerId; frees: number }[];
}
