/**
 * The cap check's money and market options (ADR-085 steps 13-15, ADR-095 step 5a, ADR-086 §14) on the
 * career check's command line (ADR-087 §9, row D5b), and how a seed records and restores them. The
 * flags are the cap check's own, by the same names (`capCheckMain.ts`), so a set the cap thread plays on
 * `cap-check` plays the same on `career-check`. They travel as one set (`MoneySwitches`, the cap check's
 * own input fields), named by one label (`moneyLabel`), so a seed's record, its cache folder and its
 * checkpoint carry them, as the aging options travel (`agingFlags.ts`).
 *
 * The flags (each off unless typed; the cap check's input says what each does):
 *  - `--market-prices calendar|offers` (`marketPrices`; `calendar`, today's market, is the default);
 *  - `--tape` (`veteranTape`), `--street-market` (`streetMarket`), `--squad-veterans` (`squadVeterans`),
 *    `--ahead-seasons` (`aheadSeasons`), `--ahead-rookie-deals` (`aheadRookieDeals`),
 *    `--injured-reserve` (`injuredReserve`), `--asks-from-bidders` (`asksFromBidders`),
 *    `--medical-read` (`medicalRead`), `--medical-read-contract` (`medicalReadUnderContract`),
 *    `--lowest-price` (`lowestPrice`), `--camp-read` (`campRead`), `--futures-at-season-end`
 *    (`futuresAtSeasonEnd`), `--trades` (`trades`), `--classes-ahead` (`classesAhead`), `--seat-cost`
 *    (`seatCost`), `--market-pick-seats` (`marketPickSeats`), `--styles-flipped` (`stylesFlipped`, ADR-095
 *    step 7: every GM's front-office style flipped; it needs `--trades`), `--resign-bid` (`resignBid`),
 *    `--own-read` (`ownRead`) and `--extension-read` (`extensionRead`, cut-down day's dead money, 2026-12-24),
 *    `--second-deals` (`secondDeals`, own young stars' second deals, 2026-12-25), `--room-bids` (`roomBids`),
 *    `--veteran-terms` (`veteranTerms`) and `--backup-starts` (`backupStarts`, unspent cap room's fixes, 2026-12-26),
 *    `--weekly-pay` (`weeklyPay`) and `--season-room` (`seasonRoom`; it needs `--injured-reserve`), money in the
 *    season (ADR-085 step 15 part 3, 2026-12-26), and `--roster-swaps` (`rosterSwaps`, roster places in free agency,
 *    2026-12-27);
 *  - `--seat-future wide|view` (`seatFuture`) and `--gm-durability truth|record` (`durability`);
 *  - `--no-trades` and `--no-classes-ahead` (`trades` and `classesAhead` false): the commands play the
 *    trade market and the early classes by default (`withTradesOn`; ADR-095 §10 step 7), and these turn
 *    them off; `--trades` and `--classes-ahead` then add nothing;
 *  - `--money-rules`: the shorthand for the whole set the AB9 tuning graded with the aging redesign
 *    (`MONEY_RULES`, the cap thread's step-14 set, "s14": prices from the offers with typical pay, tape,
 *    the street market and squad veterans, injured reserve, asks from bidders, the medical read with its
 *    part for men under contract, the camp read, futures at the season's end, the seat's future (wide),
 *    its cost and the spring's pick seats, the GMs' durability read from each man's injury record,
 *    since 2026-12-25 the own read and the extension read (ADR-085, "Cut-down day's dead money"), and,
 *    since 2026-12-26, room bids and veterans' deal lengths drawn at their pay (ADR-085, "Unspent cap
 *    room's fixes" and "Veterans' deal lengths drawn at their pay from real deals by size and age")).
 *    A flag typed beside it with another value is refused; one typed with the same value adds nothing.
 *
 * Futures at the season's end have been the cap check's default since 2026-12-18 (ADR-085, "Futures at
 * season end, on by default"), so `--futures-at-season-end` plays what a run without it plays. It is
 * kept, and still named in a label, so that the records and labels made before then read back as they were.
 *
 * `--asks-from-bidders` needs `--market-prices offers` and `--medical-read-contract` needs
 * `--medical-read`, as on the cap check (`settleMoney`). Injured reserve, the medical read and the GMs'
 * durability read act on injuries, so an arm with injuries off refuses them (`assertMoneyActs`). The
 * durability read from the record needs each man's injury record kept, which the cap check turns on in
 * the players' steps; the players' memory then names it among their switches, so the career check
 * names it among the aging options too (`withInjuryRecord`: `--gm-durability record` adds
 * `--keep-injury-record`), or a checkpoint would never resume.
 *
 * The options are kept only when not the default, so a run with none typed passes exactly what it
 * passed before, its cache keys unchanged, and one set of options has one name.
 */
import type { AgingFlags, AgingSwitches } from "./agingFlags.js";
import type { CapCheckInput } from "./capCheck.js";

/** The cap check's money and market options a career-check seed can play (`CapCheckInput`'s own fields). */
export type MoneySwitches = Pick<CapCheckInput,
  | "marketPrices" | "veteranTape" | "streetMarket" | "squadVeterans" | "aheadSeasons" | "aheadRookieDeals" | "injuredReserve"
  | "asksFromBidders" | "medicalRead" | "medicalReadUnderContract" | "lowestPrice" | "campRead" | "futuresAtSeasonEnd" | "trades"
  | "classesAhead" | "seatFuture" | "seatCost" | "marketPickSeats" | "durability" | "stylesFlipped" | "resignBid" | "ownRead"
  | "extensionRead" | "secondDeals" | "roomBids" | "veteranTerms" | "backupStarts" | "weeklyPay" | "seasonRoom" | "rosterSwaps">;

type Mutable<T> = { -readonly [K in keyof T]: T[K] };

/** The on/off options: the flag, the field, and the option's name in the label, in the label's order. */
const SWITCHES = [
  ["--tape", "veteranTape", "tape"],
  ["--street-market", "streetMarket", "street"],
  ["--squad-veterans", "squadVeterans", "squadvets"],
  ["--ahead-seasons", "aheadSeasons", "aheadseasons"],
  ["--ahead-rookie-deals", "aheadRookieDeals", "aheadrookie"],
  ["--injured-reserve", "injuredReserve", "ir"],
  ["--asks-from-bidders", "asksFromBidders", "asks"],
  ["--medical-read", "medicalRead", "medical"],
  ["--medical-read-contract", "medicalReadUnderContract", "medicalcontract"],
  ["--lowest-price", "lowestPrice", "lowest"],
  ["--camp-read", "campRead", "camp"],
  ["--futures-at-season-end", "futuresAtSeasonEnd", "futures"],
  ["--trades", "trades", "trades"],
  ["--classes-ahead", "classesAhead", "classesahead"],
  ["--seat-cost", "seatCost", "seatcost"],
  ["--market-pick-seats", "marketPickSeats", "pickseats"],
  ["--styles-flipped", "stylesFlipped", "stylesflipped"],
  ["--resign-bid", "resignBid", "resignbid"],
  ["--own-read", "ownRead", "ownread"],
  ["--extension-read", "extensionRead", "extread"],
  ["--second-deals", "secondDeals", "seconddeals"],
  ["--room-bids", "roomBids", "roombids"],
  ["--veteran-terms", "veteranTerms", "vetterms"],
  ["--backup-starts", "backupStarts", "backupstarts"],
  ["--weekly-pay", "weeklyPay", "weeklypay"],
  ["--season-room", "seasonRoom", "seasonroom"],
  ["--roster-swaps", "rosterSwaps", "rosterswaps"],
] as const satisfies readonly (readonly [string, keyof MoneySwitches, string])[];

type SwitchField = (typeof SWITCHES)[number][1];

/** The options a command plays unless told not to (`withTradesOn`), and the flag that turns each off. */
const OFF = [
  ["--no-trades", "trades"],
  ["--no-classes-ahead", "classesAhead"],
] as const satisfies readonly (readonly [string, SwitchField])[];

/**
 * The flags with the trade market and the early classes on unless typed off (`--no-trades`,
 * `--no-classes-ahead`): the league walks play them by default (ADR-095 §10 step 7, the owner's yes to
 * the many-season check). The market grades the classes made two years early, so it refuses
 * `--no-classes-ahead` without `--no-trades`. A record or a call from code settles what it holds, as before.
 */
export function withTradesOn(flags: MoneyFlags): MoneyFlags {
  if (flags.classesAhead === false && flags.trades !== false) throw new SyntaxError("the trade market reads the early classes: --no-classes-ahead needs --no-trades");
  return { trades: true, classesAhead: true, ...flags };
}

/** The options with a value: the flag, the field, the values it takes (the default first, kept as absent) and the label's prefix. */
const VALUED = [
  ["--market-prices", "marketPrices", ["calendar", "offers"], ""],
  ["--seat-future", "seatFuture", [undefined, "wide", "view"], "seat"],
  ["--gm-durability", "durability", [undefined, "truth", "record"], "gm"],
] as const;

type ValuedField = (typeof VALUED)[number][1];

/**
 * The set the AB9 tuning graded with the aging redesign (the cap thread's step-14 set, "s14", from its
 * four-seed grade of 2026-12-06): every piece built switched off, on together, as `--money-rules` plays it.
 * The own read and the extension read joined it on 2026-12-25 (ADR-085, "Cut-down day's dead money"):
 * graded on the career check's four tuning seeds over 20 seasons, they took the league year's dead money
 * from 22.0% to 19.8% of the cap, with the career check's GATE at 14 of 25 as before. The seasons view
 * (`aheadSeasons`) stays out: it made careers run longer. Room bids and veterans' deal lengths drawn at
 * their pay joined it on 2026-12-26 (ADR-085, the owner's pick "Merge, turn both on"): graded on the same
 * seeds over 20 seasons (with backup starts on too, which showed nothing and stays out), they stopped the room
 * carried into each league year from piling up (4.7% and 4.4% of the cap in 2033-38 and 2039-44, 16.1% and
 * 24.7% without them; real 5.3%) and put deals up to 4% of the cap at real veterans' lengths, with the GATE at
 * 14 of 25 as before. Those shares forgive the teams that ended a season over their cap, nearly half of them;
 * with the overages counted they are 3.0% and 2.7% (ADR-085, "Money in the season"). Its two switches,
 * `weeklyPay` and `seasonRoom`, stop it: graded on 2026-12-27, 0.7% of team-seasons end over the cap and the
 * GATE holds at 14 of 25, but the carried room reads 10.0% and 11.3%. They are not in the set.
 */
export const MONEY_RULES: MoneySwitches = {
  marketPrices: "offers", veteranTape: true, streetMarket: true, squadVeterans: true, injuredReserve: true,
  asksFromBidders: true, medicalRead: true, medicalReadUnderContract: true, campRead: true, futuresAtSeasonEnd: true,
  seatFuture: "wide", seatCost: true, marketPickSeats: true, durability: "record", ownRead: true, extensionRead: true,
  roomBids: true, veteranTerms: true,
};

/** The flags as typed, before `settleMoney` checks them. */
export interface MoneyFlags extends Mutable<MoneySwitches> {
  /** `--money-rules` was given. */
  moneyRules?: boolean;
}

/**
 * Reads one money flag at `arg` into `into`, taking its value from `next`; false when `arg` is not
 * one of them. Values are checked here.
 */
export function readMoneyFlag(arg: string, next: () => string, into: MoneyFlags): boolean {
  if (arg === "--money-rules") {
    into.moneyRules = true;
    return true;
  }
  const off = OFF.find(([flag]) => flag === arg);
  if (off !== undefined) {
    into[off[1]] = false;
    return true;
  }
  const on = SWITCHES.find(([flag]) => flag === arg);
  if (on !== undefined) {
    into[on[1]] = true;
    return true;
  }
  const valued = VALUED.find(([flag]) => flag === arg);
  if (valued === undefined) return false;
  const [flag, field, values] = valued;
  const v = next();
  const takes = (values as readonly (string | undefined)[]).filter((x): x is string => x !== undefined);
  if (!takes.includes(v)) throw new SyntaxError(`${flag} is ${takes.join(" or ")}, not ${JSON.stringify(v)}`);
  (into as Record<ValuedField, string>)[field] = v;
  return true;
}

/**
 * The flags checked and settled: `--money-rules` read as `MONEY_RULES` (a valued flag typed beside it
 * with another value refused), `--asks-from-bidders` refused without `--market-prices offers` and
 * `--medical-read-contract` without `--medical-read`, `--season-room` without `--injured-reserve`, and the
 * defaults dropped (`--market-prices calendar`). The result lists the options in one order, so one set reads
 * the same however it was typed.
 */
export function settleMoney(flags: MoneyFlags): MoneySwitches {
  const { moneyRules, ...typed } = flags;
  if (moneyRules === true) {
    for (const [flag, field] of VALUED) {
      const v = typed[field], set = MONEY_RULES[field];
      if (v !== undefined && v !== set) throw new SyntaxError(`--money-rules sets ${flag} ${String(set)}; drop ${flag} ${String(v)}`);
    }
  }
  const merged: MoneySwitches = moneyRules === true ? { ...MONEY_RULES, ...typed } : typed;
  if (merged.asksFromBidders === true && merged.marketPrices !== "offers") throw new SyntaxError("--asks-from-bidders needs --market-prices offers");
  if (merged.medicalReadUnderContract === true && merged.medicalRead !== true) throw new SyntaxError("--medical-read-contract needs --medical-read");
  if (merged.seasonRoom === true && merged.injuredReserve !== true) throw new SyntaxError("--season-room needs --injured-reserve (the season's moves read the room)");
  if (merged.stylesFlipped === true && merged.trades !== true) throw new SyntaxError("--styles-flipped needs --trades, the trade market (on by default in the commands: drop --no-trades)");
  return ordered(merged);
}

/** The options kept (not the default), in the label's order. */
function ordered(m: MoneySwitches): MoneySwitches {
  const out: Partial<Record<keyof MoneySwitches, unknown>> = {};
  if (m.marketPrices === "offers") out.marketPrices = "offers";
  for (const [, field] of SWITCHES) if (m[field] === true) out[field] = true;
  if (m.seatFuture !== undefined) out.seatFuture = m.seatFuture;
  if (m.durability !== undefined) out.durability = m.durability;
  return out as MoneySwitches;
}

/** The options' names in the label, in its order. */
function names(m: MoneySwitches): string[] {
  return [
    m.marketPrices === "offers" ? "offers" : "",
    ...SWITCHES.map(([, field, name]) => (m[field] === true ? name : "")),
    m.seatFuture !== undefined ? `seat${m.seatFuture}` : "",
    m.durability !== undefined ? `gm${m.durability}` : "",
  ].filter(Boolean);
}

/**
 * A short name for the options, for cache keys and file names: `money` for `MONEY_RULES` exactly,
 * `money-` and the others' names for the set with more (`money-trades`), else each option's name in
 * one order (`offers-tape-street`, `camp-seatwide-gmrecord`); undefined at the defaults. One set has
 * one name, and two sets never share one (no option's name is `money`).
 */
export function moneyLabel(m: MoneySwitches): string | undefined {
  const all = names(ordered(m));
  if (all.length === 0) return undefined;
  const rules = names(MONEY_RULES);
  const hasRules = (VALUED.every(([, field]) => MONEY_RULES[field] === undefined || m[field] === MONEY_RULES[field]))
    && SWITCHES.every(([, field]) => MONEY_RULES[field] !== true || m[field] === true);
  if (!hasRules) return all.join("-");
  return ["money", ...all.filter((n) => !rules.includes(n))].join("-");
}

/** Do two sets of options play the same rules (both settled)? */
export function sameMoney(a: MoneySwitches, b: MoneySwitches): boolean {
  return moneyLabel(a) === moneyLabel(b);
}

/**
 * The options a record or a checkpoint kept (only when not the default), settled; none at the
 * defaults. A field or a value this version does not know is refused, so a record of another version's
 * options is never read as today's.
 */
export function moneyFromRecord(record: Readonly<Record<string, unknown>> | undefined): MoneySwitches {
  if (record === undefined) return {};
  const flags: MoneyFlags = {};
  for (const [key, value] of Object.entries(record)) {
    const on = SWITCHES.find(([, field]) => field === key);
    const valued = VALUED.find(([, field]) => field === key);
    if (on !== undefined) {
      if (typeof value !== "boolean") throw new Error(`the record's money option ${key} is ${JSON.stringify(value)}, not true or false`);
      if (value) flags[on[1] as SwitchField] = true;
    } else if (valued !== undefined) {
      if (!(valued[2] as readonly unknown[]).includes(value) || value === undefined) {
        throw new Error(`the record's money option ${key} is ${JSON.stringify(value)}, which this version does not know`);
      }
      (flags as Record<ValuedField, unknown>)[valued[1]] = value;
    } else {
      throw new Error(`the record's money option ${key} is not one this version knows`);
    }
  }
  return settleMoney(flags);
}

/**
 * Refuses options that would not act under these switches: injured reserve, the medical read and the
 * GMs' durability read act on injuries, so a run with injuries off would carry their names and play
 * without them (the cap check itself refuses the first two). `what` names the run.
 */
export function assertMoneyActs(m: MoneySwitches, on: { readonly injuries: boolean }, what: string): void {
  if (on.injuries) return;
  const needs = [
    m.injuredReserve === true ? "--injured-reserve" : "",
    m.medicalRead === true ? "--medical-read" : "",
    m.durability !== undefined ? "--gm-durability" : "",
  ].filter(Boolean);
  if (needs.length > 0) throw new SyntaxError(`${needs.join(", ")} act on injuries, which ${what} has off; drop them (or play an arm with injuries)`);
}

/**
 * The aging flags with each man's injury record kept when the GMs read durability from it
 * (`durability: "record"`): the cap check turns the players' `keepInjuryRecord` on then, so the walk's
 * players' memory names it among their switches, and the aging options must name it too, or the
 * checkpoint after the first season would never resume (`readCheckpoint` compares the two).
 */
export function withInjuryRecord(aging: AgingFlags, money: MoneySwitches): AgingFlags {
  return money.durability === "record" ? { ...aging, keepInjuryRecord: true } : aging;
}

/**
 * Refuses aging options that leave out the injury record the GMs' durability read keeps (an arm with
 * injuries on): the walk would keep it all the same, and its checkpoint would never resume.
 */
export function assertInjuryRecordNamed(aging: AgingSwitches, money: MoneySwitches, on: { readonly injuries: boolean }): void {
  if (on.injuries && money.durability === "record" && aging.keepInjuryRecord !== true) {
    throw new SyntaxError("--gm-durability record reads each man's injury record, which the walk then keeps: add --keep-injury-record to the aging options");
  }
}
