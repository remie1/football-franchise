/**
 * ADR-102 §3: a man's needs shift with his career stage (Spec #14 decision 2), at read time, never in the
 * stored weights, by one shared curve: young men (25 and under) weigh playing time and role clarity up,
 * men in their prime (26 to 30) money, influence and production, veterans (31 and over) winning, the
 * championship window and stability (loyalty).
 *
 * Contract talks' age reweighting (`needWeights`) is this curve's first reader, with the numbers it had
 * before the curve existed; the weekly mood step (`personality/steps.ts`) is its second. CHOSEN
 * (provenance NONE). No position rule (Spec #14 §1.1).
 */
import type { NeedId } from "@ff/contracts";

export type CareerStage = "young" | "prime" | "veteran";

/** The last age of each stage before the veterans'. */
export const STAGE_AGES = { young: 25, prime: 30 } as const;

/** Each stage's weights on the needs it weighs up; every other need weighs 1. */
export const STAGE_WEIGHTS: Readonly<Record<CareerStage, Readonly<Partial<Record<NeedId, number>>>>> = {
  young: { playingTime: 1.5, roleClarity: 1.5 },
  prime: { money: 1.3, influence: 1.3, production: 1.3 },
  veteran: { winning: 1.5, championshipWindow: 1.5, loyalty: 1.2 },
};

export function careerStage(age: number): CareerStage {
  return age <= STAGE_AGES.young ? "young" : age <= STAGE_AGES.prime ? "prime" : "veteran";
}

/** How much his stage weighs `need` at `age` (1 for a need his stage does not weigh up). */
export function stageWeight(need: NeedId, age: number): number {
  return STAGE_WEIGHTS[careerStage(age)][need] ?? 1;
}
