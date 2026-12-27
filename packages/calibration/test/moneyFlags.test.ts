/**
 * The cap check's money and market options on the career check's command line (`moneyFlags.ts`): the
 * cap check's own flags read by the same names, `--money-rules` as the AB9 tuning's set, the needs
 * checked, the defaults dropped, one name a set, a record read back, the options refused on an arm with
 * no injuries, the injury record named when the GMs read durability from it, and the trade market and
 * early classes on in every walk the command line starts unless typed off (ADR-095 §10 step 7).
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { settleAging, type AgingFlags } from "../src/season/agingFlags.js";
import {
  MONEY_RULES, assertInjuryRecordNamed, assertMoneyActs, moneyFromRecord, moneyLabel, readMoneyFlag, sameMoney, settleMoney, withInjuryRecord,
  withTradesOn, type MoneyFlags,
} from "../src/season/moneyFlags.js";

/** The flags of one command line, read and settled as the career check reads them. */
function money(...argv: string[]) {
  const into: MoneyFlags = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]!;
    if (!readMoneyFlag(arg, () => { const v = argv[++i]; if (v === undefined) throw new SyntaxError(`${arg} requires a value`); return v; }, into)) {
      throw new SyntaxError(`not a money flag: ${arg}`);
    }
  }
  return settleMoney(into);
}

describe("the money and market flags", () => {
  it("reads every cap-check flag by its own name into the cap check's own input field", () => {
    expect(money("--market-prices", "offers", "--tape", "--street-market", "--squad-veterans", "--ahead-seasons", "--ahead-rookie-deals",
      "--injured-reserve", "--asks-from-bidders", "--medical-read", "--medical-read-contract", "--lowest-price", "--camp-read",
      "--futures-at-season-end", "--trades", "--classes-ahead", "--seat-future", "view", "--seat-cost", "--market-pick-seats", "--gm-durability", "truth",
      "--resign-bid", "--own-read", "--extension-read", "--second-deals", "--room-bids", "--veteran-terms", "--backup-starts", "--weekly-pay", "--season-room", "--roster-swaps"))
      .toStrictEqual({
        marketPrices: "offers", veteranTape: true, streetMarket: true, squadVeterans: true, aheadSeasons: true, aheadRookieDeals: true,
        injuredReserve: true, asksFromBidders: true, medicalRead: true, medicalReadUnderContract: true, lowestPrice: true, campRead: true,
        futuresAtSeasonEnd: true, trades: true, classesAhead: true, seatCost: true, marketPickSeats: true, seatFuture: "view", durability: "truth",
        resignBid: true, ownRead: true, extensionRead: true, secondDeals: true, roomBids: true, veteranTerms: true, backupStarts: true,
        weeklyPay: true, seasonRoom: true, rosterSwaps: true,
      });
    expect(readMoneyFlag("--aging", () => "ability", {})).toBe(false);
  });

  it("holds the same flags as the cap check's own command (capCheckMain.ts), and no others", () => {
    const source = readFileSync(join(__dirname, "..", "src", "season", "capCheckMain.ts"), "utf8");
    const capFlags = new Set([...source.matchAll(/arg === "(--[a-z-]+)"/g)].map((m) => m[1]!));
    // The cap check's own run flags, which a career-check seed sets itself or has no use for (the players'
    // personality is the personality check's arm, ADR-102 step 6, and camp's stances, the trade requests, the
    // rehab plans, the whole sheet, the GMs' tolerances, the units' complaints, the president's hand and off-field marks
    // go with it, ADR-105 steps 2 to 4, 6 to 8 and 10).
    for (const own of [
      "--seed", "--seasons", "--league", "--out", "--development", "--injuries", "--personality", "--holdouts", "--trade-requests", "--rehab-plans",
      "--whole-sheet", "--gm-tolerances", "--unit-complaints", "--presidents-hand", "--off-field",
    ]) capFlags.delete(own);
    const ours = [...capFlags].filter((f) => {
      const into: MoneyFlags = {};
      const value = f === "--market-prices" ? "offers" : f === "--seat-future" ? "wide" : f === "--gm-durability" ? "record" : "";
      return readMoneyFlag(f, () => value, into);
    });
    expect(ours.sort()).toEqual([...capFlags].sort());
  });

  it("flips the GMs' front-office styles only with the trade market (ADR-095 step 7)", () => {
    expect(money("--trades", "--styles-flipped")).toStrictEqual({ trades: true, stylesFlipped: true });
    expect(() => money("--styles-flipped")).toThrow(/--styles-flipped needs --trades/);
    expect(moneyLabel(money("--trades", "--classes-ahead", "--styles-flipped"))).toBe("trades-classesahead-stylesflipped");
    expect(moneyLabel(money("--money-rules", "--trades", "--classes-ahead", "--styles-flipped"))).toBe("money-trades-classesahead-stylesflipped");
    expect(moneyFromRecord({ trades: true, stylesFlipped: true })).toStrictEqual({ trades: true, stylesFlipped: true });
  });

  it("drops the defaults, so a run with none typed passes nothing", () => {
    expect(money()).toStrictEqual({});
    expect(money("--market-prices", "calendar")).toStrictEqual({});
    expect(moneyLabel({})).toBeUndefined();
    expect(moneyLabel(money("--market-prices", "calendar"))).toBeUndefined();
  });

  it("refuses a value it does not take, asks from bidders without offers, the contract part without the medical read, and the season's room without injured reserve", () => {
    expect(() => money("--market-prices", "offer")).toThrow(/--market-prices is calendar or offers/);
    expect(() => money("--seat-future", "narrow")).toThrow(/--seat-future is wide or view/);
    expect(() => money("--gm-durability", "rumor")).toThrow(/--gm-durability is truth or record/);
    expect(() => money("--asks-from-bidders")).toThrow(/needs --market-prices offers/);
    expect(() => money("--asks-from-bidders", "--market-prices", "calendar")).toThrow(/needs --market-prices offers/);
    expect(() => money("--medical-read-contract")).toThrow(/needs --medical-read/);
    expect(() => money("--weekly-pay", "--season-room")).toThrow(/--season-room needs --injured-reserve/);
    expect(money("--season-room", "--injured-reserve")).toStrictEqual({ injuredReserve: true, seasonRoom: true });
    expect(money("--market-prices", "offers", "--asks-from-bidders")).toStrictEqual({ marketPrices: "offers", asksFromBidders: true });
  });

  it("reads --money-rules as the AB9 tuning's set: the same flags typed one by one, in any order, give the same set", () => {
    expect(money("--money-rules")).toStrictEqual(MONEY_RULES);
    const oneByOne = money("--gm-durability", "record", "--market-pick-seats", "--seat-cost", "--seat-future", "wide", "--futures-at-season-end",
      "--camp-read", "--medical-read-contract", "--medical-read", "--asks-from-bidders", "--injured-reserve", "--squad-veterans", "--street-market",
      "--veteran-terms", "--room-bids", "--extension-read", "--own-read", "--tape", "--market-prices", "offers");
    expect(oneByOne).toStrictEqual(MONEY_RULES);
    expect(JSON.stringify(oneByOne)).toBe(JSON.stringify(money("--money-rules")));
    // The set as the cap thread's four-seed grade s14 played it (2026-12-06), with cut-down day's two reads since 2026-12-25
    // and unspent cap room's room bids and veteran terms since 2026-12-26.
    expect(MONEY_RULES).toStrictEqual({
      marketPrices: "offers", veteranTape: true, streetMarket: true, squadVeterans: true, injuredReserve: true, asksFromBidders: true,
      medicalRead: true, medicalReadUnderContract: true, campRead: true, futuresAtSeasonEnd: true, seatFuture: "wide", seatCost: true,
      marketPickSeats: true, durability: "record", ownRead: true, extensionRead: true, roomBids: true, veteranTerms: true,
    });
    // A flag typed beside it with the set's own value adds nothing; with another value it is refused.
    expect(money("--money-rules", "--tape", "--market-prices", "offers", "--gm-durability", "record")).toStrictEqual(MONEY_RULES);
    expect(() => money("--money-rules", "--market-prices", "calendar")).toThrow(/--money-rules sets --market-prices offers; drop --market-prices calendar/);
    expect(() => money("--money-rules", "--seat-future", "view")).toThrow(/--money-rules sets --seat-future wide/);
    expect(() => money("--money-rules", "--gm-durability", "truth")).toThrow(/--money-rules sets --gm-durability record/);
    // More beside it is more rules.
    expect(money("--money-rules", "--trades")).toStrictEqual({ ...MONEY_RULES, trades: true });
  });

  it("names one set one way, the AB9 set `money`, and never two sets alike", () => {
    expect(moneyLabel(MONEY_RULES)).toBe("money");
    expect(moneyLabel(money("--money-rules", "--trades", "--classes-ahead"))).toBe("money-trades-classesahead");
    expect(moneyLabel(money("--camp-read", "--gm-durability", "record", "--seat-future", "wide"))).toBe("camp-seatwide-gmrecord");
    expect(moneyLabel(money("--market-prices", "offers", "--tape"))).toBe("offers-tape");
    // Cut-down day's two reads (2026-12-24): alone, and in the AB9 set since 2026-12-25, where typing them adds nothing.
    expect(moneyLabel(money("--extension-read", "--own-read"))).toBe("ownread-extread");
    expect(moneyLabel(money("--money-rules", "--own-read", "--extension-read", "--ahead-seasons", "--trades", "--classes-ahead")))
      .toBe("money-aheadseasons-trades-classesahead");
    // Own young stars' second deals (2026-12-25), built switched off: alone, and beside the AB9 set as its grade plays it.
    expect(moneyLabel(money("--second-deals"))).toBe("seconddeals");
    expect(moneyLabel(money("--money-rules", "--second-deals", "--trades", "--classes-ahead"))).toBe("money-trades-classesahead-seconddeals");
    // Unspent cap room's fixes (2026-12-26): each alone, and all three beside the AB9 set as their grades played them, where the
    // room bids and veteran terms, in the set since 2026-12-26, add nothing.
    expect(moneyLabel(money("--room-bids"))).toBe("roombids");
    expect(moneyLabel(money("--veteran-terms"))).toBe("vetterms");
    expect(moneyLabel(money("--backup-starts"))).toBe("backupstarts");
    expect(moneyLabel(money("--money-rules", "--backup-starts", "--veteran-terms", "--room-bids", "--trades", "--classes-ahead")))
      .toBe("money-trades-classesahead-backupstarts");
    expect(moneyLabel(money("--money-rules", "--second-deals", "--room-bids", "--veteran-terms", "--backup-starts", "--trades", "--classes-ahead")))
      .toBe("money-trades-classesahead-seconddeals-backupstarts");
    // Money in the season (step 15 part 3, 2026-12-26), built switched off: alone, and beside the AB9 set as its grade plays it.
    expect(moneyLabel(money("--weekly-pay"))).toBe("weeklypay");
    expect(moneyLabel(money("--injured-reserve", "--season-room"))).toBe("ir-seasonroom");
    expect(moneyLabel(money("--money-rules", "--season-room", "--weekly-pay", "--trades", "--classes-ahead"))).toBe("money-trades-classesahead-weeklypay-seasonroom");
    // Roster places in free agency (2026-12-27), built switched off: alone, and beside the AB9 set as its grade plays it.
    expect(moneyLabel(money("--roster-swaps"))).toBe("rosterswaps");
    expect(moneyLabel(money("--money-rules", "--roster-swaps", "--trades", "--classes-ahead"))).toBe("money-trades-classesahead-rosterswaps");
    // The set as s14 played it, before the two reads joined, and as it stood from 2026-12-25, before the room fixes joined: no
    // longer the AB9 set, so their records read back under their own names.
    const { ownRead: _o, extensionRead: _e, roomBids: _r, veteranTerms: _v, ...s14 } = MONEY_RULES;
    expect(moneyLabel(s14)).toBe("offers-tape-street-squadvets-ir-asks-medical-medicalcontract-camp-futures-seatcost-pickseats-seatwide-gmrecord");
    expect(sameMoney(s14, MONEY_RULES)).toBe(false);
    const { roomBids: _r2, veteranTerms: _v2, ...withReads } = MONEY_RULES;
    expect(moneyLabel(withReads)).toBe("offers-tape-street-squadvets-ir-asks-medical-medicalcontract-camp-futures-seatcost-pickseats-ownread-extread-seatwide-gmrecord");
    expect(sameMoney(withReads, MONEY_RULES)).toBe(false);
    expect(moneyLabel({ ...withReads, roomBids: true, veteranTerms: true, backupStarts: true, trades: true, classesAhead: true }))
      .toBe("money-trades-classesahead-backupstarts");
    const { durability: _d, ...withoutRecord } = MONEY_RULES;
    expect(moneyLabel(withoutRecord)).toBe("offers-tape-street-squadvets-ir-asks-medical-medicalcontract-camp-futures-seatcost-pickseats-ownread-extread-roombids-vetterms-seatwide");
    const sets = [
      {}, MONEY_RULES, withoutRecord, { ...MONEY_RULES, trades: true }, { ...MONEY_RULES, seatFuture: "view" as const },
      { ...MONEY_RULES, durability: "truth" as const }, { campRead: true }, { durability: "record" as const }, { durability: "truth" as const },
      { seatFuture: "wide" as const }, { seatFuture: "view" as const }, { marketPrices: "offers" as const }, { lowestPrice: true }, { aheadSeasons: true },
      { ownRead: true }, { extensionRead: true }, { ownRead: true, extensionRead: true }, { ...MONEY_RULES, ownRead: true, extensionRead: true, aheadSeasons: true },
      { secondDeals: true }, { ...MONEY_RULES, secondDeals: true },
      { roomBids: true }, { veteranTerms: true }, { backupStarts: true }, { roomBids: true, veteranTerms: true, backupStarts: true },
      { ...MONEY_RULES, backupStarts: true }, { ...MONEY_RULES, secondDeals: true, backupStarts: true }, s14, withReads,
      { rosterSwaps: true }, { ...MONEY_RULES, rosterSwaps: true }, { weeklyPay: true }, { ...MONEY_RULES, weeklyPay: true }, { ...MONEY_RULES, seasonRoom: true }, { ...MONEY_RULES, weeklyPay: true, seasonRoom: true },
    ];
    const labels = sets.map((m) => moneyLabel(m) ?? "(none)");
    expect(new Set(labels).size).toBe(sets.length);
    expect(sameMoney(money("--money-rules"), MONEY_RULES)).toBe(true);
    expect(sameMoney({}, money("--market-prices", "calendar"))).toBe(true);
    expect(sameMoney(MONEY_RULES, withoutRecord)).toBe(false);
  });

  it("reads a record back as it was kept, nothing at the defaults, and refuses what it does not know", () => {
    expect(moneyFromRecord(undefined)).toStrictEqual({});
    expect(moneyFromRecord({})).toStrictEqual({});
    expect(moneyFromRecord(JSON.parse(JSON.stringify(MONEY_RULES)) as Record<string, unknown>)).toStrictEqual(MONEY_RULES);
    expect(moneyFromRecord({ campRead: false, marketPrices: "calendar" })).toStrictEqual({});
    expect(() => moneyFromRecord({ campRead: "yes" })).toThrow(/campRead is "yes", not true or false/);
    expect(() => moneyFromRecord({ seatFuture: "far" })).toThrow(/seatFuture is "far", which this version does not know/);
    expect(() => moneyFromRecord({ marketPrices: undefined as unknown as string })).toThrow(/marketPrices/);
    expect(() => moneyFromRecord({ snapCounts: true })).toThrow(/snapCounts is not one this version knows/);
    expect(() => moneyFromRecord({ asksFromBidders: true })).toThrow(/needs --market-prices offers/);
  });

  it("refuses injured reserve, the medical read and the GMs' durability read on an arm with no injuries", () => {
    expect(() => assertMoneyActs(MONEY_RULES, { injuries: false }, "the development arm"))
      .toThrow("--injured-reserve, --medical-read, --gm-durability act on injuries, which the development arm has off");
    expect(() => assertMoneyActs({ durability: "truth" }, { injuries: false }, "the development arm")).toThrow(/--gm-durability act on injuries/);
    expect(() => assertMoneyActs(MONEY_RULES, { injuries: true }, "the both arm")).not.toThrow();
    // The rest act without injuries.
    expect(() => assertMoneyActs({ marketPrices: "offers", campRead: true, seatFuture: "wide", trades: true }, { injuries: false }, "the development arm")).not.toThrow();
  });

  it("names the injury record among the aging options when the GMs read durability from it, and refuses aging options without it", () => {
    const rules: AgingFlags = { abilityRules: true, durabilityPerPoint: 0.037, growth: "curve", letGoStop: true, hurtRetire: true };
    expect(withInjuryRecord(rules, MONEY_RULES)).toStrictEqual({ ...rules, keepInjuryRecord: true });
    expect(withInjuryRecord(rules, { durability: "truth" })).toBe(rules);
    expect(withInjuryRecord(rules, {})).toBe(rules);
    const settled = settleAging(withInjuryRecord(rules, MONEY_RULES));
    expect(settled.keepInjuryRecord).toBe(true);
    expect(() => assertInjuryRecordNamed(settled, MONEY_RULES, { injuries: true })).not.toThrow();
    expect(() => assertInjuryRecordNamed(settleAging(rules), MONEY_RULES, { injuries: true })).toThrow(/add --keep-injury-record/);
    expect(() => assertInjuryRecordNamed(settleAging(rules), { durability: "truth" }, { injuries: true })).not.toThrow();
    // An arm with no injuries keeps no record (and refuses the read itself, assertMoneyActs).
    expect(() => assertInjuryRecordNamed({}, MONEY_RULES, { injuries: false })).not.toThrow();
  });

  it("plays the trade market and the early classes unless typed off, in the commands only (ADR-095 §10 step 7)", () => {
    const typed = (...argv: string[]) => {
      const into: MoneyFlags = {};
      for (const a of argv) expect(readMoneyFlag(a, () => "", into)).toBe(true);
      return into;
    };
    const command = (...argv: string[]) => settleMoney(withTradesOn(typed(...argv)));
    expect(command()).toStrictEqual({ trades: true, classesAhead: true });
    expect(moneyLabel(command())).toBe("trades-classesahead");
    expect(command("--trades", "--classes-ahead")).toStrictEqual(command());
    // Off: the market alone, the early classes kept (the trade check's baseline), or both.
    expect(command("--no-trades")).toStrictEqual({ classesAhead: true });
    expect(command("--no-trades", "--no-classes-ahead")).toStrictEqual({});
    expect(() => command("--no-classes-ahead")).toThrow(/--no-classes-ahead needs --no-trades/);
    expect(() => command("--no-trades", "--styles-flipped")).toThrow(/--styles-flipped needs --trades/);
    expect(command("--styles-flipped")).toStrictEqual({ trades: true, classesAhead: true, stylesFlipped: true });
    expect(moneyLabel(command("--money-rules"))).toBe("money-trades-classesahead");
    // Settled without it (a record, a call from code or a test), only what was asked for plays.
    expect(money()).toStrictEqual({});
    expect(settleMoney(typed("--no-trades"))).toStrictEqual({});
    expect(moneyFromRecord({ classesAhead: true })).toStrictEqual({ classesAhead: true });
  });

  it("is how every command that starts a walk reads its options, so none plays without the market unless told", () => {
    const src = (...path: string[]) => readFileSync(join(__dirname, "..", "src", ...path), "utf8");
    for (const path of [["season", "careerCheckMain.ts"], ["season", "draftCheckMain.ts"], ["season", "moodCheckMain.ts"], ["meeting", "meetingCheckMain.ts"], ["playingTime", "args.ts"]]) {
      expect(src(...path), path.join("/")).toMatch(/settleMoney\(withTradesOn\(/);
    }
    // The cap check reads its own flags; the trade check sets the market itself, on or off, in every run.
    const cap = src("season", "capCheckMain.ts");
    expect(cap).toMatch(/let trades = true;/);
    expect(cap).toMatch(/let classesAhead = true;/);
    expect(src("trades", "tradeCheckMain.ts")).toMatch(/settleMoney\(\{ \.\.\.m, trades, classesAhead: true \}\)/);
  });
});
