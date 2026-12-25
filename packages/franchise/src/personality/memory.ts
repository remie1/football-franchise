/**
 * ADR-102 step 3: what the weekly mood step remembers between weeks beside each man's mood
 * (`condition.morale`), kept in the steps' memory (`PlayerMemory.personality`), which a save keeps, so a
 * stopped and carried-on or saved and loaded season gives the same moods and rooms. Plain data, keyed by
 * id strings. Present only when the step runs (the switch on), so a save without it is unchanged.
 */
import type { PositionGroup } from "@ff/contracts";

/** A coach's seat whose acceptance a unit reads (§6.3). */
export type AcceptanceSeat = "HEAD_COACH" | "OC" | "DC" | "STC";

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
}

export function emptyPersonalityMemory(): PersonalityMemory {
  return { unreported: {}, churn: {}, rooms: {}, ties: {}, acceptance: {}, edge: {} };
}
