/**
 * ADR-095's day steps (`tradeSteps`), switched off unless `runSeason` gets `trades`:
 *
 * - Each day, every seated GM who does not yet hold his trade traits takes them for good (step 7,
 *   `holdTradeTraits`): his front-office style, pick chart, future-pick dial and habit of leading with
 *   an offer, as drawn that day (or with the style flipped, `styles`), so a new season's seed draws
 *   none of them again.
 * - The draft buzz (step 5b) on its days once a class is announced, and at each regrade moment while
 *   classes are made early (5c). With the players' personality on (ADR-102 step 4, `personality`), its
 *   board reads the public's character read, and it names the men whose red flag leaked, with the reason.
 * - The day's upkeep of the talks with the user's team (step 6a, `talkUpkeep`): the window's close ends
 *   them, an offer that stood its three days lapses, a talk whose pieces moved elsewhere ends. With no
 *   user there are none, and the step does nothing.
 * - The trade market (step 5a): the calls of each week's trade day while the window is open. With the
 *   user at the GM's desk, a computer GM's call that names his team goes to him (`openToUser`); with the
 *   coach's seat alone, his computer GM's agreed deals wait for his yes (`holdForCoach`).
 *
 * Draft-day trading itself runs inside the draft (`draftDayTrades`).
 */
import { createRng } from "@ff/contracts";
import { aheadOptionsOf, aheadView } from "../cap/ahead.js";
import { consensusBoard } from "../draft/board.js";
import { draftCharacter } from "../draft/character.js";
import { draftRate } from "../draft/draftDay.js";
import { isDay, type DayStep } from "../season/people.js";
import { draftBuzz } from "./draftDay.js";
import {
  callsToday, marketContext, marketDay, TRADE_DAY, TRADE_STREAM, type MarketContext, type TradeStepsConfig,
} from "./market.js";
import { classMen, classReads, isRegradeDay } from "./reads.js";
import { holdForCoach, openToUser, talkUpkeep } from "./talks.js";
import { holdTradeTraits } from "./traits.js";
import { tradeableDrafts, tradeWindowOpen } from "./window.js";

/** Step 5b: the days the draft buzz is told once the class is announced; with classes made early, each regrade moment too (5c). */
export const BUZZ_DAYS = [{ phase: "OFF_DRAFT", week: 1, day: 2 }, { phase: "OFF_DRAFT", week: 3, day: 3 }] as const;

export function tradeSteps(config: TradeStepsConfig): DayStep[] {
  const ahead = config.ahead ?? aheadView(config.rate, aheadOptionsOf({}));
  const classRead = classReads(config.makeClass, config.rate);
  const user = config.user;
  return [{
    id: "trade-traits",
    run: (people, ctx) => {
      const held = holdTradeTraits(people, ctx.seed, config.styles);
      return held === people ? undefined : { people: held, events: [] };
    },
  }, {
    id: "draft-buzz",
    run: (people, ctx) => {
      // Step 5b's days once the class is announced; with classes made early (5c), each regrade moment too.
      const upcoming = tradeableDrafts(ctx.day)[0]!;
      const early = isRegradeDay(ctx.day) && (people.heldProspects?.length ?? 0) > 0;
      if (!BUZZ_DAYS.some((d) => isDay(ctx.day, d)) && !early) return undefined;
      const draft = early ? upcoming : ctx.season + 1;
      // ADR-102 step 4: the public's character read marks its board, and names the men whose flag leaked.
      const prospects = config.personality ? classMen(people, draft) : undefined;
      const character = prospects && prospects.length > 0 ? draftCharacter({
        draft, prospects, teams: people.teams.map((t) => t.id), staff: people.staff, seed: ctx.seed, rate: config.rate, at: ctx.day,
      }) : undefined;
      // The board and the teams' needs on the draft's own grade (`draftRate`), as the draft will read them.
      const rate = draftRate(people, config.rate);
      const payload = character && prospects
        ? draftBuzz(people, draft, rate, ctx.seed, character.consensus(consensusBoard(prospects, rate, ctx.seed, draft)), character.leaked)
        : draftBuzz(people, draft, rate, ctx.seed);
      return payload ? { people, events: [{ type: "DRAFT_BUZZ", payload }] } : undefined;
    },
  }, {
    id: "trade-talks",
    run: (people, ctx) => talkUpkeep(people, ctx.day, ctx.rules),
  }, {
    id: "trade-market",
    run: (people, ctx) => {
      if (ctx.day.day !== TRADE_DAY || !tradeWindowOpen(ctx.day, ctx.rules)) return undefined;
      const rng = createRng(ctx.seed, TRADE_STREAM).fork(`${ctx.day.season}/${ctx.day.phase}/${ctx.day.week}/${ctx.day.day}`);
      const calls = callsToday(config, ctx.day, people.teams.length, rng);
      if (calls === 0) return undefined;
      const hooks: Pick<MarketContext, "toUser" | "holdForCoach"> = user
        ? user.gm
          ? { toUser: (call, r, events) => openToUser(c, user, call, r, events) }
          : { holdForCoach: (deal, events) => holdForCoach(c, user, deal, events) }
        : {};
      const c = marketContext(config, ahead, classRead, people, { at: ctx.day, season: ctx.season, seed: ctx.seed, rules: ctx.rules, state: ctx.state }, hooks);
      const events = marketDay(c, rng, calls);
      return events.length > 0 || c.people !== people ? { people: c.people, events } : undefined;
    },
  }];
}
