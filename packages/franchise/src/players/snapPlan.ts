/**
 * The weekly snap plan (ADR-097 build step 1; spec §4.2, §4.4, §4.5): for every team and every listed
 * spot on its new weekly depth chart, each man's planned share of the spot's snaps, and the situational
 * men for passing downs and short yardage. COMPUTED AND REPORTED ONLY: nothing in the game reads it yet
 * (step 2 hands it over as contracts S1, step 3 plays it). It is kept in `PlayerMemory.snapPlans`
 * behind the `snapSharing` switch.
 *
 * - **Shares.** The plan is per man, and every man on the chart gets an entry. A man's `share` is the share
 *   of the snaps he would otherwise play that the staff plans for him to keep (1 = never rested). His
 *   relief is the next man behind him in the spot's order (the chart's order is the head coach's decision,
 *   so the plan never overrules it); a man with nobody behind him keeps 1. The rest is not added to the
 *   relief's share: the relief has his own, from the man behind him. Every listed spot is planned, whatever
 *   the base starter counts. The inside linebackers (`INSIDE_LB`, ADR-086 §15) are one order: the first
 *   listed position's men, then the next's, each entry written under the man's own listed spot.
 * - **Rest** = his rest need, times the head coach's leaning, times how close his relief is
 *   in the coordinators' read, times the continuity cut (none of these reads an age or a listed position):
 *   - Need rises with the contact he has taken this season (`PlayerMemory.snapPlanContact`, kept with
 *     `snapSharing`; absent = no term), with his injury history (recent injuries weigh more) and falls as his `stamina`
 *     rating rises. An older man is trimmed only because his stamina has faded and his wear has built.
 *   - Closeness is `exp(-gap / scale)` on the gap between the two in the coordinators' read (`lookOf`,
 *     the read the chart itself uses: blurred overall plus form): a far worse next man takes about no
 *     snaps, one as good or better takes the most.
 *   - Leaning: a form-leaning head coach shares more, an incumbent-leaning one less (`lineup.ts`).
 *     The owner's team reads `EVEN_LINEUP`, as the chart does.
 *   - Continuity (ruled Q4 a): a cost on jobs that work in step with teammates, read from what the job
 *     asks: the share of the job's core ratings that are unit-blocking or passing ratings (`inStepOf`).
 *     It cuts the rest, so a passer and a line rotate rarely, yet a badly worn man can still be rested.
 * - **Situational men.** For a situation, the rating weights are the job's own profile ratings that the
 *   situation asks for. The starters are the order's first `STARTERS` men (a spot with none names no
 *   situational man; the inside group uses `INSIDE_LB.starters`). A man behind them is named when his mean over them beats the best
 *   starter's by `SITUATION.margin`. One man a situation a spot. Abilities only, never labels.
 * - The last man in an order keeps 1 (a lone kicker, punter or long snapper rests nobody).
 *
 * `SnapPlanEntry` and `SnapSituation` are defined here until contracts S1 is approved; they are written
 * to match S1 field for field so the plan can be handed over unchanged. Pure: same inputs, same output.
 */
import { attrId, getAttr, POSITION_PROFILES, stampToString, type CalendarStamp, type PlayerId, type PlayerState, type Position, type StaffState, type Team, type TeamId } from "@ff/contracts";
import { INSIDE_LB, STARTERS } from "../draft/board.js";
import { clamp } from "../staff/world.js";
import { FORM, COACH, lookOf, readBlur, seatMap, sideOf, SIDE_SEAT } from "./depthChart.js";
import { teamLineup } from "./lineup.js";
import type { PlayerMemory } from "./types.js";

/** Contracts S1 (not yet approved): a situation a man may be named for. */
export type SnapSituation = "PASSING_DOWN" | "SHORT_YARDAGE";
/** Contracts S1 (not yet approved): one man's planned share of a spot's snaps. */
export interface SnapPlanEntry {
  readonly player: PlayerId;
  /**
   * 0..1: the share of the snaps he would otherwise play that the staff plans for him to keep this week,
   * his "snap count" (1 = never rested). The rest he gives goes to the next man behind him in the spot's
   * order, whom the engine brings in; it is not added to that man's share.
   */
  readonly share: number;
  readonly situations?: readonly SnapSituation[];
}
/** One team's plan: by spot, the men on its chart there. */
export type TeamSnapPlan = Partial<Record<Position, SnapPlanEntry[]>>;

// ─── Tables (CHOSEN, provenance NONE; tuned against ADR-097 §8) ──────────────────────────────────

/** What a starter's rest need is made of: a small base, and weights on wear, injury history and the lack of stamina. CHOSEN, provenance NONE; tuned against ADR-097 §8. */
export const REST = {
  base: 0.05,
  /** Weight on his season's contact, as a share of `seasonContactFull`, 0..1. */
  contact: 0.25,
  /** Season contact at which the term is full. GUESS: about the 90th percentile of starters' season-end contact tally (a one-season smoke run of the playing-time command, seed smoke1: all starters' median 629, 90th percentile 1340; line jobs' medians 1100-1300); to be re-read from the tune seeds. */
  seasonContactFull: 1340,
  /** Weight on his injury history, as a share of `injuryFull`, 0..1. */
  injury: 0.15,
  /** Recency-weighted injuries at which the term is full. */
  injuryFull: 3,
  /** Each season back halves an injury's weight. */
  injuryHalfLife: 1,
  /** Weight on the lack of `stamina`, `1 - stamina / 100`. */
  stamina: 0.3,
  /** The most a starter gives up: half his snaps. */
  max: 0.5,
} as const;

/** The head coach's leaning: rest × (1 + lean × (form - incumbent) / 100), kept between min and max. CHOSEN, provenance NONE; tuned against ADR-097 §8. */
export const LEAN = { lean: 0.5, min: 0.5, max: 1.5 } as const;

/** Closeness: rest × exp(-gap / scale) for a next man `gap` read points worse (a better or equal man counts as gap 0). CHOSEN, provenance NONE; tuned against ADR-097 §8. */
export const CLOSE = { scale: 4 } as const;

/**
 * Continuity: the rest is cut by `cut × inStep`, where `inStep` (0..1) is the share of the job's core
 * ratings that work in step with teammates, over `full`. CHOSEN, provenance NONE; tuned against ADR-097 §8.
 */
export const CONTINUITY = {
  cut: 0.8,
  full: 0.6,
  /** Unit-blocking ratings (a line's calls passed along it). */
  blocking: ["passBlock", "runBlock", "sustain", "pullSkill"] as readonly string[],
  /** Passing ratings (a passer's timing with his receivers). */
  passing: ["accuracy", "touch", "armStrength", "release", "pocketPatience"] as readonly string[],
} as const;

/** Situational men: the ratings each situation asks for, and the margin a man must beat the best starter by, in rating points. CHOSEN, provenance NONE; tuned against ADR-097 §8. */
export const SITUATION = {
  margin: 6,
  PASSING_DOWN: ["catching", "routeRunning", "releaseWR", "catchInTraffic", "spectacularCatch", "passBlock", "manCoverage", "zoneCoverage", "press", "ballSkills", "passRush", "finesseMove", "firstStep"] as readonly string[],
  SHORT_YARDAGE: ["runBlock", "sustain", "anchor", "strength", "runStuff", "blockShed", "power", "vision", "patience"] as readonly string[],
} as const;

const SITUATIONS: readonly SnapSituation[] = ["PASSING_DOWN", "SHORT_YARDAGE"];

// ─── The pieces ───────────────────────────────────────────────────────────────────────────────

/**
 * How much a job works in step with teammates, 0..1, read from its profile: the share of its core
 * ratings that are unit-blocking or passing ratings, over `CONTINUITY.full`. No label is read.
 */
export function inStepOf(position: Position): number {
  const core = POSITION_PROFILES[position].core;
  if (core.length === 0) return 0;
  const inStep = core.filter((id) => CONTINUITY.blocking.includes(id) || CONTINUITY.passing.includes(id)).length;
  return clamp(inStep / core.length / CONTINUITY.full, 0, 1);
}

/** A man's rest need, 0..1 (before the leaning, closeness and continuity): wear, injury history, lack of stamina. */
export function restNeed(p: PlayerState, memory: Pick<PlayerMemory, "injuries" | "snapPlanContact">, at: CalendarStamp): number {
  const id = String(p.bio.id);
  const contact = clamp((memory.snapPlanContact?.contact[id] ?? 0) / REST.seasonContactFull, 0, 1);
  const weight = (season: number) => Math.pow(0.5, Math.max(0, at.season - season) / REST.injuryHalfLife);
  let hurt = 0;
  const kept = memory.injuries[id] ?? [];
  for (const i of kept) hurt += weight(i.at.season);
  // A history record copied into memory (`seedPastInjuries`, `at` = its `since`) counts once, as the memory's.
  const copied = new Set(kept.map((i) => stampToString(i.at)));
  for (const i of p.condition.injuryHistory ?? []) if (!copied.has(stampToString(i.since))) hurt += weight(i.since.season);
  const injury = clamp(hurt / REST.injuryFull, 0, 1);
  const stamina = 1 - clamp(getAttr(p.attributes.values, attrId("stamina"), 50), 0, 100) / 100;
  return clamp(REST.base + REST.contact * contact + REST.injury * injury + REST.stamina * stamina, 0, 1);
}

/** The head coach's leaning on sharing: above 1 for a form coach, below 1 for an incumbent coach. */
export function leaningOf(lineup: { readonly form: number; readonly incumbent: number }): number {
  return clamp(1 + LEAN.lean * (lineup.form - lineup.incumbent) / 100, LEAN.min, LEAN.max);
}

/** How much of his rest a starter gives to a next man `gap` read points worse (1 at a gap of 0 or less). */
export function closeness(gap: number): number {
  return Math.exp(-Math.max(0, gap) / CLOSE.scale);
}

/** The rest one starter gives his next man: need × leaning × closeness × (1 - continuity cut), at most `REST.max`. */
export function restGiven(need: number, leaning: number, gap: number, inStep: number): number {
  return Math.min(REST.max, need * leaning * closeness(gap) * (1 - CONTINUITY.cut * inStep));
}

/** A man's mean rating over the job's profile ratings a situation asks for; undefined when the job holds none. */
function situationScore(p: PlayerState, position: Position, situation: SnapSituation): number | undefined {
  const profile = POSITION_PROFILES[position];
  const asked = [...profile.core, ...profile.secondary, ...profile.keyPhysical].filter((id) => SITUATION[situation].includes(id));
  if (asked.length === 0) return undefined;
  return asked.reduce((s, id) => s + getAttr(p.attributes.values, attrId(id), 0), 0) / asked.length;
}

const round3 = (x: number) => Math.round(x * 1000) / 1000;

// ─── The week ─────────────────────────────────────────────────────────────────────────────────

export interface SnapPlanInput {
  /** The week's last day. */
  readonly at: CalendarStamp;
  readonly seed: string;
  /** The teams as the week's chart left them. */
  readonly teams: readonly Team[];
  readonly players: readonly PlayerState[];
  readonly staff?: readonly StaffState[];
  /** The memory as the chart left it (this week's grades), with the contact count and injury history. */
  readonly memory: PlayerMemory;
  readonly ownerTeam?: TeamId;
}

/** One week's snap plans for every team, by team id. */
export function snapPlanWeek(input: SnapPlanInput): Record<string, TeamSnapPlan> {
  const { at, seed, memory } = input;
  const players = new Map(input.players.map((p) => [String(p.bio.id), p]));
  const seats = seatMap(input.staff);
  const plans: Record<string, TeamSnapPlan> = {};
  for (const team of input.teams) {
    const lineup = teamLineup(team.id, input.staff, seed, input.ownerTeam);
    const leaning = leaningOf(lineup);
    const coachWeight = FORM.coachMin + FORM.coachSpan * lineup.form / 100;
    const veteranPoints = COACH.veteranPoints * lineup.veteran / 100;
    const reads = new Map<string, number>();
    const readOf = (id: string): number => {
      const known = reads.get(id);
      if (known !== undefined) return known;
      const p = players.get(id)!;
      const seat = SIDE_SEAT[sideOf(p.bio.position)];
      const blur = readBlur({ seed, at, team: team.id, seat, coordinator: seats.get(`${String(team.id)}/${seat}`), player: p.bio.id });
      const r = lookOf(p, blur, memory.grades[id], coachWeight, veteranPoints).read;
      reads.set(id, r);
      return r;
    };

    const plan: TeamSnapPlan = {};
    const chartOf = (key: Position): string[] => (team.depthChart[key] ?? []).map(String).filter((id) => players.has(id));
    // The orders: each listed spot is its own order, except the inside linebackers (one job, ADR-086 §15),
    // which are one order: the first listed position's men, then the next's (the order the game's role takes them).
    const orders: { starters: number; men: { id: string; key: Position }[] }[] = [];
    const merged: { id: string; key: Position }[] = [];
    const seen = new Set<string>();
    for (const key of INSIDE_LB.positions) for (const id of chartOf(key)) if (!seen.has(id)) { seen.add(id); merged.push({ id, key }); }
    if (merged.length > 0) orders.push({ starters: INSIDE_LB.starters, men: merged });
    for (const key of Object.keys(team.depthChart) as Position[]) {
      if (INSIDE_LB.positions.includes(key)) continue;
      const men = chartOf(key).map((id) => ({ id, key }));
      if (men.length > 0) orders.push({ starters: STARTERS[key] ?? 0, men });
    }
    for (const { starters: k, men } of orders) {
      const shares = men.map((m, i) => {
        const relief = men[i + 1];
        if (!relief) return 1;
        const rest = restGiven(restNeed(players.get(m.id)!, memory, at), leaning, readOf(m.id) - readOf(relief.id), inStepOf(m.key));
        return round3(1 - rest);
      });
      const named = new Map<string, SnapSituation[]>();
      const front = men.slice(0, k);
      const behind = men.slice(k);
      for (const situation of SITUATIONS) {
        const scores = front.map((m) => situationScore(players.get(m.id)!, m.key, situation)).filter((x): x is number => x !== undefined);
        if (scores.length === 0) continue;
        const best = Math.max(...scores);
        let pick: { id: string; score: number } | undefined;
        for (const m of behind) {
          const score = situationScore(players.get(m.id)!, m.key, situation);
          if (score !== undefined && score >= best + SITUATION.margin && (!pick || score > pick.score)) pick = { id: m.id, score };
        }
        if (pick) named.set(pick.id, [...(named.get(pick.id) ?? []), situation]);
      }
      men.forEach((m, i) => {
        const situations = named.get(m.id);
        (plan[m.key] ??= []).push({ player: players.get(m.id)!.bio.id, share: shares[i]!, ...(situations ? { situations } : {}) });
      });
    }
    plans[String(team.id)] = plan;
  }
  return plans;
}
