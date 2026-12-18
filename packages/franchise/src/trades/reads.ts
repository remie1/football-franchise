/**
 * ADR-095 §4b, step 5c: the two reads a GM brings to a pick before its slot is fixed.
 *
 * 1. Class grades. Each class is made two years ahead (ADR-086 §14, `classesAhead`). Its TRUE strength
 *    is the value of its men by their true grades (`boardValue`, the draft board's own measure), the
 *    whole class (its best 224) and its first round (its best 32), over the league's average class. The
 *    average is the league's own generator's: `CLASS_READ.norms` sample classes made by the walk's own
 *    `makeClass`, never kept in the league. Our league's own spread is used as it comes out (the real
 *    spread, whole 6.1% and first rounds 12.6%, is the check, not a target).
 *    The league reads it through a fog that clears: the public grade is the truth plus an error, its
 *    size falling at each regrade moment (college kickoff, mid college season, the end of the college
 *    regular season, the underclass entry deadline, the season's end, the combine; owner 15:14Z), from
 *    the class's own spread when it is made to a quarter of it at the combine, holding most of the last
 *    read's error (0.8) so a grade moves a step at a time. Every GM reads the same grade: it is the
 *    objective part of a pick's value (§4b). All sizes CHOSEN.
 *    Our classes do not grow in college; what moves a grade is the league learning what the class is.
 * 2. Landing reads. Where a team's pick will land: this year's from its record and the games left at
 *    its strength (the end-of-season meeting's truth measure, `teamStrength`), each GM's guess moved in
 *    log-odds by his miss (ADR-094 §3's sizes: sd 0.6 at read skill 25, 0.45 at 85; one draw per GM,
 *    team and season, so he holds an opinion); later drafts' from the same strength read with no record,
 *    drawn toward the middle by `landingSpread`.
 */
import { compareStamps, createRng, type CalendarPhase, type CalendarStamp, type DraftClass, type PlayerState, type SeasonState, type StaffState, type Team, type TeamId } from "@ff/contracts";
import { boardValue, type Rate } from "../draft/board.js";
import { leagueStrength, strengthWinShare } from "../meeting/strength.js";
import type { LeaguePeople } from "../season/people.js";
import { rating } from "../staff/ratings.js";
import { normal } from "../staff/world.js";

export const CLASS_READ = {
  /** The men counted for a whole class (seven rounds of 32) and a first round. */
  whole: 224,
  firstRound: 32,
  /** Sample classes made for the league's average. CHOSEN. */
  norms: 24,
  /** The public read's error at the class's making, in its own spread; and at the combine. CHOSEN. */
  fogAtMaking: 1,
  fogAtCombine: 0.25,
  /** How much of the last read's error carries into the next. CHOSEN. */
  carry: 0.8,
} as const;

/** The regrade moments of a league year, in calendar order (owner, 15:14Z; our calendar's days CHOSEN). */
export const REGRADE_MOMENTS: readonly { phase: CalendarPhase; week: number; day: number }[] = [
  { phase: "REGULAR_SEASON", week: 1, day: 1 },
  { phase: "REGULAR_SEASON", week: 9, day: 1 },
  { phase: "REGULAR_SEASON", week: 14, day: 1 },
  { phase: "PLAYOFFS", week: 2, day: 1 },
  { phase: "OFF_EVAL", week: 1, day: 1 },
  { phase: "OFF_RESET_FA", week: 1, day: 1 },
];

/** A class's strength over the average class (value / average, less 1), whole and in its first round. */
export interface ClassStrength { whole: number; firstRound: number }

/** A class's raw value: its best men's true board value, whole and first round. */
export function classValue(prospects: readonly PlayerState[], rate: Rate): { whole: number; firstRound: number } {
  const v = prospects.map((p) => Math.max(0, boardValue(rate(p), p.bio.position))).sort((a, b) => b - a);
  const sum = (n: number) => v.slice(0, n).reduce((s, x) => s + x, 0);
  return { whole: sum(CLASS_READ.whole), firstRound: sum(CLASS_READ.firstRound) };
}

/** The league's average class and its spread (sd as a share of the mean), from sample classes. */
export interface ClassNorm { whole: number; firstRound: number; sdWhole: number; sdFirstRound: number }

export type MakeClass = (draft: number, usedNames: ReadonlySet<string>) => { draftClass: DraftClass; players: PlayerState[] };

const NORM_DRAFTS = 90_000;
const norms = new WeakMap<MakeClass, WeakMap<Rate, ClassNorm>>();

/** The average class the walk's own generator makes (kept per generator and rate). */
export function classNorm(makeClass: MakeClass, rate: Rate): ClassNorm {
  let byRate = norms.get(makeClass);
  if (!byRate) { byRate = new WeakMap(); norms.set(makeClass, byRate); }
  const had = byRate.get(rate);
  if (had) return had;
  const values = Array.from({ length: CLASS_READ.norms }, (_, i) => classValue(makeClass(NORM_DRAFTS + i, new Set()).players, rate));
  const stats = (xs: number[]) => {
    const m = xs.reduce((s, x) => s + x, 0) / xs.length;
    const sd = Math.sqrt(xs.reduce((s, x) => s + (x - m) ** 2, 0) / Math.max(1, xs.length - 1));
    return { m, sd: m > 0 ? sd / m : 0 };
  };
  const w = stats(values.map((v) => v.whole));
  const f = stats(values.map((v) => v.firstRound));
  const norm = { whole: w.m, firstRound: f.m, sdWhole: w.sd, sdFirstRound: f.sd };
  byRate.set(rate, norm);
  return norm;
}

/** A class's true strength against the norm. */
export function trueStrength(prospects: readonly PlayerState[], rate: Rate, norm: ClassNorm): ClassStrength {
  const v = classValue(prospects, rate);
  return {
    whole: norm.whole > 0 ? v.whole / norm.whole - 1 : 0,
    firstRound: norm.firstRound > 0 ? v.firstRound / norm.firstRound - 1 : 0,
  };
}

/** How many regrade moments draft `draft`'s class has passed by `at` (0 at its making, 12 after its combine). */
export function regradesPassed(draft: number, at: CalendarStamp): number {
  let k = 0;
  for (const season of [draft - 2, draft - 1]) {
    for (const m of REGRADE_MOMENTS) if (compareStamps({ season, ...m }, at) <= 0) k++;
  }
  return k;
}

/** Is `at` a regrade moment? */
export const isRegradeDay = (at: CalendarStamp): boolean =>
  REGRADE_MOMENTS.some((m) => m.phase === at.phase && m.week === at.week && m.day === at.day);

/** The fog's size after `k` regrades, in the class's own spread. */
export const fogAt = (k: number): number =>
  CLASS_READ.fogAtMaking + (CLASS_READ.fogAtCombine - CLASS_READ.fogAtMaking) * Math.min(1, k / (2 * REGRADE_MOMENTS.length));

/** The league's public grade of a class after `k` regrades: the truth plus the fog's error. */
export function publicStrength(truth: ClassStrength, norm: ClassNorm, draft: number, k: number, seed: string): ClassStrength {
  const rng = createRng(seed, "franchise:classRead").fork(String(draft));
  const walk = (label: string) => {
    const r = rng.fork(label);
    let z = normal(r);
    for (let i = 1; i <= k; i++) z = CLASS_READ.carry * z + Math.sqrt(1 - CLASS_READ.carry ** 2) * normal(r);
    return z * fogAt(k);
  };
  return { whole: truth.whole + walk("whole") * norm.sdWhole, firstRound: truth.firstRound + walk("first") * norm.sdFirstRound };
}

/** The prospects of draft `draft`'s class, held or announced (none: the class is not made yet). */
export function classMen(people: Pick<LeaguePeople, "classes" | "players" | "heldProspects">, draft: number): PlayerState[] | undefined {
  const cls = people.classes.find((c) => c.draft === draft);
  if (!cls) return undefined;
  const ids = new Set(cls.prospects.map(String));
  return [...(people.heldProspects ?? []), ...people.players].filter((p) => ids.has(String(p.bio.id)) && p.bio.draft === "PROSPECT");
}

/**
 * The league's class reads for a day: each tradeable draft's public strength, or undefined where the
 * class is not made (an average class). The truth of each class is kept per draft (its men do not change
 * while it is held; once announced, by the class's own men).
 */
export function classReads(makeClass: MakeClass | undefined, rate: Rate) {
  const truths = new Map<number, { cls: DraftClass; truth: ClassStrength }>();
  return (people: Pick<LeaguePeople, "classes" | "players" | "heldProspects">, at: CalendarStamp, seed: string) => (draft: number): ClassStrength | undefined => {
    if (!makeClass) return undefined;
    const cls = people.classes.find((c) => c.draft === draft);
    if (!cls) return undefined;
    const norm = classNorm(makeClass, rate);
    let had = truths.get(draft);
    if (!had || had.cls !== cls) {
      const men = classMen(people, draft) ?? [];
      if (men.length === 0) return undefined;
      had = { cls, truth: trueStrength(men, rate, norm) };
      truths.set(draft, had);
    }
    return publicStrength(had.truth, norm, draft, regradesPassed(draft, at), seed);
  };
}

/** ADR-094 §3's read miss in log-odds: sd 0.6 at read skill 25, 0.45 at 85, straight between (and beyond, kept within 0.3..0.75). */
export function landingMissSd(gm: StaffState | undefined): number {
  const skill = gm ? (rating(gm.attributes, "forecasting") + rating(gm.attributes, "performanceAnalysis")) / 2 : 50;
  return Math.min(0.75, Math.max(0.3, 0.6 - (skill - 25) * (0.15 / 60)));
}

const logit = (p: number) => Math.log(p / (1 - p));
const expit = (x: number) => 1 / (1 + Math.exp(-x));

/** Games each team plays in the regular season (from the schedule; 17 when there is none). */
function seasonGames(team: TeamId, state: SeasonState | undefined): number {
  const n = state?.schedule.games.filter((g) => g.kind === "REGULAR" && (g.home === team || g.away === team)).length ?? 0;
  return n > 0 ? n : 17;
}

/**
 * Each GM's guess of where each team's pick lands in a round (1 = first), for `upcoming` (the next
 * draft). The record counts only when it is the season that sets that draft's order (`state.season + 1
 * === upcoming`); otherwise (between a draft and the next camp) the read is strength alone.
 */
export function landingReads(people: Pick<LeaguePeople, "teams" | "players" | "staff">, state: SeasonState | undefined, upcoming: number, seed: string) {
  const strengths = leagueStrength(people.teams, people.players);
  const mean = strengths.reduce((s, x) => s + x.total, 0) / Math.max(1, strengths.length);
  const recordCounts = state !== undefined && state.season + 1 === upcoming;
  const truth = new Map(people.teams.map((t, i) => {
    const p = strengthWinShare(strengths[i]!.total, mean);
    const row = recordCounts ? state!.standings.find((r) => r.team === t.id) : undefined;
    const played = row ? row.overall.wins + row.overall.losses + row.overall.ties : 0;
    const total = Math.max(played, seasonGames(t.id, state));
    const won = row ? row.overall.wins + row.overall.ties / 2 : 0;
    return [t.id, { won, played, left: total - played, p }] as const;
  }));
  const cache = new Map<string, Map<TeamId, number>>();
  return (gm: StaffState | undefined): ((team: TeamId) => number) => {
    const key = gm ? String(gm.id) : "";
    let slots = cache.get(key);
    if (!slots) {
      const sd = landingMissSd(gm);
      const guess = people.teams.map((t: Team) => {
        const x = truth.get(t.id)!;
        const pClamped = Math.min(0.98, Math.max(0.02, x.p));
        const miss = sd * normal(createRng(seed, "franchise:landingRead").fork(`${upcoming}/${key}/${String(t.id)}`));
        const p = expit(logit(pClamped) + miss);
        const share = (x.won + x.left * p) / Math.max(1, x.played + x.left);
        return { id: t.id, share };
      }).sort((a, b) => a.share - b.share || String(a.id).localeCompare(String(b.id)));
      slots = new Map(guess.map((g, i) => [g.id, i + 1]));
      cache.set(key, slots);
    }
    const s = slots;
    return (team) => s.get(team) ?? 16;
  };
}
