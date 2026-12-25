/**
 * A man's loyalty bond to his team, as the weekly mood step reads it (ADR-102 §5), for the day steps that weigh it
 * between readings (ADR-105 §3: camp's stances, trade requests, rehab plans).
 */
import type { PlayerState } from "@ff/contracts";
import { readSheet } from "../players/sheet.js";
import type { Book } from "./book.js";
import type { PersonalityMemory } from "./memory.js";
import { loyaltyScore } from "./needs.js";
import { WEEKLY_MOOD } from "./rates.js";
import { stageWeight } from "./stage.js";

/**
 * The weeks left of the fade after a head coach he played under on this team left: the weekly step's, or the whole
 * fade when he has gone since its last reading. `coach` is the team's head coach now, by id.
 */
export function lostCoachWeeks(memory: PersonalityMemory, id: string, team: string, coach: string | undefined): number {
  const tie = memory.ties[id];
  if (!tie || tie.team !== team) return 0;
  return tie.coach !== undefined && tie.coach !== coach ? WEEKLY_MOOD.loyalty.lostWeeks : tie.lost;
}

/** His seasons with his team before this one: by the contracts book, or without it his credited seasons. */
export function seasonsHere(p: PlayerState, book: Book | undefined, season: number): number {
  return book ? Math.max(0, season - (book.since.get(String(p.bio.id)) ?? season)) : (p.bio.creditedSeasons ?? 0);
}

/** His loyalty bond: the weekly loyalty score × his sheet's and his career stage's weight on it. */
export function loyaltyBond(p: PlayerState, book: Book | undefined, season: number, lost: number): number {
  return loyaltyScore(seasonsHere(p, book, season), lost) * (readSheet(p, true).needs.loyalty ?? 1) * stageWeight("loyalty", p.bio.age);
}
