/**
 * Retiring by his own choice (ADR-087 §12.4; step AB8), played with `retirement: "choice"` on top of
 * the unsigned rule (§6.1, `unsigned.ts`, unchanged). The default, `"unsigned"`, is today's rule, and
 * nothing here runs on it. It acts with either players' switch on (§12.1): its injury input reads
 * neutral with injuries off (no injuries), and its rating-fall input with development off (ratings
 * do not move).
 *
 * - **The owner's rule (R1).** Nothing here reads a man's listed position, its group or its side.
 *   Every input is his own record: his age, his public injury report, his true ratings judged at the
 *   profile his team charted him at (or his best), his credited seasons, his starts by the chart key
 *   that listed him, and his deals. A test greps this file.
 * - **The three moments** (§12.4.2, `OWN_MOMENTS`): IMMEDIATE (OFF_EVAL week 1 day 7, after the
 *   season is credited and before the cap is set and teams re-sign), SLOW (OFF_RESET_FA week 1 day 2,
 *   the day after the new league year, before the first free-agent signing: the players' steps run
 *   before the league year's) and LATE (training camp week 1 day 1, before the unsigned rule's own
 *   LATE moment). Their shares (0.5 / 0.25 / 0.25, CHOSEN) split one yearly chance `p`: at moment k
 *   the chance is 1 - (1 - p)^share_k, so the three together give `p`.
 * - **The yearly chance** (§12.4.3, `retirementChance`): logit p = a(age) + the terms, with a floor;
 *   the values are `RETIREMENT_CHANCE` (AB9: a(age) and `years` fitted to the REAL retired-list rates,
 *   the other terms GUESS). The year a moment belongs to
 *   (`reviewSeason`) is the regular season that ended before it: IMMEDIATE and SLOW in its own
 *   calendar season, LATE the season before. Every input is that year's: his age in it (so all three
 *   moments read one age band), an injury in its league year, its review and its starts.
 * - **The review** (`reviewOf`), at each IMMEDIATE moment: his overall at the profile his team charted
 *   him at most that regular season (`PlayerMemory.starts`), else his best profile, kept in
 *   `PlayerMemory.lastReview` with the fall since the review before, judged at that review's profile
 *   (the same profile both years). It reads TRUE ratings (`overallWithCarryAt`): this is NEW-1's term
 *   (§12.10), whose reader line in contracts `players.ts` (`TrueAttributes`) landed with AB8 after
 *   the owner's typed yes (2026-11-14): the fifth franchise reader of truth.
 * - **The draws** come from `createRng(seed, "franchise:retirement").fork("retire/<season>/<timing>")`
 *   and then a fork by player id, so they do not depend on the order men are listed in.
 * - **Free agents weigh it too** (§12.14, `freeAgents: true`; off by default): a man with no deal
 *   for the coming season (`noDealAhead`: a free agent, or a signed man in his deal's last year at
 *   IMMEDIATE) adds `FREE_AGENT_CHANCE.noDealAhead` to his logit at each moment. The real retired list
 *   holds only men under contract, so it misses the veterans who stop when their deals run out; the
 *   term is fitted to how often real men whose deals ran out go unsigned and stay out (§12.14).
 * - **The stop chance when his own team lets him go** (§12.15, `letGoStop: true`; off by default): at
 *   SLOW, a free agent whose deal of 1.5% of the cap or more ran out today (ended EXPIRED or VOIDED at
 *   OFF_RESET_FA of this calendar season) and who is 29 or older may stop, by `LET_GO_STOP`, on his own
 *   fork of `stop/<season>`. It goes through the same `gone` path: `PLAYER_RETIRED` with `OWN_CHOICE`.
 * - **The push to retire after injuries** (§12.16, `hurtRetire: true`; off by default): at each moment, a man
 *   29 or older (in the season reviewed) who was hurt that season (an injury of his history, not
 *   DAY_TO_DAY, in the regular season of that league year, dated no later than today) has `HURT_RETIRE.logit`
 *   added to the log-odds of his moment chance, and one shift per group (age band by free agent, signed
 *   starter, signed other) is taken off every man of it so the group's mean chance is what it was: the same
 *   number go in each band and role, and a hurt man goes in place of a healthy one. With `letGoStop` the
 *   same push runs on the stop chance of the let-go men (by age band and starter or not).
 * - **The age table fitted per man with a deal** (§12.19, `dealRates: true`; off by default): the
 *   yearly chance reads `RETIREMENT_CHANCE_DEALS` (with `freeAgents`, `FREE_AGENT_CHANCE_DEALS`), whose
 *   age table gives a man with a deal for the coming season the REAL rate per such man, in place of
 *   AB9's table, which matched the list's rate over every man on a final-week 53. Every other term and
 *   every draw are today's.
 * - **Each man's own push** (ADR-105 §7, `push`; absent by default): the players' personality moves each
 *   man's log-odds at every moment by a push of his own (how much of his life football is, his mood, a
 *   retirement watch: `personality/watch.ts`, the only reader of his sheet; this file is handed a number a
 *   man), and one shift per group (every age band of the table by free agent, signed starter, signed
 *   other) holds the group's mean chance, so as many men go in each band and role as without it. The stop
 *   chance of the let-go men is pushed the same way. `yearlyChances` gives the chances the watch opens by.
 * - **Who goes, and how** (`ownRetirements`): a signed man (on a team: its 53, practice squad or
 *   reserve) has his money booked through `draft/money.ts` `retire()` and is taken off his team's
 *   roster, depth chart, practice squad and reserve; a free agent leaves `freeAgents`. Either way he
 *   leaves `players` and the steps' memory (`forget`), and `PLAYER_RETIRED { reason: "OWN_CHOICE",
 *   timing, team }` is the record (`team` absent for a free agent). Prospects never retire here.
 *
 * Pure: same inputs, same output.
 */
import {
  compareStamps, createRng,
  type CalendarStamp, type DeadMoneyCharge, type FranchiseEvent, type GameParticipation, type InjuryBand, type LeagueRules,
  type PlayerContract, type PlayerId, type PlayerState, type Position, type Team, type TeamId,
} from "@ff/contracts";
import { earnedBonuses, leagueYear, transactionYear } from "../cap/money.js";
import { seasonsIn } from "../draft/cutdown.js";
import { retire, type CapForSeason } from "../draft/money.js";
import type { LeaguePeople } from "../season/people.js";
import { SPOT_ORDER, chartSpots, weekSide } from "./aging.js";
import { overallWithCarryAt } from "./development.js";
import { emptyMemory, type PastInjury, type PlayerMemory, type RetirementReview, type SeasonStarts } from "./types.js";
import { forget } from "./unsigned.js";

// ---------------------------------------------------------------------------------------------
// The option.
// ---------------------------------------------------------------------------------------------

/** ADR-087 §12.1: how players retire. `"unsigned"` (the default) is today's rule; `"choice"` adds §12.4. */
export type RetirementRule = "unsigned" | "choice";
const RETIREMENT_RULES: readonly RetirementRule[] = ["unsigned", "choice"];

/** The rule an option names: absent is `"unsigned"`; a value the option does not take throws. */
export function retirementRule(value: RetirementRule | undefined): RetirementRule {
  if (value !== undefined && !RETIREMENT_RULES.includes(value)) throw new RangeError(`retirement is "unsigned" or "choice", not ${JSON.stringify(value)}`);
  return value ?? "unsigned";
}

// ---------------------------------------------------------------------------------------------
// The three moments (§12.4.2).
// ---------------------------------------------------------------------------------------------

export type OwnTiming = "IMMEDIATE" | "SLOW" | "LATE";

/** When each moment falls in the franchise calendar, and its share of the year's chance (CHOSEN). */
export const OWN_MOMENTS: Readonly<Record<OwnTiming, { readonly phase: CalendarStamp["phase"]; readonly week: number; readonly day: number; readonly share: number }>> = {
  IMMEDIATE: { phase: "OFF_EVAL", week: 1, day: 7, share: 0.5 },
  SLOW: { phase: "OFF_RESET_FA", week: 1, day: 2, share: 0.25 },
  LATE: { phase: "TRAINING_CAMP", week: 1, day: 1, share: 0.25 },
};
const TIMINGS: readonly OwnTiming[] = ["IMMEDIATE", "SLOW", "LATE"];

/** Which own-choice moment today is, if any. */
export function ownMoment(at: CalendarStamp): OwnTiming | undefined {
  return TIMINGS.find((t) => {
    const m = OWN_MOMENTS[t];
    return at.phase === m.phase && at.week === m.week && at.day === m.day;
  });
}

/**
 * The year a moment decides on: the regular season that ended before it (IMMEDIATE and SLOW fall in
 * that season's own calendar year, LATE in the next one's camp).
 */
export function reviewSeason(at: CalendarStamp, timing: OwnTiming): number {
  return timing === "LATE" ? at.season - 1 : at.season;
}

/** One moment's chance from the yearly chance: 1 - (1 - p)^share. */
export function momentChance(yearly: number, timing: OwnTiming): number {
  return 1 - (1 - yearly) ** OWN_MOMENTS[timing].share;
}

// ---------------------------------------------------------------------------------------------
// The chance model (§12.4.3).
// ---------------------------------------------------------------------------------------------

/** The chance model's values (§12.4.3): its age table, its terms and its floor. */
export interface RetirementChanceModel {
  /** a(age): yearly rates by age band, youngest first (`upTo` the band's oldest age; `null` the oldest band). */
  readonly byAge: readonly { readonly label: string; readonly upTo: number | null; readonly rate: number }[];
  readonly longInjury: number;
  readonly ratingFall: number;
  readonly yearsFrom: number;
  readonly years: number;
  readonly lostJob: number;
  readonly moneyAhead: number;
  readonly floor: number;
  /** + this with no deal for the coming season (§12.14; absent: no such term, today's model). */
  readonly noDealAhead?: number;
}

/**
 * The values, tuned in AB9 on `retired-signed` alone (§12.4.5; the owner's Q6: the real retired-list
 * rates as they are, no allowance above the list). The terms other than `years` keep their start
 * values (GUESS); `years` and the age table were fitted together (below).
 */
export const RETIREMENT_CHANCE: RetirementChanceModel = {
  /**
   * a(age): the logit of these yearly rates by age band (`upTo` the band's oldest age; `null` the
   * oldest band). FITTED (AB9): each band's rate is the one that, with the terms below, gives that
   * band's men with a deal for the coming season the REAL rate on average: men placed on the NFL's
   * reserve/retired list within a year of a final-week 53, 2021-24 (25 and under 0.20%, 26-28 0.50%,
   * 29-30 1.28%, 31-32 2.32%, 33 and over 2.95%; a lower bound; calibration's
   * `NFL_CAREERS.retiredList`). The list holds only men under contract for the coming season, so the
   * fit reads those men alone, never men in their deal's last year (§12.14). The start values were
   * those real rates themselves, which the terms then pushed up (MEASURED, the first tuning panel: 0.2
   * / 0.6 / 1.8 / 4.8 / 9.5%). Fitted offline from each man's own inputs at each own moment on AB9's
   * joint panel (the stand-in league, growth, injuries and the ability rules on, with the cap thread's
   * step 14 and injured reserve; 4 tune seeds, 12 seasons, about 61,000 man-years). Over 20 seasons (3
   * tune seeds) the men with a deal ahead then retire .012 / .023 / .031 at 29-30 / 31-32 / 33 and
   * over, against the list's .013 / .023 / .030 (MEASURED against REAL). The reading was checked first
   * at the start values against a walk's own rows: the same 2,877 men in the same bands, and 43
   * own-choice retirements expected against the 48 that happened (MEASURED; inside the draws' noise,
   * about 7).
   */
  byAge: [
    { label: "25 and under", upTo: 25, rate: 0.0025 },
    { label: "26-28", upTo: 28, rate: 0.0074 },
    { label: "29-30", upTo: 30, rate: 0.0185 },
    { label: "31-32", upTo: 32, rate: 0.0348 },
    { label: "33 and over", upTo: null, rate: 0.0495 },
  ],
  /** + this with a LONG or MAJOR injury this league year (public, as on his injury report). GUESS. */
  longInjury: 0.7,
  /** + this a point of overall lost since his last review, at the same profile (true ratings: NEW-1). GUESS. */
  ratingFall: 0.15,
  /**
   * + `years` a credited season past `yearsFrom`. FITTED with the age table (AB9): at the start value
   * (0.15) the years count for so much of an old man's chance that the table had to fall from 31-32 to
   * 33 and over to give the real rates, against §12.4.6 test 2 (it rises with age); at 0.025 it rises
   * by at least a tenth a band. CHOSEN: the largest round step that keeps that rise.
   */
  yearsFrom: 6,
  years: 0.025,
  /** + this when he started the season before and did not this season. GUESS. */
  lostJob: 0.6,
  /** − this × the cash still owed on his deals ÷ the cap (signed men only). GUESS. */
  moneyAhead: 4,
  /** The yearly chance never falls below this: a young man may leave out of nowhere. GUESS. */
  floor: 0.0005,
};

/**
 * The model with free agents weighing it too (§12.14, `freeAgents: true`): `RETIREMENT_CHANCE` and
 * the no-deal-ahead term. GUESS, the start value, never fitted: the owner kept the switch off
 * (2026-11-29), so the term carries no fitted value. Two smaller values measured over 20 seasons
 * brought older starters' re-signing toward the real counts but took more 31-32 starters out of the
 * league than real; the rest of the gap is the free-agent market's (§12.14).
 */
export const FREE_AGENT_CHANCE: RetirementChanceModel = { ...RETIREMENT_CHANCE, noDealAhead: 1.9 };

/**
 * The age table refitted per man with a deal for the coming season (ADR-087 §12.19, `dealRates: true`;
 * off by default). AB9's table (`RETIREMENT_CHANCE`) gave our men with a deal ahead, counted over every
 * man on a final-week 53, the real list's rate over every credited man. Fewer of our older men hold a
 * deal for the coming season (MEASURED: 69% at 31-32 and 57% at 33 and over, against REAL 82% and 72%),
 * so per man with a deal ours retired 1.5 to 1.9 times as often as real ones at 31 and over, and left
 * more dead money behind. FITTED: each band's rate is the one that, with today's terms, gives our men on
 * a final-week 53 who hold a deal for the coming season the REAL rate per such man: real men on a
 * final-week 53 in Y-1 with an OverTheCap deal covering Y, placed on the reserve/retired list in Y,
 * 2021-24 (COUNTED: 25 and under 0.22%, 8 of 3,606; 26-28 0.55%, 10 of 1,819; 29-30 1.51%, 9 of 597;
 * 31-32 1.98%, 6 of 303; 33 and over 2.37%, 5 of 211). The six real men of 31 and over placed on the
 * list with no deal for Y were all in their deal's last year, so they are left out, as ours in a deal's
 * last year are. Fitted offline from each man's own inputs at each own moment (4 tune seeds, 7 seasons,
 * the long check's rules; 27,953 man-seasons; the hurt push replayed with its groups held; the replay
 * expects 201 retirements where the runs had 220). Leaving out one seed at a time moves 31-32 between
 * .0216 and .0228 and 33 and over between .0252 and .0262. The money weight stays today's: the real split
 * by deal size fits any weight from 0 to 40 about equally (§12.19).
 */
export const RETIREMENT_CHANCE_DEALS: RetirementChanceModel = {
  ...RETIREMENT_CHANCE,
  byAge: [
    { label: "25 and under", upTo: 25, rate: 0.0025 },
    { label: "26-28", upTo: 28, rate: 0.0069 },
    { label: "29-30", upTo: 30, rate: 0.0179 },
    { label: "31-32", upTo: 32, rate: 0.0225 },
    { label: "33 and over", upTo: null, rate: 0.0257 },
  ],
};

/** `RETIREMENT_CHANCE_DEALS` with free agents weighing it too (§12.14 with §12.19): the same no-deal-ahead term as `FREE_AGENT_CHANCE` (GUESS). */
export const FREE_AGENT_CHANCE_DEALS: RetirementChanceModel = { ...RETIREMENT_CHANCE_DEALS, noDealAhead: FREE_AGENT_CHANCE.noDealAhead! };

/**
 * The stop chance when his own team lets him go (ADR-087 §12.15, `letGoStop: true`). CHOSEN, sized over
 * 20 seasons on 3 tuning seeds of the AB9 joint panel (stand-in league, growth, injuries, ability rules,
 * the cap thread's step 14) to the REAL counts (OverTheCap 2016-22 with nflverse rosters, deals of 1.5%
 * of the cap or more, no K/P/LS): signed again within a year, starters .90/.90/.72, the rest
 * .81/.64/.61 (29-30/31-32/33 and over); MEASURED with these sizes .925/.900/.752 and .801/.697/.529;
 * starters on no team the next season .068/.129/.199 (REAL .081/.116/.212). A starter is `startedIn`
 * (half his side's snaps) last season; no position is read. Re-checked when AB9's tuning lands.
 */
export const LET_GO_STOP = { minCapShare: 0.015, starters: [0.02, 0, 0.1], rest: [0.15, 0.24, 0.2] } as const; // 29-30, 31-32, 33 and over

/**
 * The push to retire after injuries (ADR-087 §12.16, `hurtRetire: true`). CHOSEN, sized over 14 seasons
 * on 3 tuning seeds of the AB9 joint panel (stand-in league, growth, injuries, ability rules, the cap
 * thread's step 14 with its medical read and the stop chance), MEASURED with it at 33 and over: starters
 * gone .250 (without .241, REAL .212), starters signed again within a year .688 (.722, REAL .72), the rest
 * .561 (.637, REAL .61); how much more often regulars hurt once leave than healthy ones, 29-30/31-32/33
 * and over, .96/.93/1.04 (without .90/.79/.80, REAL 1.24/1.28/1.48). A stronger push (3.0) cost older men
 * their next deal (starters signed again .654, the rest .481). Odds x4.5 for a hurt man. No position is read.
 */
export const HURT_RETIRE = { fromAge: 29, logit: 1.5 } as const;

/** A starter: half his side's snaps or more over the season (CHOSEN, as the career check's reader reads one). */
export const STARTER_SHARE = 0.5;

/** One man's inputs to the yearly chance, each from his own record (never his listed position). */
export interface RetirementInputs {
  /** His age in the season reviewed (`bio.age`, less the year `turnYear` added at LATE). */
  readonly age: number;
  /** He had a LONG or MAJOR injury in the league year of the season reviewed (his public injury report and history). */
  readonly longInjury: boolean;
  /** Points of overall lost since his last review, at that review's profile (true ratings: NEW-1); 0 or more. */
  readonly ratingFall: number;
  /** His credited seasons. */
  readonly credited: number;
  /** He started the season before the year reviewed and did not start it. */
  readonly lostJob: boolean;
  /** The cash still owed on his deals with his team ÷ the cap; 0 for a free agent. */
  readonly owed: number;
  /** He has no deal for the coming season (§12.14): read only with `freeAgents: true`. */
  readonly noDealAhead?: boolean;
}

/** The yearly rate a(age) is the logit of: his age band's. */
export function ageRate(age: number, c: RetirementChanceModel = RETIREMENT_CHANCE): number {
  return (c.byAge.find((b) => b.upTo === null || age <= b.upTo) ?? c.byAge[c.byAge.length - 1]!).rate;
}

const logit = (p: number) => Math.log(p / (1 - p));

/** The yearly chance he retires by his own choice (§12.4.3): logit p = a(age) + Σ terms, at least the floor. */
export function retirementChance(x: RetirementInputs, c: RetirementChanceModel = RETIREMENT_CHANCE): number {
  const z = logit(ageRate(x.age, c))
    + (x.longInjury ? c.longInjury : 0)
    + c.ratingFall * Math.max(0, x.ratingFall)
    + c.years * Math.max(0, x.credited - c.yearsFrom)
    + (x.lostJob ? c.lostJob : 0)
    - c.moneyAhead * Math.max(0, x.owed)
    + (x.noDealAhead === true && c.noDealAhead !== undefined ? c.noDealAhead : 0);
  return Math.max(c.floor, 1 / (1 + Math.exp(-z)));
}

/**
 * The tuning helper (§12.4.6 test 7): the mean yearly chance of a roster's men by age band
 * (`RETIREMENT_CHANCE.byAge`'s labels; a band with nobody in it is left out).
 */
export function chanceByAgeBand(men: readonly RetirementInputs[], c: RetirementChanceModel = RETIREMENT_CHANCE): Record<string, { n: number; mean: number }> {
  const sums = new Map<string, { n: number; sum: number }>();
  for (const m of men) {
    const band = (c.byAge.find((b) => b.upTo === null || m.age <= b.upTo) ?? c.byAge[c.byAge.length - 1]!).label;
    const s = sums.get(band) ?? { n: 0, sum: 0 };
    s.n++; s.sum += retirementChance(m, c);
    sums.set(band, s);
  }
  const out: Record<string, { n: number; mean: number }> = {};
  for (const b of c.byAge) { const s = sums.get(b.label); if (s) out[b.label] = { n: s.n, mean: s.sum / s.n }; }
  return out;
}

// ---------------------------------------------------------------------------------------------
// His record: starts, the review, injuries, money.
// ---------------------------------------------------------------------------------------------

/** Did he start (`STARTER_SHARE`) in this regular season, by his starts record? */
export function startedIn(rec: SeasonStarts | undefined, season: number): boolean {
  if (rec === undefined) return false;
  if (rec.season === season) return rec.sideSnaps > 0 && rec.snaps / rec.sideSnaps >= STARTER_SHARE;
  return rec.started.includes(season);
}

/** His record carried into `season`: the season before closed into `started` (the one before `season` kept). */
function rolled(rec: SeasonStarts | undefined, season: number): SeasonStarts {
  if (rec === undefined) return { season, snaps: 0, sideSnaps: 0, charted: {}, started: [] };
  if (rec.season >= season) return rec;
  const started = [...rec.started, ...(startedIn(rec, rec.season) ? [rec.season] : [])].filter((s) => s >= season - 1);
  return { season, snaps: 0, sideSnaps: 0, charted: {}, started };
}

/** The games a players' week step sees, as `DayStepContext.games` holds them. */
type DayGames = readonly { readonly game: { readonly home: TeamId; readonly away: TeamId }; readonly extras?: unknown }[];

/**
 * Count one regular-season day's games into the starts records (§12.4.3, "lost his job"): for each
 * team in a game, each man on its 53 takes his side from the chart key that lists him at the game
 * (the team's chart as it stands, before the week's rebuild), else from where most of his snaps came
 * (`aging.ts` `weekSide`), never his listed position; his snaps on that side, and that side's busiest
 * man's snaps for the team in the game, are added, and the key is counted for his review's profile. A
 * man on no key with no snap (out hurt, off the chart) counts nothing that game. Other days: unchanged.
 */
export function countStarts(memory: PlayerMemory, at: CalendarStamp, teams: readonly Team[], games: DayGames): PlayerMemory {
  if (at.phase !== "REGULAR_SEASON" || games.length === 0) return memory;
  const starts: Record<string, SeasonStarts> = { ...(memory.starts ?? {}) };
  const byTeam = new Map(teams.map((t) => [String(t.id), t]));
  for (const g of games) {
    const reports = ((g.extras as { participation?: readonly GameParticipation[] } | undefined)?.participation) ?? [];
    for (const teamId of [g.game.home, g.game.away]) {
      const team = byTeam.get(String(teamId));
      if (team === undefined) continue;
      const own = reports.filter((r) => String(r.team) === String(teamId));
      const busiest = { offense: 0, defense: 0, special: 0 };
      const mine = new Map<string, GameParticipation[]>();
      for (const r of own) {
        for (const side of ["offense", "defense", "special"] as const) busiest[side] = Math.max(busiest[side], r.snaps[side]);
        const list = mine.get(String(r.player));
        if (list === undefined) mine.set(String(r.player), [r]); else list.push(r);
      }
      const spots = chartSpots(team);
      for (const id of team.roster) {
        const key = spots.get(String(id));
        const his = mine.get(String(id)) ?? [];
        const side = weekSide(key, his);
        if (side === undefined) continue;
        const rec = rolled(starts[String(id)], at.season);
        const charted: Partial<Record<Position, number>> = {};
        for (const pos of SPOT_ORDER) {
          const n = (rec.charted[pos] ?? 0) + (pos === key ? 1 : 0);
          if (n > 0) charted[pos] = n;
        }
        starts[String(id)] = {
          season: rec.season,
          snaps: rec.snaps + his.reduce((n, r) => n + r.snaps[side], 0),
          sideSnaps: rec.sideSnaps + busiest[side],
          charted,
          started: rec.started,
        };
      }
    }
  }
  return { ...memory, starts };
}

/** The key his team charted him at most in this regular season (ties: the first in `SPOT_ORDER`), if any. */
export function mostCharted(rec: SeasonStarts | undefined, season: number): Position | undefined {
  if (rec === undefined || rec.season !== season) return undefined;
  let best: Position | undefined, most = 0;
  for (const pos of SPOT_ORDER) {
    const n = rec.charted[pos] ?? 0;
    if (n > most) { best = pos; most = n; }
  }
  return best;
}

/** His best profile: where his overall (carry counted) is highest (ties: the first in `SPOT_ORDER`). */
export function bestProfile(player: PlayerState): Position {
  let best: Position = SPOT_ORDER[0]!, top = -Infinity;
  for (const pos of SPOT_ORDER) {
    const v = overallWithCarryAt(player, pos);
    if (v > top) { best = pos; top = v; }
  }
  return best;
}

/**
 * His review for the year `season` (§12.4.3), taken at the IMMEDIATE moment: the profile his team
 * charted him at most that regular season, else his best; his overall there; and the fall since the
 * review before (`last`, of the season before), judged at that review's profile, so the same profile
 * is used both years; 0 with no review the season before. TRUE ratings (NEW-1, typed yes 2026-11-14).
 */
export function reviewOf(player: PlayerState, season: number, starts: SeasonStarts | undefined, last: RetirementReview | undefined): RetirementReview {
  const profile = mostCharted(starts, season) ?? bestProfile(player);
  const fall = last !== undefined && last.season === season - 1 ? Math.max(0, last.overall - overallWithCarryAt(player, last.profile)) : 0;
  return { season, profile, overall: overallWithCarryAt(player, profile), fall };
}

/**
 * A LONG or MAJOR injury dated in the league year `season` (`leagueYear`: from its opening, OFF_RESET_FA
 * of the calendar season before, to the end of `season`'s OFF_EVAL) and no later than `to` (public:
 * his injury report and history).
 */
function longInjuryIn(history: readonly PastInjury[] | undefined, current: PlayerState["condition"]["injury"], season: number, to: CalendarStamp): boolean {
  const long = (band: InjuryBand) => band === "LONG" || band === "MAJOR";
  const inside = (s: CalendarStamp) => leagueYear(s) === season && compareStamps(s, to) <= 0;
  if (current !== undefined && long(current.band) && inside(current.since)) return true;
  return (history ?? []).some((h) => long(h.band) && inside(h.at));
}

/**
 * The cash still owed on his deals with `team` from the league year `at` counts in (`transactionYear`):
 * each open deal's real years from then on, base salary and roster, workout and per-game bonuses
 * (CHOSEN: the whole year's; the signing bonus was paid when he signed), less that year's bonuses
 * already earned at `at` (`earnedBonuses`, the money path's own rule: at SLOW the roster bonus, at LATE
 * the roster and workout bonus). Money ahead is what he gives up by retiring, and a bonus already paid
 * is his either way (no clawback; the money thread, ADR-087 §12.9's AB8 note).
 */
export function cashOwed(contracts: readonly PlayerContract[] | undefined, player: PlayerId, team: TeamId, at: CalendarStamp): number {
  const year = transactionYear(at);
  let owed = 0;
  for (const c of contracts ?? []) {
    if (c.ended || String(c.player) !== String(player) || String(c.team) !== String(team)) continue;
    for (const y of c.years) {
      if (y.season < year || y.voidYear) continue;
      owed += y.baseSalary + (y.rosterBonus ?? 0) + (y.workoutBonus ?? 0) + (y.perGameRosterBonus ?? 0);
      if (y.season === year) owed -= earnedBonuses(y, at);
    }
  }
  return owed;
}

/**
 * Has he a deal for the coming season (§12.14)? A deal of his with any team, not ended, with a real
 * (not void) year in the season after the one reviewed. A free agent has none; nor has a signed man
 * in his deal's last year at IMMEDIATE (before the league year turns, when the deal runs out).
 */
export function hasDealAhead(contracts: readonly PlayerContract[] | undefined, player: PlayerId, season: number): boolean {
  return (contracts ?? []).some((c) => c.ended === undefined && String(c.player) === String(player)
    && c.years.some((y) => !y.voidYear && y.season > season));
}

/** One man's inputs at a moment, every one from his own record (§12.4.3; with `freeAgents`, §12.14's too). */
export function retirementInputs(o: {
  readonly player: PlayerState; readonly memory: PlayerMemory; readonly at: CalendarStamp; readonly season: number;
  readonly contracts?: readonly PlayerContract[]; readonly cap: CapForSeason; readonly freeAgents?: boolean;
}): RetirementInputs {
  const { player: p, memory, at, season } = o;
  const id = String(p.bio.id);
  const review = memory.lastReview?.[id];
  const starts = memory.starts?.[id];
  const owed = p.teamId === undefined ? 0 : cashOwed(o.contracts, p.bio.id, p.teamId, at) / o.cap(transactionYear(at));
  return {
    // His age in the season reviewed, as the REAL a(age) table and the reader band him: everyone turns
    // a year older between the summer and camp (`turnYear`), so at LATE (the next season's camp) that
    // is one less than `bio.age`, and each of a year's three moments reads the same band.
    age: p.bio.age - (at.season - season),
    // "This league year" (CHOSEN): the league year the season reviewed was played in (`leagueYear`),
    // up to today. One window a reviewed year, so the next year's does not overlap it: an injury
    // between the new league year and camp counts in the next year's review, not at LATE.
    longInjury: longInjuryIn(memory.injuries[id], p.condition.injury, season, at),
    ratingFall: review !== undefined && review.season === season ? review.fall : 0,
    credited: seasonsIn(p, season),
    lostJob: startedIn(starts, season - 1) && !startedIn(starts, season),
    owed,
    // §12.14: a free agent has no deal ahead; a signed man has none when every live deal of his ends
    // with the season reviewed. A signed man with no deal book at all (a test league) has one.
    ...(o.freeAgents === true ? { noDealAhead: p.teamId === undefined || (o.contracts !== undefined && !hasDealAhead(o.contracts, p.bio.id, season)) } : {}),
  };
}

// ---------------------------------------------------------------------------------------------
// The moments' step.
// ---------------------------------------------------------------------------------------------

/** The random stream the moments draw from (then `retire/<season>/<timing>`, then the player's id). */
export const RETIREMENT_STREAM = "franchise:retirement";

export interface OwnRetirementInput {
  readonly people: LeaguePeople;
  /** Today: one of the three moments (`ownMoment`). */
  readonly at: CalendarStamp;
  readonly timing: OwnTiming;
  readonly seed: string;
  readonly rules: LeagueRules;
  /** The cap by season, for money ahead (the league year's; `flatCap(rules)` when the walk has none). */
  readonly cap: CapForSeason;
  /** Test hook: the chance model's values. */
  readonly chance?: RetirementChanceModel;
  /** §12.14: free agents weigh it too (the no-deal-ahead term, `FREE_AGENT_CHANCE` unless `chance`). Default off. */
  readonly freeAgents?: boolean;
  /** §12.15: the stop chance when his own team lets him go (`LET_GO_STOP`), at SLOW only. Default off. */
  readonly letGoStop?: boolean;
  /** §12.16: the push to retire after injuries (`HURT_RETIRE`), group totals held. Default off. */
  readonly hurtRetire?: boolean;
  /** §12.19: the age table fitted per man with a deal (`RETIREMENT_CHANCE_DEALS`, `FREE_AGENT_CHANCE_DEALS` with `freeAgents`) unless `chance`. Default off. */
  readonly dealRates?: boolean;
  /** ADR-105 §7: each man's own push on his log-odds, group totals held (`pushEach`). Default none. */
  readonly push?: (p: PlayerState) => number;
  /** ADR-085 step 15 part 3 (`LeagueYearConfig.seasonRoom`): a retirement before June 1 is filed after it, his bonus split over two years. Default off. */
  readonly filedAfterJune1?: boolean;
}

export interface OwnRetirementResult {
  readonly people: LeaguePeople;
  readonly events: FranchiseEvent[];
  /** The dead money booked today (also in `people.deadMoney`). */
  readonly charges: DeadMoneyCharge[];
}

/**
 * Did his own team let him go today (§12.15)? A deal of his, not a practice-squad deal, ended EXPIRED or
 * VOIDED at OFF_RESET_FA of today's calendar season, whose average cap hit over its real years is
 * `LET_GO_STOP.minCapShare` of the cap (of the league year it was signed in) or more.
 */
function letGoToday(contracts: readonly PlayerContract[] | undefined, id: string, at: CalendarStamp, cap: CapForSeason): boolean {
  return (contracts ?? []).some((c) => {
    if (String(c.player) !== id || c.kind === "PRACTICE_SQUAD" || c.ended === undefined) return false;
    if (!(c.ended.reason === "EXPIRED" || c.ended.reason === "VOIDED") || c.ended.at.season !== at.season || c.ended.at.phase !== "OFF_RESET_FA") return false;
    const real = c.years.filter((y) => !y.voidYear);
    const apy = real.reduce((t, y) => t + y.capHit, 0) / Math.max(1, real.length);
    return apy / cap(leagueYear(c.signedAt)) >= LET_GO_STOP.minCapShare;
  });
}

/**
 * Was he hurt in the season `season` (§12.16)? An injury of his history, not DAY_TO_DAY, dated in the
 * regular season of that league year (`leagueYear`) and no later than `to`.
 */
export function hurtThisSeason(history: readonly PastInjury[] | undefined, season: number, to: CalendarStamp): boolean {
  return (history ?? []).some((h) => h.band !== "DAY_TO_DAY" && h.at.phase === "REGULAR_SEASON" && leagueYear(h.at) === season && compareStamps(h.at, to) <= 0);
}

/**
 * The push (§12.16) on one group: each hurt man's log-odds rise by `logit`, then one shift c >= 0 (bisection,
 * 60 steps on [0, 30]) comes off every man's log-odds so the group's mean chance is what it was. Chances of
 * 0 or 1 stay. Returns new chances in the same order; nobody hurt (or nobody movable) changes nothing.
 */
export function pushHurt(chances: readonly number[], hurt: readonly boolean[], logit: number): number[] {
  const movable = (p: number) => p > 0 && p < 1;
  if (!chances.some((p, i) => movable(p) && hurt[i] === true)) return [...chances];
  const odds = chances.map((p) => (movable(p) ? Math.log(p / (1 - p)) : 0));
  const at = (c: number): number[] => chances.map((p, i) => (movable(p) ? 1 / (1 + Math.exp(-(odds[i]! + (hurt[i] === true ? logit : 0) - c))) : p));
  const mean = (xs: readonly number[]) => xs.reduce((t, x) => t + x, 0) / Math.max(1, xs.length);
  const target = mean(chances);
  let lo = 0;
  let hi = 30;
  for (let k = 0; k < 60; k++) {
    const mid = (lo + hi) / 2;
    if (mean(at(mid)) > target) lo = mid;
    else hi = mid;
  }
  return at((lo + hi) / 2);
}

/** Push every group of `items` (by `key`) with `pushHurt`; chances come back in the items' order. */
function pushGroups(items: readonly { readonly key: string; readonly chance: number; readonly hurt: boolean }[]): number[] {
  const groups = new Map<string, number[]>();
  items.forEach((it, i) => groups.set(it.key, [...(groups.get(it.key) ?? []), i]));
  const out = items.map((it) => it.chance);
  for (const idx of groups.values()) {
    const pushed = pushHurt(idx.map((i) => items[i]!.chance), idx.map((i) => items[i]!.hurt), HURT_RETIRE.logit);
    idx.forEach((i, k) => { out[i] = pushed[k]!; });
  }
  return out;
}

/**
 * ADR-105 §7: each man's own push on one group: his log-odds move by it, then one shift comes off every man's so the
 * group's mean chance is what it was (bisection, 60 steps, between the least push and the most). Chances of 0 or 1
 * stay. Returns new chances in the same order; equal pushes change nothing.
 */
export function pushEach(chances: readonly number[], pushes: readonly number[]): number[] {
  const movable = (p: number) => p > 0 && p < 1;
  const own = pushes.filter((_, i) => movable(chances[i]!));
  let lo = Math.min(...own);
  let hi = Math.max(...own);
  if (own.length === 0 || lo === hi) return [...chances];
  const odds = chances.map((p, i) => (movable(p) ? Math.log(p / (1 - p)) + pushes[i]! : 0));
  const at = (c: number): number[] => chances.map((p, i) => (movable(p) ? 1 / (1 + Math.exp(c - odds[i]!)) : p));
  const sum = (xs: readonly number[]) => xs.reduce((t, x) => t + x, 0);
  const target = sum(chances);
  for (let k = 0; k < 60; k++) {
    const mid = (lo + hi) / 2;
    if (sum(at(mid)) > target) lo = mid;
    else hi = mid;
  }
  return at((lo + hi) / 2);
}

/** Push every group of `items` (by `key`) with `pushEach`; chances come back in the items' order. */
function pushEachGroup(items: readonly { readonly key: string; readonly chance: number; readonly push: number }[]): number[] {
  const groups = new Map<string, number[]>();
  items.forEach((it, i) => { (groups.get(it.key) ?? groups.set(it.key, []).get(it.key)!).push(i); });
  const out = items.map((it) => it.chance);
  for (const idx of groups.values()) {
    const pushed = pushEach(idx.map((i) => items[i]!.chance), idx.map((i) => items[i]!.push));
    idx.forEach((i, k) => { out[i] = pushed[k]!; });
  }
  return out;
}

/** The men who weigh retiring, not prospects, on a team or free agents, in player-id order. */
function weighers(people: LeaguePeople): PlayerState[] {
  const free = new Set(people.freeAgents.map(String));
  return people.players
    .filter((p) => p.bio.draft !== "PROSPECT" && (p.teamId !== undefined || free.has(String(p.bio.id))))
    .sort((a, b) => (String(a.bio.id) < String(b.bio.id) ? -1 : String(a.bio.id) > String(b.bio.id) ? 1 : 0));
}

/** The memory with every one of `men` reviewed for `season` (`reviewOf`), as the IMMEDIATE moment keeps it. */
function reviewed(memory: PlayerMemory, men: readonly PlayerState[], season: number): PlayerMemory {
  const lastReview: Record<string, RetirementReview> = { ...(memory.lastReview ?? {}) };
  for (const p of men) {
    const id = String(p.bio.id);
    lastReview[id] = reviewOf(p, season, memory.starts?.[id], memory.lastReview?.[id]);
  }
  return { ...memory, lastReview };
}

/** The chance model the options ask for. */
function modelOf(input: Pick<OwnRetirementInput, "chance" | "freeAgents" | "dealRates">): RetirementChanceModel {
  if (input.chance) return input.chance;
  if (input.dealRates === true) return input.freeAgents === true ? FREE_AGENT_CHANCE_DEALS : RETIREMENT_CHANCE_DEALS;
  return input.freeAgents === true ? FREE_AGENT_CHANCE : RETIREMENT_CHANCE;
}

/**
 * Each man's chance after the options' pushes, in the men's order: `chance` as the model gives it, then the hurt push
 * (`hurtRetire`) and each man's own (`push`), each with its groups' means held. `season` is the season reviewed.
 */
function pushedChances(
  men: readonly PlayerState[], chance: (p: PlayerState) => number, memory: PlayerMemory, season: number,
  input: Pick<OwnRetirementInput, "at" | "hurtRetire" | "push">,
): number[] {
  const kindOf = (p: PlayerState) => (p.teamId === undefined ? "free" : startedIn(memory.starts?.[String(p.bio.id)], season) ? "starter" : "other");
  const ageOf = (p: PlayerState) => p.bio.age - (input.at.season - season);
  let chances = men.map(chance);
  if (input.hurtRetire === true) {
    chances = pushGroups(men.map((p, i) => {
      const band = bandFrom(ageOf(p), HURT_RETIRE.fromAge);
      const id = String(p.bio.id);
      return { key: band < 0 ? `none/${id}` : `${band}/${kindOf(p)}`, chance: chances[i]!, hurt: band >= 0 && hurtThisSeason(memory.injuries[id], season, input.at) };
    }));
  }
  if (input.push !== undefined) {
    const { push } = input;
    chances = pushEachGroup(men.map((p, i) => ({ key: `${bandLabel(ageOf(p))}/${kindOf(p)}`, chance: chances[i]!, push: push(p) })));
  }
  return chances;
}

/** The age bands of the stop chance and the hurt push (29-30, 31-32, 33 and over; -1 under `from`). */
const bandFrom = (age: number, from: number): number => (age < from ? -1 : age >= 33 ? 2 : age >= 31 ? 1 : 0);

/** The age table's own bands (`RETIREMENT_CHANCE.byAge`), every age, for each man's own push. */
const bandLabel = (age: number): string => {
  const bands = RETIREMENT_CHANCE.byAge;
  return (bands.find((b) => b.upTo === null || age <= b.upTo) ?? bands[bands.length - 1]!).label;
};

/**
 * ADR-105 §7: each man's chance of retiring by his own choice over the year whose regular season has just ended, by
 * player id, with the inputs behind it, for the retirement watch, which opens before the year's first moment: read as
 * that moment will read it (its review taken here and not kept), with the options' pushes.
 */
export function yearlyChances(input: Omit<OwnRetirementInput, "timing" | "seed" | "rules" | "letGoStop">): Map<string, { readonly chance: number; readonly inputs: RetirementInputs }> {
  const men = weighers(input.people);
  const season = input.at.season;
  const memory = reviewed(input.people.playerMemory ?? emptyMemory(), men, season);
  const model = modelOf(input);
  const inputs = new Map(men.map((p) => [p, inputsOf(p, memory, season, input)]));
  const chances = pushedChances(men, (p) => retirementChance(inputs.get(p)!, model), memory, season, input);
  return new Map(men.map((p, i) => [String(p.bio.id), { chance: chances[i]!, inputs: inputs.get(p)! }]));
}

const inputsOf = (p: PlayerState, memory: PlayerMemory, season: number, input: Pick<OwnRetirementInput, "people" | "at" | "cap" | "freeAgents">): RetirementInputs => retirementInputs({
  player: p, memory, at: input.at, season, ...(input.people.contracts ? { contracts: input.people.contracts } : {}), cap: input.cap,
  ...(input.freeAgents === true ? { freeAgents: true } : {}),
});

/**
 * One own-choice moment (§12.4.2-12.4.4). At IMMEDIATE every man is reviewed first (`reviewOf`, kept
 * in `PlayerMemory.lastReview`). Then each man not a prospect, on a team or a free agent, retires
 * with this moment's share of his yearly chance, drawn on his own fork. A signed man's money goes
 * through `retire()`; he leaves his team's lists; a free agent leaves `freeAgents`; everyone who goes
 * leaves `players` and the memory (`forget`). Events go in player-id order.
 */
export function ownRetirements(input: OwnRetirementInput): OwnRetirementResult {
  const { people, at, timing } = input;
  const season = reviewSeason(at, timing);
  const free = new Set(people.freeAgents.map(String));
  const candidates = weighers(people);
  const held: PlayerMemory = people.playerMemory ?? emptyMemory();
  const memory = timing === "IMMEDIATE" ? reviewed(held, candidates, season) : held;
  const root = createRng(input.seed, RETIREMENT_STREAM).fork(`retire/${at.season}/${timing}`);
  const gone: PlayerState[] = [];
  const model = modelOf(input);
  const moment = (p: PlayerState): number => momentChance(retirementChance(inputsOf(p, memory, season, input), model), timing);
  const hurtOf = (p: PlayerState): boolean => hurtThisSeason(memory.injuries[String(p.bio.id)], season, at);
  // The stop chance's own bands are fixed at 29 (§12.15), the hurt push's start at `HURT_RETIRE.fromAge` (§12.16),
  // so changing one never moves the other.
  const ageOf = (p: PlayerState): number => p.bio.age - (at.season - season);
  const chances = pushedChances(candidates, moment, memory, season, input);
  candidates.forEach((p, i) => { if (root.fork(String(p.bio.id)).next() < chances[i]!) gone.push(p); });
  if (input.letGoStop === true && timing === "SLOW") {
    const sroot = createRng(input.seed, RETIREMENT_STREAM).fork(`stop/${at.season}`);
    const already = new Set(gone.map((p) => String(p.bio.id)));
    const stops: { readonly p: PlayerState; readonly key: string; readonly chance: number; readonly hurt: boolean }[] = [];
    for (const p of candidates) {
      const id = String(p.bio.id);
      if (already.has(id) || !free.has(id) || !letGoToday(people.contracts, id, at, input.cap)) continue;
      const band = bandFrom(ageOf(p), 29);
      const starter = startedIn(memory.starts?.[id], season);
      const q = band < 0 ? 0 : starter ? LET_GO_STOP.starters[band]! : LET_GO_STOP.rest[band]!;
      stops.push({ p, key: `${band}/${starter ? "starter" : "other"}`, chance: q, hurt: input.hurtRetire === true && bandFrom(ageOf(p), HURT_RETIRE.fromAge) >= 0 && hurtOf(p) });
    }
    const { push } = input;
    const hurtPushed = input.hurtRetire === true ? pushGroups(stops) : stops.map((s) => s.chance);
    const qs = push === undefined ? hurtPushed : pushEachGroup(stops.map((s, i) => ({ key: s.key, chance: hurtPushed[i]!, push: push(s.p) })));
    stops.forEach((s, i) => { if (qs[i]! > 0 && sroot.fork(String(s.p.bio.id)).next() < qs[i]!) gone.push(s.p); });
  }
  if (gone.length === 0) {
    return { people: memory === people.playerMemory ? people : { ...people, playerMemory: memory }, events: [], charges: [] };
  }

  const ids = new Set(gone.map((p) => String(p.bio.id)));
  const book = people.contracts ? [...people.contracts] : undefined;
  const dead = people.contracts ? [...(people.deadMoney ?? [])] : undefined;
  const charges: DeadMoneyCharge[] = [];
  const events: FranchiseEvent[] = [];
  for (const p of gone) {
    const team = p.teamId;
    if (team !== undefined && book && dead) charges.push(...retire(book, dead, p.bio.id, team, at, input.filedAfterJune1).charges);
    events.push({ type: "PLAYER_RETIRED", payload: { player: p.bio.id, timing, reason: "OWN_CHOICE", ...(team === undefined ? {} : { team }) } });
  }
  const keep = (list: readonly PlayerId[]) => list.filter((id) => !ids.has(String(id)));
  const touches = (list: readonly PlayerId[] | undefined) => list !== undefined && list.some((id) => ids.has(String(id)));
  const teams = people.teams.map((t) => {
    const chart = Object.values(t.depthChart).some((list) => touches(list));
    if (!touches(t.roster) && !touches(t.practiceSquad) && !touches(t.reserve) && !chart) return t;
    const depthChart: Team["depthChart"] = {};
    for (const [pos, list] of Object.entries(t.depthChart) as [Position, PlayerId[]][]) depthChart[pos] = keep(list);
    return {
      ...t, roster: keep(t.roster), depthChart,
      ...(t.practiceSquad ? { practiceSquad: keep(t.practiceSquad) } : {}),
      ...(t.reserve ? { reserve: keep(t.reserve) } : {}),
    };
  });
  return {
    people: {
      ...people,
      teams,
      players: people.players.filter((p) => !ids.has(String(p.bio.id))),
      freeAgents: keep(people.freeAgents),
      ...(book ? { contracts: book } : {}),
      ...(dead ? { deadMoney: dead } : {}),
      playerMemory: forget(memory, ids),
    },
    events,
    charges,
  };
}
