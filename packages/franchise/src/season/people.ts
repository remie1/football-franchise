/**
 * The league's people, carried through the year (ADR-086 §2), and the day steps that change them.
 *
 * `runSeason` walks the calendar day by day when it has day steps. Each step gets one look at every
 * day, after that day's games and before the clock moves on, and decides for itself whether it has
 * anything to do: the draft runs on its day, cut-down day on its day, the aging thread's growth on
 * each week's last day (ADR-087). Steps run in the order given. Same people, day and seed → the
 * same result, or a season is not reproducible.
 */
import type {
  CalendarStamp, DeadMoneyCharge, DraftClass, DraftPick, FranchiseEvent, GameResult, LeagueRules, PlayerContract,
  PlayerId, PlayerState, RelationshipView, ScheduledGame, SeasonState, StaffState, Team, TeamId,
} from "@ff/contracts";
import type { PlayerMemory } from "../players/types.js";
import type { StaffWorld } from "../staff/world.js";
import type { StaffMeeting } from "@ff/contracts";
import type { TradeBook } from "../trades/book.js";

export interface LeaguePeople {
  teams: Team[];
  players: PlayerState[];
  /** Every pick of every future draft someone holds; a team's untraded picks may be left out. */
  picks: DraftPick[];
  classes: DraftClass[];
  /**
   * ADR-086 §14 (contracts H1): the men of classes made ahead and not yet announced. They are in no
   * scan of `players` until their class is announced on OFF_DRAFT week 1 day 1. Absent = none held.
   */
  heldProspects?: PlayerState[];
  /** Players on no team who can still be signed. */
  freeAgents: PlayerId[];
  /** The coaching staff, for steps that read it (ADR-087's growth reads coordinators). */
  staff?: StaffState[];
  /**
   * ADR-084 step 1: the whole coaching world (staffs, pool, contracts) and every staff's views, for
   * the staff's steps (`staffSteps`), which keep `staff` equal to `coaching.world.staff`. Saved as the
   * save's `staff`. Absent = the coaches never change.
   */
  coaching?: { world: StaffWorld; relationships?: RelationshipView[] };
  /** Waiver priority, first claim first: the last draft's first-round order (ADR-086 §8). */
  waiverOrder?: TeamId[];
  /**
   * Player contracts (ADR-085). The draft signs every pick and undrafted rookie here, cut-down day
   * ends the deals of players it lets go and signs practice squads. Absent: a league without the money side.
   */
  contracts?: PlayerContract[];
  /** Dead money from cut-down day's releases (ADR-085 K3). */
  deadMoney?: DeadMoneyCharge[];
  /**
   * Free-agent signings with a new team (ADR-085's market adds them), kept for the compensatory
   * formula (ADR-086 §5) and saved as `world.draft.freeAgentMoves`. The compensatory step reads the
   * league year just ended and drops older ones.
   */
  freeAgentMoves?: { player: PlayerId; from: TeamId; to: TeamId; apy: number; signedAt: CalendarStamp }[];
  /**
   * Unused cap room each team carried into a league year (ADR-085, Q1 b: the real carryover rule).
   * Set at the new league year from the room left at the end of the last. Absent = none. Saves do
   * not hold it yet.
   */
  capCarryover?: { team: TeamId; season: number; amount: number }[];
  /**
   * ADR-085 step 14, free agency's "offers" prices (`LeagueYearConfig.marketPrices`): the ask each
   * unsigned man carries into his next market day of the league year `season`, when no team met it and
   * the most a team that wanted him would pay was less. Absent = none (and always absent with today's
   * calendar prices). Saves do not hold it yet.
   */
  freeAgentAsks?: { player: PlayerId; season: number; ask: number }[];
  /**
   * ADR-087: what the players' steps remember between days (past injuries, recent grades, position
   * battles, when each free agent became unsigned). Saved as S1's `depthMemory`. Absent = nothing yet.
   */
  playerMemory?: PlayerMemory;
  /** ADR-081: each team's last end-of-season meeting (saved as `world.meetings`). Absent = none held yet. */
  meetings?: StaffMeeting[];
  /**
   * ADR-095 step 6a: the talks with the user's team that last beyond a day (open ones, and ended or done
   * ones for eight weeks, which is how each GM remembers the user), its pending physicals and the
   * strength staffs' findings (saved as X4's `world.trades`). Absent = none.
   */
  trades?: TradeBook;
}

export interface DayStepContext {
  day: CalendarStamp;
  season: number;
  seed: string;
  rules: LeagueRules;
  state: SeasonState;
  /** The games played on this day, with whatever the resolver handed back beside the score. */
  games: readonly { game: ScheduledGame; result: GameResult; extras?: unknown }[];
  /** The people as this day's steps found them, before the first step ran (ADR-094 §10 reads who left today). */
  dayStart?: LeaguePeople;
  /** What the steps before this one emitted today. */
  earlier?: readonly FranchiseEvent[];
}

export interface DayStep {
  id: string;
  /** Undefined = nothing to do today. */
  run(people: LeaguePeople, ctx: DayStepContext): { people: LeaguePeople; events: FranchiseEvent[] } | undefined;
}

/** True on the given phase/week/day of any season. */
export function isDay(day: CalendarStamp, at: { phase: string; week: number; day: number }): boolean {
  return day.phase === at.phase && day.week === at.week && day.day === at.day;
}
