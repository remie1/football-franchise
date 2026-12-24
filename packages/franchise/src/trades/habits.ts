/**
 * ADR-095 §3.2 (step 7): the GM habits step 5 left at their middles, read off the league.
 *
 * - **Fear of the unknown** (the devil you know): a permanent trait, open key `riskAversion` (0..100,
 *   read as 0..1), drawn by his id on its own fork and held with his trade traits (`trades/traits.ts`).
 *   An outside man carries unknowns his own men do not; a risk-averse GM marks them down. Spread
 *   (center 50, sd 20) CHOSEN, as the front-office style's.
 * - **Faith in his coaches** ("our coaches can fix him"): what he believes, not what is true. His view
 *   of his head coach (ADR-084, -100..100) read as 0..1, 0.5 with no view (relationships off) or no
 *   head coach seated. Whether the fix pays is the coaches' own business: men grow by their real
 *   development ratings, whatever the GM believes.
 * - **Job pressure** (ADR-094's `gmPressure`): the president's GM formula on his tenure, with the
 *   season so far as its last: the record to date in the regular season; in camp, and in the spring
 *   (the coming league year's season), an even season so far on top of the seasons done.
 * - **Struggling** (his own men): a man paid to play (his deal at `HABITS.invested` of the cap's tenth
 *   or more, or a pick of that worth on the Market curve that this GM made) who is not earning it: his
 *   help this season under his pay this season.
 * - **Raw, not producing** (other teams' men): his body ratings in the top quarter of the league's men
 *   at his position, his rating in its bottom half: the tools a GM thinks his coaches can bring out.
 *
 * Pure and dice-free but for the trait's draw, which is his own and never moves another draw.
 */
import {
  attrId, createRng, getAttr,
  type CalendarStamp, type PlayerState, type RelationshipView, type SeasonState, type StaffContract, type StaffState, type TeamId,
} from "@ff/contracts";
import type { Rate } from "../draft/board.js";
import { viewKey } from "../relationships/ledger.js";
import { rating } from "../staff/ratings.js";
import { clamp, normal, seatOf } from "../staff/world.js";
import { gmPressure } from "../winNow/pressure.js";

export const RISK_AVERSION = "riskAversion";
export const RISK_AVERSION_STREAM = "franchise:riskAversion";

/** CHOSEN sizes (step 7 tunes them). */
export const HABITS = {
  /** The trait's spread: center and sd, 0..100. */
  risk: { center: 50, spread: 20 },
  /** A man the GM paid to play: his deal a year at this share of a tenth of the cap, or a pick worth this on the Market curve (about the 16th pick). */
  invested: 0.3,
  /** Raw, not producing: body ratings at or above this share of his position's men, his rating below this one. */
  raw: { body: 0.75, rating: 0.5 },
} as const;

/** The body ratings read as raw tools (registry ids). */
export const BODY_RATINGS = ["speed", "acceleration", "agility", "jumping", "strength"] as const;

/** His drawn risk aversion, 0..100, whole points. Pure: the same man and seed always give the same draw. */
export function drawRiskAversion(s: Pick<StaffState, "id">, seed: string): number {
  const rng = createRng(seed, RISK_AVERSION_STREAM).fork(String(s.id));
  return Math.round(clamp(HABITS.risk.center + HABITS.risk.spread * normal(rng), 0, 100));
}

/** His risk aversion, 0..100: the one he holds, or the draw. */
export function riskAversionOf(s: Pick<StaffState, "id" | "attributes">, seed: string): number {
  const held = s.attributes[RISK_AVERSION];
  return held !== undefined ? held : drawRiskAversion(s, seed);
}

/** A GM's habits on a day, each 0..1. */
export interface GmHabits {
  readonly riskAversion: number;
  readonly faithInStaff: number;
  readonly pressure: number;
}

/** A team with no GM seated weighs at the middle. */
export const MIDDLE_HABITS: GmHabits = { riskAversion: 0.5, faithInStaff: 0.5, pressure: 0 };

/** His view of his head coach (-100..100) as faith in his staff, 0..1; 0.5 with no view or no head coach. */
export function faithInStaff(gm: StaffState, headCoach: StaffState | undefined, views: ReadonlyMap<string, number>): number {
  if (!headCoach) return 0.5;
  const v = views.get(viewKey(gm.id, { staff: headCoach.id }));
  return v === undefined ? 0.5 : clamp(0.5 + v / 200, 0, 1);
}

/** The league as the habits read it on one day. */
export interface HabitsLeague {
  readonly at: CalendarStamp;
  /** The season's state, for the record to date in the regular season. */
  readonly state?: SeasonState;
  readonly teamCount: number;
  readonly staff: readonly StaffState[];
  readonly staffContracts?: readonly StaffContract[];
  readonly views?: readonly RelationshipView[];
  readonly seed: string;
}

const SPRING = new Set(["OFF_EVAL", "OFF_RESET_FA", "OFF_DRAFT", "OFF_ROOKIES_OTAS", "OFF_SUMMER"]);

/** His job pressure today (0..1), as ADR-094 reads it in midseason; out of season, on an even season so far. */
export function pressureToday(gm: StaffState, team: TeamId, league: HabitsLeague): number {
  const season = SPRING.has(league.at.phase) ? league.at.season + 1 : league.at.season;
  const row = league.at.phase === "REGULAR_SEASON" ? league.state?.standings.find((r) => r.team === team) : undefined;
  const record = row ? row.overall : { wins: 0, losses: 0, ties: 0 };
  const president = league.staff.find((s) => s.role === "PRESIDENT" && s.teamId === team && s.retiredAfter === undefined);
  const lastContractYear = (league.staffContracts ?? []).some((c) => c.staff === gm.id && c.terminated === undefined && c.lastSeason === season);
  return gmPressure(gm, {
    season, record, teamCount: league.teamCount, presidentTalent: president ? rating(president.attributes, "talentEvaluation") : 50,
    ...(lastContractYear ? { lastContractYear } : {}),
  });
}

/** Each GM's habits on one day, read once a GM. */
export function habitsReader(league: HabitsLeague): (gm: StaffState | undefined, team: TeamId) => GmHabits {
  const views = new Map((league.views ?? []).map((v) => [viewKey(v.from, v.of), v.score]));
  const cache = new Map<string, GmHabits>();
  return (gm, team) => {
    if (!gm) return MIDDLE_HABITS;
    const key = `${String(gm.id)}|${String(team)}`;
    let h = cache.get(key);
    if (!h) {
      const hc = league.staff.find((s) => s.teamId === team && s.retiredAfter === undefined && seatOf(s) === "HEAD_COACH");
      h = {
        riskAversion: riskAversionOf(gm, league.seed) / 100,
        faithInStaff: faithInStaff(gm, hc, views),
        pressure: pressureToday(gm, team, league),
      };
      cache.set(key, h);
    }
    return h;
  };
}

/** His raw tools: the mean of his body ratings he carries (NaN with none). */
export function bodyScore(p: PlayerState): number {
  let sum = 0, n = 0;
  for (const id of BODY_RATINGS) {
    const v = getAttr(p.attributes.values, attrId(id), Number.NaN);
    if (Number.isFinite(v)) { sum += v; n++; }
  }
  return n === 0 ? Number.NaN : sum / n;
}

/**
 * Who reads as raw, not producing today: among the league's men on rosters at his position, his body
 * ratings at or above `HABITS.raw.body` of them and his rating (`rate`) below `HABITS.raw.rating`.
 */
export function rawNotProducingReader(players: readonly PlayerState[], rate: Rate): (p: PlayerState) => boolean {
  const byPosition = new Map<string, { body: number[]; rating: number[] }>();
  for (const p of players) {
    if (p.teamId === undefined || p.bio.draft === "PROSPECT") continue;
    const b = bodyScore(p);
    if (!Number.isFinite(b)) continue;
    let x = byPosition.get(p.bio.position);
    if (!x) { x = { body: [], rating: [] }; byPosition.set(p.bio.position, x); }
    x.body.push(b);
    x.rating.push(rate(p));
  }
  for (const x of byPosition.values()) { x.body.sort((a, b) => a - b); x.rating.sort((a, b) => a - b); }
  /** The share of the list below v. */
  const below = (xs: readonly number[], v: number): number => {
    let lo = 0, hi = xs.length;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (xs[mid]! < v) lo = mid + 1; else hi = mid; }
    return xs.length === 0 ? 0 : lo / xs.length;
  };
  const cache = new Map<string, boolean>();
  return (p) => {
    const id = String(p.bio.id);
    let r = cache.get(id);
    if (r === undefined) {
      const x = byPosition.get(p.bio.position);
      const b = bodyScore(p);
      r = x !== undefined && Number.isFinite(b) && below(x.body, b) >= HABITS.raw.body && below(x.rating, rate(p)) < HABITS.raw.rating;
      cache.set(id, r);
    }
    return r;
  };
}
