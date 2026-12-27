/**
 * ADR-103: the GM's read of a money move the coach is about to confirm (the owner's ask of 2026-12-18,
 * their answers 1a, 2a, 3a and 4b of 2026-12-19).
 *
 * The read plays the move on a copy of the team's books and sets this season and the next three side by
 * side, before and after, by the yardsticks the computer teams use (ADR-085, "Real teams' cap habits"):
 * the room left once a full roster is signed (habit A, OverTheCap's effective cap space), and a cut that
 * costs more than it saves (habit B). It refuses only what the real rules forbid: a move that takes the
 * team over this season's cap, a third post-June-1 designation, pay under a man's minimum (a new deal's,
 * or a restructure's). Everything else is a warning, and only the hole-digging ones ask for a second
 * confirm (1a): a season, this one or one ahead, that even the routine fixes would leave over the cap or
 * unable to fill its roster at minimum pay, and a cut that costs more than it saves. Its money numbers
 * are exact; its opinions (a deal priced above the man's worth, guaranteed pay in seasons he will be
 * worth less, the cuts he would make anyway) read what the caller passes, which is the GM's own eye and
 * can be wrong (2a). The read is the same for every GM and always on (4b).
 *
 * `gmOutlook` is the same read with no move, for the GM's briefings at the money moments (ADR-103 step 3):
 * the books five seasons out, his warnings on them and the restructures he would make first.
 *
 * Nothing calls the read yet: the game's screens do not run the league year (ADR-098). Neither changes any
 * computer team's decision.
 */
import {
  DEFAULT_LEAGUE_RULES,
  type CalendarStamp, type DeadMoneyCharge, type LeagueRules, type PlayerContract, type PlayerId, type PlayerState, type TeamId,
} from "@ff/contracts";
import {
  capNumber, designatedIn, guaranteedOf, isAfterJune1, isTop51Window, liveIn, payLeft, releasePlayer, releaseRest, restructure, teamCapTotal, transactionYear,
} from "./money.js";
import { MAX_PRORATION_YEARS, POST_JUNE_1_DESIGNATIONS, TOP_51 } from "./rules.js";
import { minimumSalary } from "./signings.js";
import { seasonsIn, weeklyPayOf } from "../draft/cutdown.js";
import { tradePlayer } from "../trades/money.js";

/** The read's sizes. Each is CHOSEN (provenance NONE) unless it says otherwise (ADR-103 §3). */
export const GM_READ = {
  /** Seasons the read looks past this one: the next three (the owner's proposal doc of 2026-12-18). */
  seasonsAhead: 3,
  /**
   * Seasons a briefing's books show (`gmOutlook`): this league year and the four after it, as the proposal
   * doc's books view shows the cap five seasons out.
   */
  outlookSeasons: 5,
  /**
   * The routine restructures a season's shortfall is weighed against, with the GM's own cheap cuts
   * (`GmReadInput.cheapCuts`): the team's biggest base salaries that season, this many, within their
   * deals' own years (no void years added).
   */
  routineRestructures: 5,
  /** The least restructure worth doing, as the computer teams' (`restructureFor`). */
  restructureLeast: 1_000_000,
  /**
   * A move must take more than this from a season's room to be warned about (a minimum deal is not), and
   * a cut must cost more than this beyond what it saves.
   */
  least: 1_000_000,
  /**
   * The in-season cushion when the caller gives none: the low end of the $5-10M real teams keep free for
   * in-season moves (`capPlan`'s range, REPORTED), a win-now team's.
   */
  cushion: 5_000_000,
  /** Opinion: a deal paying this many times the GM's yearly worth for the man is a note, the second a caution. */
  overpaidNote: 1.2,
  overpaidCaution: 1.5,
} as const;

/**
 * A money move the coach may make. A re-signing and an extension are each a `SIGN`: a new deal beside any
 * he holds, as the computer teams' extensions are. A `RESTRUCTURE` turns base salary of this league year
 * into bonus over the deal's years (`addVoidYears` spreads it thinner). A `TRADE` sends men to `partner`
 * and takes the deals in `coming`, each as the trade rules leave it (`tradePlayer`).
 */
export type MoneyMove =
  | { readonly kind: "SIGN"; readonly contract: PlayerContract }
  | { readonly kind: "RESTRUCTURE"; readonly player: PlayerId; readonly amount: number; readonly addVoidYears?: number }
  | { readonly kind: "CUT"; readonly player: PlayerId; readonly designatedPostJune1?: boolean }
  | { readonly kind: "TRADE"; readonly partner: TeamId; readonly away: readonly PlayerId[]; readonly coming: readonly PlayerContract[] };

export interface GmReadInput {
  readonly team: TeamId;
  readonly at: CalendarStamp;
  /** The league's deals and dead money as they stand; the read takes the team's own. */
  readonly contracts: readonly PlayerContract[];
  readonly dead: readonly DeadMoneyCharge[];
  /** The team's men by id, for their minimums (a restructure leaves a man his minimum). */
  readonly players: ReadonlyMap<string, PlayerState>;
  /** The league's cap by season (`capForecast`'s past the CBA's last season). */
  readonly cap: (season: number) => number;
  /**
   * Room the team carried into this league year (ADR-085's carryover); none when absent. Before the new
   * league year (OFF_EVAL, whose moves count in the coming one), the room it will carry into it.
   */
  readonly carryover?: number;
  /**
   * Men on the team's roster (the 53) in the season, for the places the roster limit leaves; its men under
   * contract when absent. Not read in the offseason's top-51 count, which counts men under contract.
   */
  readonly roster?: number;
  /** Room to keep for a draft class still to come, by season (`rookieReserve` for that draft); none when absent. */
  readonly draftClass?: (season: number) => number;
  /** The team's in-season cushion (its cap plan's); `GM_READ.cushion` when absent. */
  readonly cushion?: number;
  /**
   * The league plays weekly pay (ADR-085 step 15 part 3, `LeagueYearConfig.weeklyPay`): a man cut in the season is owed
   * the checks he has earned, or his whole season when he is a vested veteran, and a restructure in it can turn only pay
   * still to come into bonus. Absent = whole seasons.
   */
  readonly weeklyPay?: boolean;
  readonly rules?: LeagueRules;
  /**
   * The GM's opinion of the man a `SIGN` is for, through his own eye (the owner's 2a): his yearly worth now,
   * and his worth by season ahead. Without it the read gives no opinion.
   */
  readonly opinion?: { readonly worth?: number; readonly worthBySeason?: ReadonlyMap<number, number> };
  /**
   * Room the GM thinks a season's cheap cuts could clear: men he would not miss, cut with little dead
   * money, through his own eye (2a). With the routine restructures, the routine fixes a shortfall is
   * weighed against (the proposal doc's "a restructure or a cheap cut"). None when absent.
   */
  readonly cheapCuts?: (season: number) => number;
}

/** One season of the team's books, as the read counts it. Dollars. */
export interface SeasonBooks {
  readonly season: number;
  /** The league's cap, with this league year's carryover. */
  readonly cap: number;
  /** Deals' cap numbers counted: the top 51 in the offseason count and in every season ahead, every deal from the first game. */
  readonly pay: number;
  readonly dead: number;
  /** Men under contract that season (void years left out). */
  readonly men: number;
  /** Habit A: each place short of a full roster (51 in the offseason count, the roster limit in the season) at a rookie's minimum. */
  readonly fill: number;
  readonly draftClass: number;
  /** `cap - pay - dead`. */
  readonly room: number;
  /** The room after a full roster and the draft class: OverTheCap's effective cap space. */
  readonly effective: number;
  /** What the routine restructures could free that season (`GM_READ.routineRestructures`). */
  readonly fixable: number;
}

export type GmWarningKind =
  /**
   * A briefing (`gmOutlook`): the books' first season is over the cap as they stand, so the team signs
   * nobody until it gets under (and must be under by the new league year's first day).
   */
  | "OVER_CAP"
  /** This season: the room to fill the roster and sign the draft class is gone. */
  | "ROOM_NOW"
  /** A season ahead goes short of the room for a full roster (and that season's draft class). */
  | "FUTURE_CAP"
  /** A cut that puts more on later seasons than it saves now (habit B), or that saves nothing now. */
  | "CUT_COSTS_MORE"
  /** Pay moved into later seasons: a restructure, or a deal's void years. */
  | "PAY_PUSHED_LATER"
  /** This season's room after a full roster falls under the cushion kept for injuries. */
  | "CUSHION"
  /** Opinion: the deal pays more a year than the GM thinks the man is worth. */
  | "OVERPAID"
  /** Opinion: guaranteed pay in seasons the GM expects the man to be worth less than it. */
  | "PAST_PRIME";

export type GmWarningLevel = "NOTE" | "CAUTION" | "CONFIRM";

export interface GmWarning {
  readonly kind: GmWarningKind;
  readonly level: GmWarningLevel;
  readonly season?: number;
  /**
   * The size, dollars: how far over (OVER_CAP), how far short (ROOM_NOW, FUTURE_CAP, CUSHION), what later
   * seasons take (CUT_COSTS_MORE, PAY_PUSHED_LATER), the deal's yearly pay (OVERPAID), the guaranteed pay
   * above his worth (PAST_PRIME).
   */
  readonly amount: number;
  /**
   * The number it is weighed against: the routine fixes (OVER_CAP, ROOM_NOW, FUTURE_CAP), what the cut
   * saves this season, negative when it costs room now (CUT_COSTS_MORE), what the restructure frees now
   * (PAY_PUSHED_LATER), the cushion, the GM's worth.
   */
  readonly against?: number;
}

/**
 * Why a move is refused, each a real rule: over this season's cap (the hard cap, the top 51 in the
 * offseason); a third post-June-1 designation in a league year (two a team); base salary under a man's
 * minimum for his years in the league (a new deal's year, or what a restructure leaves).
 */
export type GmRefusal = "OVER_CAP" | "DESIGNATIONS" | "BELOW_MINIMUM";

export interface GmRead {
  /** False when a real rule forbids the move: the only moves the read refuses. */
  readonly legal: boolean;
  readonly refused?: GmRefusal;
  /** How far over this season's cap the move would put the team (`OVER_CAP`). */
  readonly over?: number;
  /** `BELOW_MINIMUM`: the most base salary the restructure could move. */
  readonly most?: number;
  /** `BELOW_MINIMUM`: the first season the new deal pays under his minimum. */
  readonly season?: number;
  readonly before: readonly SeasonBooks[];
  /** The books with the move played (the books as they stand when it cannot be played). */
  readonly after: readonly SeasonBooks[];
  /** Second confirms first, then cautions, then notes; by season within each. */
  readonly warnings: readonly GmWarning[];
  /** A second "Do it anyway" step (the owner's 1a): any warning at `CONFIRM`, on a move the rules allow. */
  readonly confirm: boolean;
}

interface Books {
  contracts: PlayerContract[];
  dead: DeadMoneyCharge[];
  /** Men on the roster this season, when the caller counts them (`GmReadInput.roster`). */
  roster?: number;
}

const LEVELS: readonly GmWarningLevel[] = ["CONFIRM", "CAUTION", "NOTE"];
const realYearIn = (c: PlayerContract, season: number) => c.years.some((y) => y.season === season && !y.voidYear);

/** The team's deal with the man that counts this league year (the first live one; a camp extension's new deal starts later). */
function dealIndex(contracts: readonly PlayerContract[], team: TeamId, player: PlayerId, year: number): number {
  const i = contracts.findIndex((c) => c.team === team && String(c.player) === String(player) && liveIn(c, year));
  if (i < 0) throw new Error(`no live ${year} deal of ${player} with ${team}`);
  return i;
}

/** His minimum in `season`, `year` being this league year (a credited season more for each season ahead). */
function minimumIn(input: GmReadInput, p: PlayerState | undefined, season: number, year: number): number {
  return minimumSalary(season, (p ? seasonsIn(p, year) : 0) + (season - year), input.cap);
}

/** The man a move is about, from `players`: the read needs his years in the league for his minimum. */
function known(input: GmReadInput, player: PlayerId): PlayerState {
  const p = input.players.get(String(player));
  if (!p) throw new Error(`the read needs ${player}'s record for his minimum`);
  return p;
}

/** The season's paychecks when the league plays weekly pay; undefined when it does not. */
const checksOf = (input: GmReadInput): number | undefined =>
  (input.weeklyPay === true ? (input.rules ?? DEFAULT_LEAGUE_RULES).weeksPerSeason : undefined);

/** The share of `season`'s base salaries a restructure can still turn into bonus: under weekly pay, what this season has left to pay. */
function payToMove(input: GmReadInput, season: number, year: number): number {
  const checks = checksOf(input);
  return checks === undefined || season !== year ? 1 : payLeft(input.at, checks);
}

type Refusal = Pick<GmRead, "refused" | "most" | "season">;

/** The real rule the move breaks before it is played, if any (the cap is checked once it is). */
function breaks(input: GmReadInput, move: MoneyMove, year: number): Refusal | undefined {
  if (move.kind === "SIGN" && move.contract.team !== input.team) throw new Error(`a deal for ${move.contract.team} is not ${input.team}'s to sign`);
  if (move.kind === "CUT" && move.designatedPostJune1 && !isAfterJune1(input.at)) {
    const used = input.contracts.filter((c) => c.team === input.team && designatedIn(c, year)).length;
    if (used >= POST_JUNE_1_DESIGNATIONS) return { refused: "DESIGNATIONS" };
  }
  if (move.kind === "RESTRUCTURE") {
    if (!(move.amount > 0)) throw new Error(`a restructure of ${move.amount} moves nothing`);
    const c = input.contracts[dealIndex(input.contracts, input.team, move.player, year)]!;
    const base = c.years.find((y) => y.season === year)?.baseSalary ?? 0;
    const most = Math.floor((base - minimumIn(input, known(input, move.player), year, year)) * payToMove(input, year, year));
    if (move.amount > most) return { refused: "BELOW_MINIMUM", most: Math.max(0, most) };
  }
  if (move.kind === "SIGN" && move.contract.kind !== "PRACTICE_SQUAD") {
    // Each real year at least his minimum for the years he has now: the least the CBA could ask that
    // season (a practice squad deal is paid by its own weekly scale).
    const p = known(input, move.contract.player);
    const under = move.contract.years.find((y) => !y.voidYear && y.baseSalary < minimumSalary(y.season, seasonsIn(p, year), input.cap));
    if (under) return { refused: "BELOW_MINIMUM", season: under.season };
  }
  return undefined;
}

/** The move played on a copy of the books. */
function played(input: GmReadInput, move: MoneyMove, year: number): Books {
  const contracts = [...input.contracts];
  const dead = [...input.dead];
  let roster = input.roster;
  switch (move.kind) {
    case "SIGN": {
      // A man new to the team takes a place this season; a re-signing or an extension does not.
      const holds = contracts.some((c) => c.team === input.team && String(c.player) === String(move.contract.player) && liveIn(c, year));
      if (!holds && move.contract.years.some((y) => y.season === year) && roster !== undefined) roster++;
      contracts.push(move.contract);
      break;
    }
    case "RESTRUCTURE": {
      const i = dealIndex(contracts, input.team, move.player, year);
      const floor = minimumIn(input, known(input, move.player), year, year);
      contracts[i] = restructure(contracts[i]!, year, move.amount, { floor, ...(move.addVoidYears ? { addVoidYears: move.addVoidYears } : {}) }).contract;
      break;
    }
    case "CUT": {
      const i = dealIndex(contracts, input.team, move.player, year);
      const checks = checksOf(input);
      const weekly = checks === undefined ? undefined : weeklyPayOf(known(input, move.player), year, checks);
      const r = releasePlayer(contracts[i]!, input.at, { ...(move.designatedPostJune1 ? { designatedPostJune1: true } : {}), ...(weekly ? { weekly } : {}) });
      contracts[i] = r.contract;
      // Every other deal he holds with the team ends with this one, as a release does.
      dead.push(...r.charges, ...releaseRest(contracts, i, input.at, weekly));
      if (roster !== undefined) roster--;
      break;
    }
    case "TRADE": {
      const rules = input.rules ?? DEFAULT_LEAGUE_RULES;
      for (const player of move.away) {
        const i = dealIndex(contracts, input.team, player, year);
        const t = tradePlayer(contracts[i]!, move.partner, input.at, rules);
        contracts[i] = t.sent;
        dead.push(...t.charges);
      }
      for (const c of move.coming) {
        const t = tradePlayer(c, input.team, input.at, rules);
        const i = contracts.indexOf(c);
        if (i >= 0) contracts[i] = t.sent;
        contracts.push(t.received);
      }
      if (roster !== undefined) roster += move.coming.length - move.away.length;
      break;
    }
  }
  return { contracts, dead, ...(roster !== undefined ? { roster } : {}) };
}

/** A routine restructure: the man, and what turning his base salary into bonus frees that season. */
export interface RoutineRestructure {
  readonly player: PlayerId;
  readonly frees: number;
}

/**
 * The routine restructures in `season`: the team's biggest base salaries, each with two real seasons or
 * more left, base above his minimum turned into bonus over the deal's years as `restructure` spreads it
 * (void years already there included, none added), at least `restructureLeast`; biggest base first.
 */
function routineRestructures(input: GmReadInput, books: Books, season: number, year: number): RoutineRestructure[] {
  const out: RoutineRestructure[] = [];
  const deals = books.contracts
    .filter((c) => c.team === input.team && liveIn(c, season))
    .map((c) => ({ c, base: c.years.find((y) => y.season === season)?.baseSalary ?? 0 }))
    .sort((a, b) => b.base - a.base);
  for (const { c, base } of deals) {
    if (out.length >= GM_READ.routineRestructures) break;
    const left = c.years.filter((y) => y.season >= season && !y.voidYear).length;
    const p = input.players.get(String(c.player));
    if (left < 2 || !p) continue;
    const amount = Math.floor((base - minimumIn(input, p, season, year)) * payToMove(input, season, year));
    if (amount < GM_READ.restructureLeast) continue;
    // `prorate`: this season keeps the remainder, so the saving is every later share.
    const n = Math.min(MAX_PRORATION_YEARS, c.years.filter((y) => y.season >= season).length);
    out.push({ player: c.player, frees: Math.floor(amount / n) * (n - 1) });
  }
  return out;
}

/** What the routine restructures could free in `season`. */
const fixable = (input: GmReadInput, books: Books, season: number, year: number): number =>
  routineRestructures(input, books, season, year).reduce((s, r) => s + r.frees, 0);

/** One season of the books as the read counts it. */
function seasonBooks(input: GmReadInput, books: Books, season: number, year: number): SeasonBooks {
  const now = season === year;
  // The top 51 count every season ahead, and this one from the new league year to its first game and in
  // February (OFF_EVAL), whose moves count in the coming league year, as the computer teams count it then.
  const top51 = !now || isTop51Window(input.at) || input.at.phase === "OFF_EVAL";
  const total = teamCapTotal(input.team, season, books.contracts, books.dead, { top51, ...(now ? { at: input.at } : {}) });
  const cap = input.cap(season) + (now ? input.carryover ?? 0 : 0);
  const men = new Set(books.contracts.filter((c) => c.team === input.team && liveIn(c, season) && realYearIn(c, season)).map((c) => String(c.player))).size;
  const full = top51 ? TOP_51 : (input.rules ?? DEFAULT_LEAGUE_RULES).rosterLimit;
  const fill = Math.max(0, full - (top51 ? men : books.roster ?? men)) * minimumSalary(season, 0, input.cap);
  const draftClass = input.draftClass?.(season) ?? 0;
  const room = cap - total.total;
  return {
    season, cap, pay: total.total - total.dead, dead: total.dead, men, fill, draftClass, room,
    effective: room - fill - draftClass, fixable: fixable(input, books, season, year),
  };
}

/** The deal's yearly pay: every dollar it pays (its cap numbers, bonus included) over its real seasons. */
function yearlyPay(c: PlayerContract): number {
  const real = c.years.filter((y) => !y.voidYear).length;
  return real ? c.years.reduce((s, y) => s + capNumber(y), 0) / real : 0;
}

/** The GM's read of `move` for the team in `input` (ADR-103). Pure: the input is not changed. */
export function gmRead(input: GmReadInput, move: MoneyMove): GmRead {
  const year = transactionYear(input.at);
  const seasons = Array.from({ length: GM_READ.seasonsAhead + 1 }, (_, k) => year + k);
  const was: Books = { contracts: [...input.contracts], dead: [...input.dead], ...(input.roster !== undefined ? { roster: input.roster } : {}) };
  const before = seasons.map((s) => seasonBooks(input, was, s, year));
  const refusal = breaks(input, move, year);
  if (refusal) return { legal: false, ...refusal, before, after: before, warnings: [], confirm: false };

  const will = played(input, move, year);
  const after = seasons.map((s) => seasonBooks(input, will, s, year));
  const warnings: GmWarning[] = [];
  const takes = (k: number) => before[k]!.effective - after[k]!.effective > GM_READ.least;

  // The room for a full roster and the draft class, this season (ROOM_NOW) and each season ahead
  // (FUTURE_CAP). A second confirm (1a) when even the routine fixes would leave the season over the cap or
  // unable to fill its roster at minimum pay; a caution when they cover it, or when only the draft class is short.
  seasons.forEach((season, k) => {
    const a = after[k]!;
    if (a.effective >= 0 || !takes(k)) return;
    const routine = a.fixable + (input.cheapCuts?.(season) ?? 0);
    warnings.push({
      kind: k === 0 ? "ROOM_NOW" : "FUTURE_CAP", level: a.room - a.fill + routine < 0 ? "CONFIRM" : "CAUTION",
      season, amount: -a.effective, against: routine,
    });
  });

  // This season's cushion for injuries.
  const cushion = input.cushion ?? GM_READ.cushion;
  if (after[0]!.effective >= 0 && after[0]!.effective < cushion && takes(0)) {
    warnings.push({ kind: "CUSHION", level: "NOTE", season: year, amount: cushion - after[0]!.effective, against: cushion });
  }

  // Habit B: a cut whose dead money in later seasons outweighs what it saves now (after the place it opens
  // is filled), or one that saves nothing now.
  if (move.kind === "CUT") {
    const saves = after[0]!.effective - before[0]!.effective;
    const adds = will.dead.slice(input.dead.length).filter((d) => d.season > year).reduce((s, d) => s + d.amount, 0);
    if (adds - saves > GM_READ.least) {
      warnings.push({ kind: "CUT_COSTS_MORE", level: "CONFIRM", season: adds > 0 ? year + 1 : year, amount: adds, against: saves });
    }
  }

  // Pay moved into later seasons: what a restructure adds to the seasons after this one, or a new deal's void years.
  if (move.kind === "RESTRUCTURE") {
    const i = dealIndex(input.contracts, input.team, move.player, year);
    const old = input.contracts[i]!;
    const now = will.contracts[i]!;
    const later = (c: PlayerContract) => c.years.filter((y) => y.season > year).reduce((s, y) => s + capNumber(y), 0);
    const pushed = later(now) - later(old);
    if (pushed > 0) {
      warnings.push({ kind: "PAY_PUSHED_LATER", level: "NOTE", season: now.years.at(-1)!.season, amount: pushed, against: after[0]!.room - before[0]!.room });
    }
  } else if (move.kind === "SIGN") {
    const voids = move.contract.years.filter((y) => y.voidYear);
    const pushed = voids.reduce((s, y) => s + capNumber(y), 0);
    if (pushed > 0) warnings.push({ kind: "PAY_PUSHED_LATER", level: "NOTE", season: voids[0]!.season, amount: pushed });
  }

  // His opinions of the man signed, through his own eye (2a): never more than a caution.
  if (move.kind === "SIGN" && input.opinion) {
    const { worth, worthBySeason } = input.opinion;
    const pay = yearlyPay(move.contract);
    if (worth !== undefined && worth > 0 && pay > worth * GM_READ.overpaidNote) {
      warnings.push({ kind: "OVERPAID", level: pay > worth * GM_READ.overpaidCaution ? "CAUTION" : "NOTE", amount: Math.round(pay), against: worth });
    }
    if (worthBySeason) {
      let above = 0;
      let first: number | undefined;
      for (const y of move.contract.years) {
        const w = worthBySeason.get(y.season);
        if (y.voidYear || w === undefined) continue;
        const owed = guaranteedOf(y) - w;
        if (owed > 0) { above += owed; first ??= y.season; }
      }
      if (above > GM_READ.least) warnings.push({ kind: "PAST_PRIME", level: "CAUTION", season: first!, amount: above });
    }
  }

  warnings.sort((a, b) => LEVELS.indexOf(a.level) - LEVELS.indexOf(b.level) || (a.season ?? year) - (b.season ?? year));
  const over = after[0]!.room < 0 && after[0]!.room < before[0]!.room;
  return {
    legal: !over, ...(over ? { refused: "OVER_CAP" as const, over: -after[0]!.room } : {}), before, after, warnings,
    confirm: !over && warnings.some((w) => w.level === "CONFIRM"),
  };
}

/** The GM's outlook for a briefing: the books as they stand, his warnings on them, his first restructures. */
export interface GmOutlook {
  /** This league year and the four after it (`GM_READ.outlookSeasons`); in February, the coming one first. */
  readonly books: readonly SeasonBooks[];
  /** Second confirms first, then cautions, then notes; by season within each. */
  readonly warnings: readonly GmWarning[];
  /** The routine restructures of the books' first season, biggest base first; they sum to its `fixable`. */
  readonly restructures: readonly RoutineRestructure[];
}

/**
 * The GM's outlook on the team's books as they stand, no move played (ADR-103 step 3, the briefings at the
 * money moments). Each season short of the room for a full roster and the draft class gets the warning a
 * move into it would: a caution when the routine fixes cover it (or only the draft class is short), a
 * second-confirm warning when they would leave it over the cap or unable to fill its roster (1a). A first
 * season over the cap as it stands is `OVER_CAP` in place of `ROOM_NOW`, at the same levels; a first season
 * under the cushion is a note. Pure: the input is not changed.
 */
export function gmOutlook(input: GmReadInput): GmOutlook {
  const year = transactionYear(input.at);
  const now: Books = { contracts: [...input.contracts], dead: [...input.dead], ...(input.roster !== undefined ? { roster: input.roster } : {}) };
  const books = Array.from({ length: GM_READ.outlookSeasons }, (_, k) => seasonBooks(input, now, year + k, year));
  const warnings: GmWarning[] = [];
  books.forEach((b, k) => {
    const routine = b.fixable + (input.cheapCuts?.(b.season) ?? 0);
    const level: GmWarningLevel = b.room - b.fill + routine < 0 ? "CONFIRM" : "CAUTION";
    if (k === 0 && b.room < 0) {
      warnings.push({ kind: "OVER_CAP", level, season: b.season, amount: -b.room, against: routine });
    } else if (-b.effective > GM_READ.least) {
      warnings.push({ kind: k === 0 ? "ROOM_NOW" : "FUTURE_CAP", level, season: b.season, amount: -b.effective, against: routine });
    }
  });
  const first = books[0]!;
  const cushion = input.cushion ?? GM_READ.cushion;
  if (first.effective >= 0 && first.effective < cushion) {
    warnings.push({ kind: "CUSHION", level: "NOTE", season: first.season, amount: cushion - first.effective, against: cushion });
  }
  warnings.sort((a, b) => LEVELS.indexOf(a.level) - LEVELS.indexOf(b.level) || (a.season ?? year) - (b.season ?? year));
  return { books, warnings, restructures: routineRestructures(input, now, year, year) };
}
