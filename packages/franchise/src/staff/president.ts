/**
 * ADR-102 §4.3 and §8 (build step 5): the president's three traits, and what two of them do.
 *
 * Each president rolls `patience`, `handsOn` and `playersVoice` (P2) on his own fork the first day the
 * switch runs (`holdPresidentTraits`, the league's start for a new league) and keeps them for life: in v1
 * a president is never hired, fired, retired or aged. Real owners are not copied (Iron Rule 6), so the
 * stand-in league's presidents roll theirs too.
 *
 * - **Patience** scales his chance of firing his head coach or his GM, in the offseason and in season,
 *   against what he expected: an impatient president fires sooner, a patient one later. The scale is 1 at
 *   50 and moves `PATIENCE.span` for every 50 points, so across the league it averages 1 and the season's
 *   total firings hold (the staff check, ADR-102 §11).
 * - **Players' voice** lets the room (the team's last `LOCKER_ROOM_READ`, -100 lost to 100 united) weigh in
 *   his own read of the head coach: a lost room heats the coach, a united one cools him. With a GM sharing
 *   the call (ADR-094 Q8 a), it moves the president's half alone.
 * - **Hands-on** is read by the behaviors note; nothing reads it yet.
 *
 * Patience's span is sized against the COUNTED spread across real franchises of head coach changes
 * (ADR-102 §14, step 5); every other number is CHOSEN. A president without the traits reads 50 on each,
 * which changes nothing.
 */
import { createRng, type StaffState } from "@ff/contracts";
import type { LeaguePeople } from "../season/people.js";
import type { PlayedFor } from "./hand.js";
import { rating } from "./ratings.js";
import { clamp, logistic, normal, type StaffWorld } from "./world.js";

/** The random stream the traits are drawn from, forked by the president's id and the trait. */
export const PRESIDENT_STREAM = "franchise:personality:president";

export const PRESIDENT_TRAITS = ["patience", "handsOn", "playersVoice"] as const;
export type PresidentTrait = (typeof PRESIDENT_TRAITS)[number];

export const PRESIDENT = {
  /** Each trait's draw: about `mean`, `sd` points, held to `min`-`max`. CHOSEN. */
  draw: { mean: 50, sd: 15, min: 1, max: 99 },
  /**
   * His firing chance × (1 + `span` × (50 − patience) / 50), at least `least`: a patience of 20 fires at
   * 1 + 0.6 × span times the chance, one of 80 at 1 − 0.6 × span times. Span sized against the counted spread (§14).
   */
  patience: { span: 1, least: 0.05 },
  /** His own read of the head coach, in log-odds: − `most` × players' voice / 100 × room / 100. CHOSEN. */
  voice: { most: 2 },
} as const;

/** Has he his three traits? */
export const holdsPresidentTraits = (s: StaffState): boolean =>
  PRESIDENT_TRAITS.every((k) => typeof s.attributes[k] === "number");

/** His three traits as the switch first rolls them: each stored one kept, the rest drawn on his own fork. */
export function drawPresidentTraits(president: StaffState, seed: string): Record<PresidentTrait, number> {
  const d = PRESIDENT.draw;
  const base = createRng(seed, PRESIDENT_STREAM).fork(String(president.id));
  const out = {} as Record<PresidentTrait, number>;
  for (const k of PRESIDENT_TRAITS) {
    const stored = president.attributes[k];
    out[k] = typeof stored === "number" ? stored : Math.round(clamp(d.mean + d.sd * normal(base.fork(k)), d.min, d.max));
  }
  return out;
}

/** The staff with every president holding his traits; the same array when all hold them already. */
export function holdPresidentTraitsIn(staff: StaffState[], seed: string): StaffState[] {
  let next: StaffState[] | undefined;
  staff.forEach((s, i) => {
    if (s.role !== "PRESIDENT" || holdsPresidentTraits(s)) return;
    next ??= [...staff];
    next[i] = { ...s, attributes: { ...s.attributes, ...drawPresidentTraits(s, seed) } };
  });
  return next ?? staff;
}

/** A staff world whose presidents hold their traits (the staff check's start). */
export function holdPresidentTraitsWorld(world: StaffWorld, seed: string): StaffWorld {
  const staff = holdPresidentTraitsIn(world.staff, seed);
  return staff === world.staff ? world : { ...world, staff };
}

/** The league's people with every president holding his traits, in `staff` and the coaching world alike. */
export function holdPresidentTraits(people: LeaguePeople, seed: string): LeaguePeople {
  const coaching = people.coaching;
  const world = coaching ? holdPresidentTraitsWorld(coaching.world, seed) : undefined;
  const staff = people.staff === undefined ? undefined
    : coaching && people.staff === coaching.world.staff ? world!.staff : holdPresidentTraitsIn(people.staff, seed);
  if (world === coaching?.world && staff === people.staff) return people;
  return {
    ...people,
    ...(staff === undefined ? {} : { staff }),
    ...(coaching && world ? { coaching: { ...coaching, world } } : {}),
  };
}

/** Patience's scale on a firing chance: 1 at 50, `span` more (less) for every 50 points less (more). */
export function patienceScale(patience: number): number {
  const p = PRESIDENT.patience;
  return Math.max(p.least, 1 + p.span * (50 - patience) / 50);
}

/** A firing chance (or a week's hazard) scaled by this president's patience, at most 1. */
export function patient(p: number, president: StaffState): number {
  return Math.min(1, p * patienceScale(rating(president.attributes, "patience")));
}

/**
 * The president's own chance of firing his head coach with the room weighed in by his players' voice.
 * No reading (`room` undefined), or a chance of 0 (a champion), is left as it is.
 */
export function voiced(p: number, president: StaffState, room: number | undefined): number {
  if (room === undefined || p <= 0 || p >= 1) return p;
  const shift = -PRESIDENT.voice.most * (rating(president.attributes, "playersVoice") / 100) * (clamp(room, -100, 100) / 100);
  return logistic(Math.log(p / (1 - p)) + shift);
}

/** Each team's last locker-room reading (ADR-102 P3), by team id, as the weekly personality step keeps it. */
export function roomsOf(people: LeaguePeople): ReadonlyMap<string, number> {
  const rooms = people.playerMemory?.personality?.rooms ?? {};
  return new Map(Object.entries(rooms).map(([team, r]) => [team, r.room]));
}

export type PresidentInput = {
  /** Each team's last locker-room reading by team id (`roomsOf`); absent or a team left out: no reading. */
  rooms?: ReadonlyMap<string, number>;
  /** ADR-105 §10.2: he may step in himself (`hand.ts`), here to put his own man in as interim head coach. Absent: he never does. */
  hand?: { readonly playedFor?: PlayedFor };
};

