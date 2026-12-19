/**
 * ADR-102 §6: the locker room. Once a week, after the mood step, each team's room is read: one number for
 * the team and one for each position group, -100 (lost) to 100 (united), 0 neutral (P3, ADR-101's G3).
 *
 *   room = Σ reach × mood / Σ reach,   reach = 1 + leadership / 100 × standing × 3
 *
 * Leadership is a disposition; its reach is earned (§3): standing counts a starter, his seasons here and a
 * place among his team's best paid. A leader backfires (§6.2, the owner's answer 4): a soured leader's
 * grievance spreads (he counts double), two strong voices far apart split the room (it drops by the split
 * even when the average looks fine), and a leader whose type clashes with his head coach's pulls the room
 * against the coach while the team loses (his acceptance, §6.3). The same trait lifts the room on a team
 * that wins with his needs met (he counts double then too).
 *
 * §6.3, the edgy coach: each unit's acceptance of its coach, accepted faster while it wins with steady men
 * and turned on faster while it loses with volatile men, more so the more edge he has. Kept in the step's
 * memory: ADR-101 reads it for install speed and the behaviors note for the players' revolt; nothing here
 * reads it yet. Sizes: `ROOM`, `ACCEPTANCE`, `EDGE`, all CHOSEN.
 */
import { createRng, type StaffState } from "@ff/contracts";
import { normal } from "../staff/world.js";
import { ACCEPTANCE, EDGE, EDGE_STREAM, ROOM } from "./rates.js";

const clamp = (x: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, x));
const round = (x: number, places: number): number => {
  const f = 10 ** places;
  return Math.round(x * f) / f + 0; // + 0: no -0
};

/** §3: his standing, 0 to 1: a starter, his seasons here, one of the team's best paid. */
export function standingOf(input: { starter: boolean; seasonsHere: number; topPaid: boolean }): number {
  const S = ROOM.standing;
  return (input.starter ? S.starter : 0) + S.tenure * Math.min(1, Math.max(0, input.seasonsHere) / S.seasons) + (input.topPaid ? S.pay : 0);
}

/** §6.1: how far his mood carries; `away` (out long hurt) takes it to `share` of itself. */
export function reachOf(leadership: number, standing: number, away = false, share = 1): number {
  const reach = 1 + clamp(leadership, 0, 100) / 100 * clamp(standing, 0, 1) * ROOM.reachPerStanding;
  return away ? reach * share : reach;
}

/** One man as the room reads him. */
export interface RoomVoice {
  mood: number;
  reach: number;
}

/**
 * §6.1 and §6.2: a room's reading over its men (the team, or one position group). `wonOf4`: the team's wins
 * in its last four games. Undefined with no men.
 */
export function readRoom(men: readonly RoomVoice[], wonOf4: number): number | undefined {
  if (men.length === 0) return undefined;
  let num = 0, den = 0;
  for (const m of men) {
    const leader = m.reach >= ROOM.leader;
    let w = m.reach;
    if (leader && m.mood < ROOM.soured.below) w *= ROOM.soured.weight;
    else if (leader && m.mood > ROOM.lifted.above && wonOf4 >= ROOM.lifted.won) w *= ROOM.lifted.weight;
    num += w * m.mood;
    den += w;
  }
  let room = num / den;
  const voices = men.filter((m) => m.reach >= ROOM.split.voices).map((m) => m.mood);
  if (voices.length >= 2) {
    const gap = Math.max(...voices) - Math.min(...voices);
    if (gap >= ROOM.split.gap) room -= Math.min(ROOM.split.most, ROOM.split.share * (gap - ROOM.split.from));
  }
  return round(clamp(room, -100, 100), ROOM.decimals);
}

/** P2: a coach's edge as the weekly step first reads it: his stored rating, else a draw around his type's mean on his own fork. */
export function drawEdge(coach: StaffState, seed: string): number {
  const stored = coach.attributes["edge"];
  if (typeof stored === "number") return stored;
  const rng = createRng(seed, EDGE_STREAM).fork(String(coach.id));
  return Math.round(clamp(EDGE.mean[coach.personalityType] + EDGE.sd * normal(rng), EDGE.min, EDGE.max));
}

/**
 * §6.3: a unit's acceptance after one week. `winning`: the mood step's winning score (-1 to 1); `volatility`:
 * the unit's mean; `clash`: the share of the room's reach held by leaders whose type clashes with this coach
 * (the head coach's only, 0 to 1), which pulls against him only while the team loses.
 */
export function acceptanceAfter(input: { value: number; edge: number; winning: number; volatility: number; clash?: number }): number {
  const A = ACCEPTANCE;
  const edge = A.edgeBase + clamp(input.edge, 0, 100) / 100;
  const r = input.winning;
  let delta = r > 0 ? A.win * edge * r * (A.steadyBase - input.volatility / 100)
    : r < 0 ? A.lose * edge * r * (A.volatileBase + input.volatility / 100) : 0;
  if (r < 0) delta += A.push * clamp(input.clash ?? 0, 0, 1) * r;
  const value = input.value + delta - A.pull * input.value;
  return round(clamp(value, -A.limit, A.limit), A.decimals);
}
