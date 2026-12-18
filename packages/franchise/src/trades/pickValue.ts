/**
 * ADR-095 §4 and §4b: what a draft pick is worth to a GM.
 *
 * Owner's rulings (2026-11-07 14:20Z, 14:37Z, 14:59Z):
 * - OBJECTIVE, the same for every GM: the Market chart (what teams pay each other for picks) and the
 *   Surplus chart (what the man a slot usually becomes gives over his rookie deal), weighed by his
 *   front-office style (owner, 2026-12-16: traditional toward Market, analytic toward Surplus); the
 *   class grade of that draft; and the time preference (a pick in a later draft is worth less).
 * - SUBJECTIVE, his own: one permanent GM curve (one of `GM_CURVES`), the team's course (rebuilding
 *   values picks more, contending less), his future-pick dial, and (in the market, step 5) his error.
 *
 * Value is in "first-overall picks": the objective value of pick 1 this year is 1.
 *
 * Numbers and where they come from:
 * - MARKET: COUNTED. Fitted to the 338 two-team, picks-only trades of 2011-2025 whose every pick was in
 *   that year's draft with its number known (nflverse nfldata `trades.csv`), so each side's total
 *   value matches: m(n) = exp(-0.08 (n-1)^0.78); typical miss in a trade's balance about 10%. From
 *   pick 5 down it matches the modern market chart (ADR-095 §4c names it) within 1-3 points when scaled at pick 32 (ADR-095 §4c);
 *   at the very top the fit is flat (few real trades hold picks 1-4), so picks 1-4 follow that chart's own
 *   step from pick 5 to pick 1 (1,000 against 468, as the owner gave them, 2026-12-16), straight in
 *   logs between (CHOSEN). Scaled so pick 1 = 1.
 * - FUTURE_DISCOUNT: COUNTED. Fitted on the 106 such trades that carried a later draft's pick, its slot
 *   taken as the middle of its round: 0.43 a year. On the Market curve that makes next year's
 *   mid-first worth about this year's 44th pick and next year's mid-second about this year's 82nd: the
 *   reported rule of thumb, "about a round lower", holds.
 * - SURPLUS (ADR-095 §4c, replacing the Production chart): COUNTED for the real NFL, a STAND-IN until
 *   our own league's drafts are measured. For each drafted man of 2011-2018 (OverTheCap contracts,
 *   nflverse `historical_contracts.parquet` of 2026-10-23, 2,004 men), his rookie years (five in the
 *   first round, the option year, four after) valued at his next deal's share of the cap (none: 0),
 *   less his rookie deal's share: the mean by slot band, in cap shares over the rookie deal.
 * - OLD_SCHOOL: the old 1990s trade chart's points (ADR-095 §4c names it) at picks 1, 5, 16, 32 and 64 as the owner gave them
 *   (2026-12-16 22:40Z); after 64 down to "a few points" (2) at the last pick, straight in logs (CHOSEN).
 * - The 80/20 blend (owner: keep it, 22:53Z), the style's weight between Market and Surplus, the GM
 *   curves' shapes and how common each is, the course tilt and the dial: CHOSEN, to be tuned at the
 *   many-season check (ADR-095 §10 step 7).
 * - Class strength: COUNTED spread (whole classes sd 6.1% of the mean, first rounds 12.6%); the
 *   letter cutoffs are CHOSEN.
 */
import { createRng, type StaffState, type TeamDirection } from "@ff/contracts";
import { clamp, normal } from "../staff/world.js";

/** The picks of a seven-round draft with compensatory picks, at most (ADR-086). */
export const PICK_COUNT = 262;

const curve = (a: number, b: number) => (n: number): number => Math.exp(-a * Math.pow(Math.max(0, n - 1), b));
const fitted = curve(0.08, 0.78);
/** The modern market chart's pick 1 over its pick 5 (owner's figures). */
const HILL_TOP = 1000 / 468;
const HILL_SCALE = 1 / (fitted(5) * HILL_TOP);

/** COUNTED (see the file's note): what teams pay each other for pick n, pick 1 = 1; picks 1-4 on the modern chart's step. */
export const marketValue = (n: number): number =>
  n >= 5 ? fitted(n) * HILL_SCALE : Math.pow(HILL_TOP, (5 - Math.max(1, n)) / 4) * fitted(5) * HILL_SCALE;

/** Logs straight between (pick, value) points; flat past the last point. */
const between = (points: readonly (readonly [number, number])[]) => (n: number): number => {
  if (n <= points[0]![0]) return points[0]![1];
  for (let i = 1; i < points.length; i++) {
    const [n1, v1] = points[i]!;
    if (n <= n1) {
      const [n0, v0] = points[i - 1]!;
      return Math.exp(Math.log(v0) + (Math.log(v1) - Math.log(v0)) * (n - n0) / (n1 - n0));
    }
  }
  return points[points.length - 1]![1];
};

/**
 * COUNTED, real NFL stand-in (the file's note): a slot band's mean surplus over the rookie deal, in
 * shares of the cap, at the band's middle pick. [first pick, last pick, surplus].
 */
export const SURPLUS_BANDS: readonly (readonly [number, number, number])[] = [
  [1, 2, 0.1947], [3, 5, 0.1608], [6, 10, 0.1877], [11, 16, 0.1902], [17, 24, 0.1138], [25, 32, 0.1120],
  [33, 48, 0.1245], [49, 64, 0.0885], [65, 96, 0.0756], [97, 128, 0.0362], [129, 160, 0.0346],
  [161, 192, 0.0199], [193, 224, 0.0085], [225, 262, 0.0085],
];
const surplusShare = between(SURPLUS_BANDS.map(([a, b, v]) => [(a + b) / 2, v] as const));
/** Pick n's surplus over its rookie deal, in shares of the cap (real NFL stand-in). */
export const surplusCapShare = (n: number): number => surplusShare(n);
/** The Surplus chart, pick 1 = 1. */
export const surplusValue = (n: number): number => surplusShare(n) / surplusShare(1);

/** COUNTED: the market's markdown for each year a pick's draft is further away. */
export const FUTURE_DISCOUNT = 0.43;

/** The shares of the objective blend and of a GM's own curve (owner: keep the 80/20). CHOSEN. */
export const BLEND = { objective: 0.8, gmCurve: 0.2 } as const;
/** The Market chart's weight in the objective blend, from fully traditional (style 0) to fully analytic (100). CHOSEN. */
export const MARKET_WEIGHT = { traditional: 0.7, analytic: 0.3 } as const;

/** The Market chart's weight for a GM of this style (0..100); the rest is the Surplus chart's. */
export const marketWeight = (style = 50): number =>
  MARKET_WEIGHT.traditional + (MARKET_WEIGHT.analytic - MARKET_WEIGHT.traditional) * Math.min(100, Math.max(0, style)) / 100;

/** The objective value of pick n in this year's draft, for a GM of this style (the middle by default). */
export const objectiveValue = (n: number, style = 50): number =>
  marketWeight(style) * marketValue(n) + (1 - marketWeight(style)) * surplusValue(n);

/** The old 1990s chart's points (the file's note). */
const JOHNSON = between([[1, 3000], [5, 1700], [16, 1000], [32, 590], [64, 270], [262, 2]]);

const SLOTS = Array.from({ length: PICK_COUNT }, (_, i) => i + 1);
const OBJECTIVE_TOTAL = SLOTS.reduce((s, n) => s + objectiveValue(n), 0);
const objectiveMiddle = (n: number): number => objectiveValue(n);
const bump = (center: number, width: number) => (n: number): number =>
  Math.exp(-((Math.log(n) - Math.log(center)) ** 2) / (2 * width * width));

/**
 * The GM curve variations (owner's 14:37Z ruling: each GM is permanently assigned one). Each is a raw
 * shape over the picks, scaled so the whole draft adds up to the objective's total: a curve moves value
 * between rounds, never adds to the draft. Shapes and shares are CHOSEN.
 */
export const GM_CURVES = {
  /** The owner's curve 1: early picks gold, late picks filler (steeper than the market). */
  TOP_HEAVY: { share: 0.17, raw: curve(0.12, 0.78) },
  /** The old 1990s chart (owner, 2026-12-16 22:40Z): the old-school baseline. */
  OLD_SCHOOL: { share: 0.08, raw: JOHNSON },
  /** The owner's curve 2: rounds 2-4 best, the top and the late rounds overrated (value per rookie dollar). */
  MIDDLE_ROUNDS: { share: 0.15, raw: bump(70, 0.75) },
  /** Only a top-ten pick changes a franchise. */
  TOP_TEN_OR_BUST: { share: 0.07, raw: curve(0.35, 0.7) },
  /** Rounds 2 and 3 are where starters are found. */
  DAY_TWO: { share: 0.15, raw: bump(64, 0.4) },
  /** His scouts find starters in rounds 5-7. */
  LATE_ROUND_FINDER: { share: 0.07, raw: (n: number) => 0.5 * objectiveMiddle(n) + bump(190, 0.3)(n) * 0.3 },
  /** More picks beat better picks. */
  VOLUME: { share: 0.06, raw: curve(0.004, 1) },
  /** No strong opinion: the objective numbers. */
  EVEN_HANDED: { share: 0.25, raw: objectiveMiddle },
} as const;

export type GmCurve = keyof typeof GM_CURVES;
export const GM_CURVE_NAMES = Object.keys(GM_CURVES) as GmCurve[];

const SCALE: Record<GmCurve, number> = Object.fromEntries(GM_CURVE_NAMES.map((k) => {
  const total = SLOTS.reduce((s, n) => s + GM_CURVES[k].raw(n), 0);
  return [k, OBJECTIVE_TOTAL / total];
})) as Record<GmCurve, number>;

/** A GM curve's value of pick n, scaled to the objective's whole-draft total. */
export const gmCurveValue = (k: GmCurve, n: number): number => GM_CURVES[k].raw(n) * SCALE[k];

/** The open rating key that holds a GM's curve (its index in `GM_CURVE_NAMES`) and his future-pick dial. */
export const PICK_CURVE = "pickCurve";
export const FUTURE_PICK_DIAL = "futurePickDiscount";
export const PICK_CURVE_STREAM = "franchise:pickCurve";
export const FUTURE_DIAL_STREAM = "franchise:futurePickDiscount";

/** The curves analytic GMs lean toward (flatter: more picks, the middle rounds) and traditional GMs toward. CHOSEN. */
export const ANALYTIC_CURVES: readonly GmCurve[] = ["VOLUME", "DAY_TWO", "MIDDLE_ROUNDS"];
export const TRADITIONAL_CURVES: readonly GmCurve[] = ["TOP_HEAVY", "OLD_SCHOOL", "TOP_TEN_OR_BUST"];

/**
 * His drawn curve. Pure: the same man and seed always give the same curve. His front-office style
 * (0..100; absent, the middle) leans the shares: at 100 the analytic curves' shares double and the
 * traditional ones' vanish, at 0 the other way, at 50 the shares as listed (ADR-095 §4c).
 */
export function drawPickCurve(s: Pick<StaffState, "id">, seed: string, style = 50): GmCurve {
  const u = createRng(seed, PICK_CURVE_STREAM).fork(String(s.id)).next();
  const lean = (Math.min(100, Math.max(0, style)) - 50) / 50;
  const share = (k: GmCurve) => GM_CURVES[k].share * (ANALYTIC_CURVES.includes(k) ? 1 + lean : TRADITIONAL_CURVES.includes(k) ? 1 - lean : 1);
  const total = GM_CURVE_NAMES.reduce((t, k) => t + share(k), 0);
  let acc = 0;
  for (const k of GM_CURVE_NAMES) { acc += share(k) / total; if (u < acc) return k; }
  return "EVEN_HANDED";
}

/** His curve: the one he holds, or the draw. */
export function pickCurveOf(s: Pick<StaffState, "id" | "attributes">, seed: string, style = 50): GmCurve {
  const held = s.attributes[PICK_CURVE];
  return held !== undefined && GM_CURVE_NAMES[held] !== undefined ? GM_CURVE_NAMES[held]! : drawPickCurve(s, seed, style);
}

/**
 * His future-pick dial: the power on the objective discount (1 = the market's markdown; under 1
 * patient, over 1 in a hurry). Centered on 1, leaning with his win-now lean (0..100): each 10 points
 * of lean above 50 adds 0.04; each 10 points of front-office style above 50 takes 0.04 off (analytic
 * GMs are more patient, ADR-095 §4c); spread 0.15; kept within 0.5..1.5. CHOSEN. The hot seat acts
 * when the pick is valued (`PickValueInput.pressure`), not here.
 */
export function drawFuturePickDial(s: Pick<StaffState, "id">, seed: string, winNowLean = 50, style = 50): number {
  const rng = createRng(seed, FUTURE_DIAL_STREAM).fork(String(s.id));
  return Math.round(clamp(1 + (winNowLean - 50) * 0.004 - (style - 50) * 0.004 + 0.15 * normal(rng), 0.5, 1.5) * 100) / 100;
}

export function futurePickDialOf(s: Pick<StaffState, "id" | "attributes">, seed: string, winNowLean = 50, style = 50): number {
  const held = s.attributes[FUTURE_PICK_DIAL];
  return held !== undefined ? held : drawFuturePickDial(s, seed, winNowLean, style);
}

/** How much the hot seat hurries a GM's dial at full pressure (ADR-094's 0..1). CHOSEN. */
export const HOT_SEAT_HURRY = 0.3;

/** The team's course tilt on every pick's value (owner's ruling). CHOSEN size. */
export const COURSE_TILT: Readonly<Record<TeamDirection, number>> = { REBUILD: 1.1, RETOOL: 1, CONTEND: 0.9 };

/**
 * COUNTED (nflverse `draft_picks` 2000-16, career `w_av` summed by class): one standard deviation of a
 * whole class's value, and of a first round's, as a share of the mean. Mostly career luck, not class
 * strength: with the men shuffled among classes within each pick slot, the first round's still varies
 * 11.3% (the draft thread's check, 2026-12-18), so a class's own strength varies about 0-6% in the first
 * round and about 2% whole. Kept as the real yardstick only: grades and pick values read our own
 * league's class-to-class spread (`classNorm`, `trades/reads.ts`).
 */
export const CLASS_SPREAD = { whole: 0.061, firstRound: 0.126 } as const;

export type ClassGrade = "A" | "B" | "C" | "D" | "F";

/**
 * A class's letter from its strength (its value over the average class, less 1), in units of our own
 * league's class-to-class spread `sd` (`ClassNorm.sdWhole` for a whole class, `sdFirstRound` for a first
 * round). Cutoffs CHOSEN: A at 1.5 spreads over the average, F at 1.5 under.
 */
export function classGrade(strength: number, sd: number): ClassGrade {
  const z = sd > 0 ? strength / sd : 0;
  return z >= 1.5 ? "A" : z >= 0.5 ? "B" : z > -0.5 ? "C" : z > -1.5 ? "D" : "F";
}

/**
 * A class's effect on pick n's objective value: as many percent as the class is above or below the
 * average. Step 5c's read (`trades/reads.ts`) gives two numbers: first-round picks follow the first
 * round's strength, the rest the whole class's. One number counts for every pick alike (the real first
 * round's wider spread is mostly career luck, so it is no reason to move first-round picks more).
 */
export function classMultiplier(strength: number | { whole: number; firstRound: number }, n: number): number {
  const s = typeof strength === "number" ? strength : n <= 32 ? strength.firstRound : strength.whole;
  return Math.max(0.5, 1 + s);
}

/** Where a pick may land: slots with their chances (adding to 1). */
export type Landing = readonly { slot: number; p: number }[];

/**
 * A GM's spread for where a team's pick will land in its round (1..32): around his guess, drawn
 * toward the middle the further away the draft (each year keeps 60% of his lean off the middle),
 * wider each year (3 slots, plus 4 a year). CHOSEN; the guess itself comes from his read of the
 * team (ADR-095 §4b, the market's step).
 */
export function landingSpread(guessSlot: number, yearsAhead: number, round = 1, perRound = 32): Landing {
  const mid = (perRound + 1) / 2;
  const center = mid + (guessSlot - mid) * Math.pow(0.6, yearsAhead);
  const sd = 3 + 4 * yearsAhead;
  const w = Array.from({ length: perRound }, (_, i) => Math.exp(-(((i + 1 - center) / sd) ** 2) / 2));
  const t = w.reduce((s, x) => s + x, 0);
  return w.map((x, i) => ({ slot: (round - 1) * perRound + i + 1, p: x / t }));
}

export interface PickValueInput {
  /** Where the pick lands: its known overall number, or a spread. */
  at: number | Landing;
  /** How many drafts away (0 = the upcoming draft). */
  yearsAhead: number;
  curve: GmCurve;
  /** His future-pick dial (1 = the market's). */
  dial?: number;
  direction?: TeamDirection;
  /** The class's strength (value over the average class, less 1), one number or whole and first round; absent = an average class. */
  classStrength?: number | { whole: number; firstRound: number };
  /** His front-office style (0..100), weighing Market against Surplus; absent = the middle. */
  style?: number;
  /** His hot-seat pressure (0..1, ADR-094): hurries his dial by up to `HOT_SEAT_HURRY`. */
  pressure?: number;
}

/** A GM's value of one pick, before his error (step 5), in first-overall picks. */
export function gmPickValue(x: PickValueInput): number {
  const one = (n: number) => (BLEND.objective * objectiveValue(n, x.style) + BLEND.gmCurve * gmCurveValue(x.curve, n))
    * (x.classStrength !== undefined ? classMultiplier(x.classStrength, n) : 1);
  const base = typeof x.at === "number" ? one(x.at) : x.at.reduce((s, l) => s + l.p * one(l.slot), 0);
  const time = Math.pow(FUTURE_DISCOUNT, x.yearsAhead * (x.dial ?? 1) * (1 + HOT_SEAT_HURRY * Math.min(1, Math.max(0, x.pressure ?? 0))));
  return base * time * (x.direction ? COURSE_TILT[x.direction] : 1);
}
