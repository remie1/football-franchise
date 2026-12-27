/**
 * ADR-103 step 3: the GM's cap briefings to the coach at the money moments (the owner's ask of
 * 2026-12-18; the proposal doc's "Briefings at the money moments": "Like a real cap meeting, the GM brings
 * the outlook before the coach acts").
 *
 * Each moment comes a week before the window it is about, on the same day of the week, so the coach has
 * the week to act: the tag deadline (the day the new cap is set), the new league year (free agency), the
 * draft, cut-down day and the trade deadline. The season's end is the day the offseason opens (the draft
 * order's day), a week before re-signing opens. The days are read from the windows' own days, so they
 * move with them.
 *
 * The briefing reads the team's books as the GM's read counts them (`gmOutlook`): exact money (the
 * owner's 2a), the computer teams' yardsticks. Only the coach's own team is briefed: `GM_CAP_BRIEFING`
 * (contracts edit C3), from `capBriefingSteps`.
 */
import {
  CALENDAR_PHASE_ORDER, DEFAULT_LEAGUE_RULES, compareStamps,
  type CalendarPhase, type CalendarStamp, type CapMoment, type LeagueRules, type TeamId,
} from "@ff/contracts";
import { LEAGUE_YEAR_DAYS, rookieReserve, type CapForSeason, type LeagueYearConfig } from "./leagueYear.js";
import { adjustedCap } from "./seasonRoom.js";
import { teamCapPlan } from "./leaning.js";
import { leagueYear, teamCapTotal, transactionYear } from "./money.js";
import { gmOutlook, type GmReadInput } from "./gmRead.js";
import { DRAFT_DAYS } from "../draft/steps.js";
import { phaseWeeks } from "../calendar/clock.js";
import type { DayStep, LeaguePeople } from "../season/people.js";

/** A day in any season's calendar. */
export interface CalendarDay {
  readonly phase: CalendarPhase;
  readonly week: number;
  readonly day: number;
}

/** The day a week before `at`, the same day of the week: a week back in its phase, or the last week of the phase before. */
export function weekBefore(at: { readonly phase: string; readonly week: number; readonly day: number }, rules: LeagueRules): CalendarDay {
  const phase = at.phase as CalendarPhase;
  if (at.week > 1) return { phase, week: at.week - 1, day: at.day };
  const i = CALENDAR_PHASE_ORDER.indexOf(phase);
  if (i < 1) throw new Error(`weekBefore: no phase before ${at.phase} in a season's calendar`);
  const before = CALENDAR_PHASE_ORDER[i - 1]!;
  return { phase: before, week: phaseWeeks(before, rules), day: at.day };
}

/** Each money moment's day in a season's calendar, in the calendar's order. */
export function capMomentDays(rules: LeagueRules): readonly { readonly moment: CapMoment; readonly at: CalendarDay }[] {
  return [
    { moment: "CUTDOWN", at: weekBefore(rules.cutdown ?? DEFAULT_LEAGUE_RULES.cutdown!, rules) },
    { moment: "TRADE_DEADLINE", at: weekBefore(rules.tradeDeadline, rules) },
    { moment: "SEASON_END", at: DRAFT_DAYS.order },
    // A week before the tag deadline and re-signing's last round: the day the new cap is set.
    { moment: "RESIGNING", at: weekBefore(LEAGUE_YEAR_DAYS.reSign, rules) },
    { moment: "FREE_AGENCY", at: weekBefore(LEAGUE_YEAR_DAYS.newYear, rules) },
    { moment: "DRAFT", at: weekBefore(DRAFT_DAYS.draft, rules) },
  ];
}

/** The money moment whose briefing falls on `day`, if one does. */
export function capMomentOn(day: CalendarStamp, rules: LeagueRules): CapMoment | undefined {
  return capMomentDays(rules).find((m) => m.at.phase === day.phase && m.at.week === day.week && m.at.day === day.day)?.moment;
}

/**
 * The GM's read input for `team`'s books on `day`, as a briefing reads them: the league's deals and dead
 * money; the room carried into the league year the read counts (in February, the coming one: the room the
 * team has now carries over, as the computer teams count on it then); the 53 in the season; each draft
 * class still to come at its picks' estimated first-year cap numbers (`rookieReserve`, the computer
 * teams' yardstick); the team's own cushion (`teamCapPlan`). `play`: how the league plays money in the season
 * (ADR-085 step 15 part 3): with the season's room, a team over its cap carries what it is over by into the
 * next year, and its cushion grows with the cap; with weekly pay, a cut in the season owes the checks earned.
 */
export function briefingInput(
  team: TeamId, people: LeaguePeople, day: CalendarStamp, rules: LeagueRules, cap: CapForSeason, play: Pick<LeagueYearConfig, "weeklyPay" | "seasonRoom"> = {},
): GmReadInput {
  const contracts = people.contracts ?? [];
  const dead = people.deadMoney ?? [];
  const year = transactionYear(day);
  const now = leagueYear(day);
  const left = () => adjustedCap(team, now, people, cap) - teamCapTotal(team, now, contracts, dead).total;
  const carryover = year > now ? (play.seasonRoom === true ? left() : Math.max(0, left())) : adjustedCap(team, year, people, cap) - cap(year);
  const roster = people.teams.find((t) => t.id === team)?.roster.length;
  // Draft D is held in season D - 1's calendar (`draftSteps`: draft = season + 1).
  const toCome = (season: number) => compareStamps(day, { season: season - 1, ...DRAFT_DAYS.draft }) < 0;
  return {
    team, at: day, contracts, dead,
    players: new Map(people.players.map((p) => [String(p.bio.id), p])),
    cap, carryover, ...(roster !== undefined ? { roster } : {}),
    draftClass: (season) => (toCome(season) ? rookieReserve(team, season, people, rules, cap) : 0),
    cushion: teamCapPlan(team, people.staff, play.seasonRoom === true ? cap(year) : undefined).cushion, rules,
    ...(play.weeklyPay === true ? { weeklyPay: true } : {}),
  };
}

/** The briefings' config: whose GM briefs, and the cap he counts by. */
export interface CapBriefingConfig {
  /** The coach's own team: the only one briefed. */
  readonly team: TeamId;
  /** The league's cap by season; the season's shared cap (the league year's) when absent. */
  readonly cap?: CapForSeason;
  /** How the league plays money in the season (ADR-085 step 15 part 3); `runSeason` hands the league year's on. */
  readonly weeklyPay?: boolean;
  readonly seasonRoom?: boolean;
}

/**
 * ADR-103 step 3: on each money moment's day, the coach's GM briefs him (`GM_CAP_BRIEFING`), with the
 * books as the day's other steps left them. A team with no GM is not briefed. Nothing else changes.
 */
export function capBriefingSteps(config: CapBriefingConfig & { readonly cap: CapForSeason }): DayStep[] {
  return [{
    id: "cap-briefing",
    run(people, ctx) {
      const moment = capMomentOn(ctx.day, ctx.rules);
      if (!moment) return undefined;
      const gm = (people.staff ?? []).find((s) => s.teamId === config.team && s.role === "GM" && s.retiredAfter === undefined);
      if (!gm) return undefined;
      const o = gmOutlook(briefingInput(config.team, people, ctx.day, ctx.rules, config.cap, config));
      return {
        people,
        events: [{
          type: "GM_CAP_BRIEFING",
          payload: {
            team: config.team, gm: gm.id, moment, at: ctx.day,
            books: o.books.map((b) => ({ ...b })), warnings: o.warnings.map((w) => ({ ...w })), restructures: o.restructures.map((r) => ({ ...r })),
          },
        }],
      };
    },
  }];
}
