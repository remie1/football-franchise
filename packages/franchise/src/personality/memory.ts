/**
 * ADR-102 step 3: what the weekly mood step remembers between weeks beside each man's mood
 * (`condition.morale`), kept in the steps' memory (`PlayerMemory.personality`), which a save keeps, so a
 * stopped and carried-on or saved and loaded season gives the same moods and rooms. Plain data, keyed by
 * id strings. Present only when the step runs (the switch on), so a save without it is unchanged.
 */
import type { CalendarStamp, NeedId, OffFieldKind, PlayerStance, PositionGroup } from "@ff/contracts";

/** A coach's seat whose acceptance a unit reads (§6.3). */
export type AcceptanceSeat = "HEAD_COACH" | "OC" | "DC" | "STC";

/** ADR-105 §3 (its build step 2): one man's live stance, kept until it ends. */
export interface StanceMemory {
  /** The team he took it against (his team that day), by id. */
  team: string;
  stance: PlayerStance;
  /** The need behind it (B1's `cause`). */
  cause: NeedId;
  public: boolean;
  /** The day he took it. */
  since: CalendarStamp;
  /** The weeks it has stood, each answered by his team at the week's end. */
  weeks: number;
  /** The fines he has paid for it so far, dollars (a camp holdout's: ADR-105 §4). */
  fines: number;
  /** He holds out on a tag (a franchise or transition tag's deal): no fines, and no extension until the season is over. */
  tagged?: true;
  /** His deal is a rookie deal (its fines are a rookie deal's). */
  rookieDeal?: true;
  /**
   * His leverage the day he took a camp stance (`CAMP_STANCE.take`), 0 to 1: a holdout is off the depth chart, so
   * whether he starts can no longer be read off it. His team weighs it when it may shop him, and he when he may go on
   * into the season (absent: another stance's, read as 1).
   */
  leverage?: number;
  /** His team's standing answer once it has given one: it shops him, or (a trade request's) it refused, and may shop him later. */
  answer?: "SHOP" | "REFUSE";
  /**
   * ADR-105 §4.1: a holdout who went on into the season (absent: a stance in camp). Read off his deal the day he went
   * on, dollars: `weekPay`, the week's base salary each week away costs him; `bonus`, the year's bonus money his team
   * may take part of back; `pay`, his pay a year. And `missed`, the season's weeks he has missed so far.
   */
  season?: { weekPay: number; bonus: number; pay: number; missed: number };
}

export interface PersonalityMemory {
  /** Each man's weekly moves since his last `MORALE_CHANGED` of the step, by player id (absent = 0). */
  unreported: Record<string, number>;
  /** Each man's role churn: moves of his spot, halving each week, by player id (absent = 0). */
  churn: Record<string, number>;
  /**
   * Each team's last reading, by team id, with how many leaders it read (§6.2: reach `ROOM.leader` or
   * more) and how many of them were soured (mood below `ROOM.soured.below`) as it read them, which the
   * many-season check reads for §11's lost rooms (step 6). Readings kept before step 6 have neither.
   */
  rooms: Record<string, { room: number; groups: Partial<Record<PositionGroup, number>>; leaders?: number; soured?: number }>;
  /**
   * Each man's team and head coach when last read, and the weeks left of the fade after a head coach he
   * played under left (§5's loyalty), by player id.
   */
  ties: Record<string, { team: string; coach?: string; lost: number }>;
  /** Each team's acceptance of the coach in each seat (-100 turned to 100 accepted), by team id then seat. */
  acceptance: Record<string, Partial<Record<AcceptanceSeat, { coach: string; value: number }>>>;
  /** Each coach's edge (1 to 99), drawn the first week the step reads him, by staff id. */
  edge: Record<string, number>;
  /**
   * ADR-105 §9 (its build step 1): present when moods move out of the season too
   * (`personalitySteps({ offseason: true })`), so a save carries on under the same rule. Absent: today's.
   */
  offseason?: true;
  /**
   * ADR-105 §4 (its build step 2): present when the players take camp stances
   * (`personalitySteps({ holdouts: true })`), so a save carries on under the same rule. Absent: today's.
   */
  holdouts?: true;
  /** ADR-105 §3: each man's live stance, by player id (absent or empty = none). */
  stances?: Record<string, StanceMemory>;
  /**
   * ADR-105 §4 (step 9): the men their own teams would give a new deal or a raise, by player id, as the league year reads
   * them on camp's reporting day for that day's stances (`cap/leagueYear.ts` `campWants`), which take it off. Only there
   * during that day.
   */
  wanted?: string[];
  /**
   * ADR-105 §4: the seasons each man lost toward free agency by staying away from camp on its reporting day,
   * by player id (absent = none). The league year takes them off his credited seasons when it reads his
   * tender status (exclusive rights, restricted, unrestricted); his credited seasons still set his minimum pay.
   */
  accruedLost?: Record<string, number>;
  /**
   * ADR-105 §5 (its build step 3): present when the players ask for trades (`personalitySteps({ requests: true })`),
   * so a save carries on under the same rule. Absent: today's.
   */
  tradeRequests?: true;
  /** ADR-105 §5: each man's live trade request, by player id (absent or empty = none). */
  requests?: Record<string, RequestMemory>;
  /**
   * ADR-105 §5: each man's recent grievance against his team and his readings below the line, kept each week the
   * weekly step reads him while trade requests are on, by player id (absent = none).
   */
  grudges?: Record<string, GrudgeMemory>;
  /**
   * ADR-105 §5: a head coach's promise of playing time after a talk that worked: points on his view of the man in
   * the depth chart, by player id, while he stays with that team, until the season's end.
   */
  promises?: Record<string, { team: string; points: number }>;
  /**
   * ADR-105 §6 (its build step 4): present when the men hurt four weeks or more weigh whose rehab plan they follow
   * (`personalitySteps({ rehab: true })`), so a save carries on under the same rule. Absent: today's.
   */
  rehabPlans?: true;
  /** ADR-105 §6: each hurt man's plan when it is not his team's doctors' own, by player id (absent or empty = none). */
  rehab?: Record<string, RehabMemory>;
  /**
   * ADR-105 §6: the men who had a rehab rift, by player id, with the team it was with and the season (the decision
   * season) it began in; `public` once the league knew. That team reads him lower for `REHAB.read.seasons` seasons more.
   */
  rifts?: Record<string, RiftMemory>;
  /**
   * ADR-105 §7 (its build step 5): present when football identity and mood weigh in who retires, and men are heard
   * thinking about it (`personalitySteps({ retirement: true })`), so a save carries on under the same rule. Absent:
   * today's.
   */
  retirementWatch?: true;
  /** ADR-105 §10.2: the president's hand runs in this league (`staff/handStep.ts`), so a walk carried on from a save goes on with it. Absent: it never ran. */
  presidentsHand?: true;
  /**
   * ADR-105 §10.2: the men a president has said are not for trade, having stopped a deal that sent one away, by player id,
   * with the team. His word stands there until the next camp opens (absent or empty: none).
   */
  kept?: Record<string, string>;
  /** ADR-105 §7: each man heard thinking about retiring, by player id, until he decides (absent or empty = none). */
  watches?: Record<string, WatchMemory>;
  /** ADR-105 §7: the men their team talked round, by player id: camp is lighter for them on that team. */
  rest?: Record<string, { team: string }>;
  /**
   * ADR-105 §8 (its build step 6): the public stances the league remembers, by player id, each with the league year it
   * came in. Present (empty with none) when the GMs weigh the league's men by their tolerances
   * (`personalitySteps({ tolerances })`), so a save carries on under the same rule. Absent: today's.
   */
  publicStances?: Record<string, readonly PublicStance[]>;
  /**
   * ADR-105 §10.1 (its build step 7): each team's two units against their coordinators, by team id then seat, kept by the
   * weekly step. Present (empty at first) when the players may go to their head coach about a coordinator
   * (`personalitySteps({ complaints: true })`), so a save carries on under the same rule. Absent: today's.
   */
  units?: Record<string, Partial<Record<"OC" | "DC", UnitMemory>>>;
  /**
   * ADR-105 §11 (its build step 10): present when off-field marks are rolled (`personalitySteps({ offField: true })`), so a
   * save carries on under the same rule. Absent: today's.
   */
  offField?: true;
  /** ADR-105 §11: the marks the league remembers, by player id, oldest first (absent = none). */
  marks?: Record<string, readonly OffFieldMark[]>;
  /** ADR-105 §11: the matters with the law the league has yet to rule on, by player id: the games it will take, and the weeks until it does. */
  rulings?: Record<string, { readonly games: number; weeks: number }>;
  /** ADR-105 §11: the men suspended now, by player id, until their games are served (absent or empty = none). */
  suspended?: Record<string, SuspensionMemory>;
}

/** ADR-105 §11: one off-field mark, as the league remembers it. */
export interface OffFieldMark {
  readonly kind: OffFieldKind;
  /** The league year it came out in. */
  readonly season: number;
  /** How grave it is, 0 to 1: what the public and the other teams hold against him. */
  readonly grave: number;
}

/** ADR-105 §11: one man's suspension. */
export interface SuspensionMemory {
  readonly kind: OffFieldKind;
  readonly by: "LEAGUE" | "TEAM";
  /** The games he still owes, from `from` on. */
  owes: number;
  /** The games he has served before `from` (a suspension carried over from last season). */
  served: number;
  /** The day his games started counting this season (absent: the season has yet to start for him). */
  from?: CalendarStamp;
}

/** ADR-105 §10.1: one unit against its coordinator, this season. */
export interface UnitMemory {
  /** The coordinator, by staff id, and the season: a new man, or a new season, starts over. */
  readonly coach: string;
  readonly season: number;
  /** The weekly readings in a row its acceptance of him has sat at `COMPLAINT.line` or below. */
  readonly low: number;
  /** Its leaders whose own moods have soured, by id, as last read. */
  readonly leaders: readonly string[];
  /** The week the head coach last answered them about him (absent: they have not gone this season). */
  readonly answered?: number;
}

/** ADR-105 §8: a stance the league heard of, which other teams read a man's character by (`LEAGUE_CHARACTER.stances`). */
export interface PublicStance {
  readonly stance: "HOLDOUT" | "TRADE_REQUEST" | "OWN_REHAB";
  readonly season: number;
}

/** ADR-105 §7: one man heard thinking about retiring (the stance `RETIREMENT_WATCH`). */
export interface WatchMemory {
  /** His team the day it was heard, by id: the one that answers him. */
  team: string;
  /** His team's answer: it sat down with him and offered him rest, or it plans for his exit. */
  answer: "TALK" | "WAIT";
  /** What his team's talk takes off his log-odds of stopping (absent: no talk). */
  stays?: number;
}

/** ADR-105 §6: a rehab rift, as his team remembers it. */
export interface RiftMemory {
  team: string;
  season: number;
  public?: true;
}

/** ADR-105 §6: one hurt man's rehab plan: shared with his team's doctors, or his own (the stance `OWN_REHAB`). */
export interface RehabMemory {
  /** The team he was hurt on, by id. */
  team: string;
  plan: "SHARED" | "OWN";
  /** The day he was hurt (his injury's `since`), which tells this injury from a later one. */
  since: CalendarStamp;
  /** The week's ends it has stood. */
  weeks: number;
  /** His own way: the head coach's answer. */
  answer?: "AGREE_PLAN" | "INSIST";
  /** His own way: the league knows. */
  public?: true;
  /** A rift's fines so far, dollars. */
  fines?: number;
  /** A rift his second doctor's advice stands behind, so his team cannot fine him. */
  backed?: true;
  /** He was one of his position's starters the day he was hurt: in a rift his voice in the room is a starter's still. */
  starter?: true;
  /** The weeks his plan takes past the team's date are drawn, once, a week before it, and on his injury. */
  late?: true;
}

/** ADR-105 §5: one man's recent grievance against his team, which a trade request reads. */
export interface GrudgeMemory {
  /** The team he holds it against: a man who changes teams starts over. */
  team: string;
  /** His recent grievance by need: each need's negative part of his week, over `TRADE_REQUEST.keep` of last week's. */
  by: Partial<Record<NeedId, number>>;
  /** The weekly readings in a row his mood has sat below `TRADE_REQUEST.line` (0 once it rises above). */
  low: number;
  /** The reading (`low`) at which he last weighed asking, so he weighs once a reading (absent: not since `low` began). */
  weighed?: number;
}

/** ADR-105 §5: one man's live trade request: a stance, with his team's answer so far. */
export interface RequestMemory extends StanceMemory {
  /** His head coach has talked with him (once a request; not a standing answer). */
  talked?: true;
}

export function emptyPersonalityMemory(): PersonalityMemory {
  return { unreported: {}, churn: {}, rooms: {}, ties: {}, acceptance: {}, edge: {} };
}
