/**
 * ADR-095 §3.1 (step 4): a player's net surplus value to one team, read off the league. The league
 * side of `playerValue.ts`: his seasons ahead through the team's GM's eyes (`AheadView`), his help to
 * that team's men at his position at the market's price of a point (`helpOf`, ADR-085 step 14), and
 * what the team would pay him if he were theirs after a trade (`tradePlayer`, step 2: what is left of
 * this season's salary, his later years without the old team's bonus money).
 *
 * The holder's own view reads the same costs: his bonus money is the holder's whichever way it goes
 * (kept, it stays on the cap; traded, it accelerates), so the choice turns on the rest. The dead money a
 * trade charges the holder is counted where the deal is weighed (step 5), not here.
 *
 * Simplification (CHOSEN, step 7 may revisit): his teammates are read at today's ratings in every season.
 */
import type { CalendarStamp, LeagueRules, PlayerState, TeamId } from "@ff/contracts";
import { DEFAULT_LEAGUE_RULES } from "@ff/contracts";
import { AHEAD, type AheadView } from "../cap/ahead.js";
import { capNumber, transactionYear } from "../cap/money.js";
import { TAG_GROUP } from "../cap/rules.js";
import type { MarketCurves } from "../cap/value.js";
import { helpOf } from "../cap/valueForMoney.js";
import type { Rate } from "../draft/board.js";
import { liveContract } from "../draft/money.js";
import type { LeaguePeople } from "../season/people.js";
import { tradePlayer } from "./money.js";
import { netSurplus, styleRead, type SeasonAhead, type SurplusInput } from "./playerValue.js";

/** What the league looks like to the valuing team today. */
export interface TradeValueContext {
  readonly people: Pick<LeaguePeople, "teams" | "players" | "contracts">;
  readonly at: CalendarStamp;
  readonly rules?: Pick<LeagueRules, "weeksPerSeason">;
  /** The market's curves for the season (`marketCurves`), made once by the caller. */
  readonly curves: MarketCurves;
  /** Each team's eyes today (its GM's grades). */
  readonly rateFor: (team: TeamId) => Rate;
  /** The view ahead (`aheadView`), set to today. */
  readonly view: AheadView;
}

/** A team that holds no one: the receiving side of a costing trade (`tradePlayer` needs a team other than his). */
const NO_TEAM = "__trade-value__" as TeamId;

/**
 * The seasons `team` would have him: this one first, as many as it looks ahead (its direction's years,
 * one more for a man who would be a backup there, three at most) and his deal covers. Empty for a man
 * with no live deal.
 *
 * With `read` (step 7), the GM's read of the man's later seasons leans by his style (§3.3,
 * `styleRead`): a traditional GM reads a share of the man's own hidden curve beyond the typical man's
 * (`AheadView.curveGapAt`), more for his own men. Absent, the typical man's read, as before.
 */
export function seasonsAheadFor(
  team: TeamId, p: PlayerState, ctx: TradeValueContext, backup = false, read?: { readonly style: number; readonly own: boolean },
): SeasonAhead[] {
  const c = liveContract(ctx.people.contracts ?? [], p.bio.id, ctx.at);
  if (!c) return [];
  const received = tradePlayer(c, NO_TEAM, ctx.at, ctx.rules ?? DEFAULT_LEAGUE_RULES).received;
  const year = transactionYear(ctx.at);
  const years = received.years.filter((y) => !y.voidYear && y.season >= year).sort((a, b) => a.season - b.season);
  const horizon = Math.min(AHEAD.most, ctx.view.yearsAhead(team) + (backup ? AHEAD.backupExtra : 0));
  const rate = ctx.rateFor(team);
  const today = rate(p);
  const id = String(p.bio.id);
  const roster = ctx.people.teams.find((t) => t.id === team)?.roster ?? [];
  const byId = new Map(ctx.people.players.map((x) => [String(x.bio.id), x]));
  const here = roster.map((r) => byId.get(String(r))).filter((x): x is PlayerState => x !== undefined && String(x.bio.id) !== id && x.bio.position === p.bio.position).map(rate);
  const curve = ctx.curves.get(TAG_GROUP[p.bio.position]);
  const changeAt = (k: number): number => {
    const typical = ctx.view.changeAt(team, p, k);
    const gap = read && ctx.view.curveGapAt ? ctx.view.curveGapAt(p, k) : 0;
    return gap === 0 ? typical : styleRead({ typicalChange: typical, ownCurveChange: typical + gap, own: read!.own, style: read!.style });
  };
  return years.slice(0, Math.max(1, horizon)).map((y, k) => ({
    help: helpOf({ position: p.bio.position, here, grade: today + (k > 0 ? changeAt(k) : 0), curve }),
    cost: capNumber(y),
  }));
}

/** His net surplus value to `team` in dollars (§3.1), with the stance, biases and extras the caller knows. */
export function playerTradeValue(
  team: TeamId, p: PlayerState, ctx: TradeValueContext,
  extras: Omit<SurplusInput, "seasons"> & { readonly backup?: boolean } = {},
): number {
  const { backup, ...rest } = extras;
  return netSurplus({ ...rest, seasons: seasonsAheadFor(team, p, ctx, backup) });
}
