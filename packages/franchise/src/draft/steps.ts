/**
 * The offseason's draft-side day steps and the year turn (ADR-086 §2).
 *
 * In the season's walk (`runSeason` with `through: "YEAR"`):
 *   OFF_EVAL week 1 day 1      the draft order is fixed from the finished season; waiver order follows it;
 *                              pick conditions the season decides are settled; everyone on a 53 whose
 *                              team played 3+ regular-season games earns a credited season (ADR-085 K5)
 *   OFF_RESET_FA week 1 day 1  compensatory picks, when free-agent moves are known (ADR-085's market)
 *   OFF_DRAFT week 1 day 1     the class is announced
 *   OFF_DRAFT week 3 day 4     the draft, then the undrafted scramble
 * In the next season's walk:
 *   rules.cutdown              cut-down day: the 53, waivers, practice squads
 * With injured reserve on (ADR-085 step 15 part 2, `injuredReserve`): cut-down day first puts the men
 * out for the season on the list; each week's moves on and off it run in the players' week
 * (`reserveMoves`); and on OFF_EVAL week 1 day 1, before the credited seasons, the list rejoins the
 * rosters (`reserveSeasonEnd`).
 * On OFF_EVAL week 1 day 1, right after the draft order, last season's practice squads sign their
 * reserve/future deals and join the offseason roster (`futuresAtSeasonEnd`, ADR-085 step 14, on by
 * default). Between the two walks, `turnYear`: everyone a year older; with `futuresAtSeasonEnd` false,
 * the squads join then instead, at camp, on the same deals.
 */
import {
  DEFAULT_LEAGUE_RULES, compareStamps,
  type CalendarStamp, type DraftClass, type DraftPick, type PlayerContract, type FranchiseEvent, type LeagueRules, type PlayerId, type PlayerState,
  type SaveFile, type SeasonState, type TeamId,
} from "@ff/contracts";
import type { OnTheClock } from "./draftDay.js";
import { earnsCreditedSeason } from "../cap/signings.js";
import { leagueYear, liveIn } from "../cap/money.js";
import { isDay, type DayStep, type DayStepContext, type LeaguePeople } from "../season/people.js";
import type { Rate } from "./board.js";
import { compensatoryPicks, type FreeAgentMove } from "./compensatory.js";
import { runCutdown, seasonsIn, type CoachLean } from "./cutdown.js";
import { endSquadDeal, flatCap, signFuture, type CapForSeason } from "./money.js";
import { runDraftDay } from "./draftDay.js";
import { holdCharacterTolerances } from "./character.js";
import { aheadOptionsOf, aheadView, type AheadCharacter, type AheadDurability, type AheadView } from "../cap/ahead.js";
import type { AgingOptions } from "../players/aging.js";
import type { SeatDoubt } from "../cap/seatFuture.js";
import type { PriceList } from "../cap/value.js";
import type { MedicalRead } from "../cap/medicalRead.js";
import type { LowestPrice } from "../cap/negotiation.js";
import { draftOrder, draftPicks, settleConditions } from "./order.js";
import { placeSeasonEnding, reserveSeasonEnd, reserveWeek } from "./reserve.js";
import { campViews, type CampRead } from "./campRead.js";
import { awayMen, gamesNotReported } from "../personality/didNotReport.js";
import { serveNow } from "../personality/offFieldStep.js";
import { teamsPlayingNextWeek, type PlayerStepsConfig } from "../players/steps.js";
import { bookFromSave } from "../trades/book.js";

export const DRAFT_DAYS = {
  order: { phase: "OFF_EVAL", week: 1, day: 1 },
  compensatory: { phase: "OFF_RESET_FA", week: 1, day: 1 },
  classAnnounced: { phase: "OFF_DRAFT", week: 1, day: 1 },
  draft: { phase: "OFF_DRAFT", week: 3, day: 4 },
} as const;

export interface DraftStepsConfig {
  rate: Rate;
  /** Makes draft `draft`'s class (attributes' `generateDraftClass`, reached through the caller). */
  makeClass: (draft: number, usedNames: ReadonlySet<string>) => { draftClass: DraftClass; players: PlayerState[] };
  /** A team's evaluator skill, 0..100. Default: its head coach's talent evaluation, or 50. */
  scouting?: (team: TeamId, people: LeaguePeople) => number;
  lean?: (team: TeamId) => CoachLean | undefined;
  /**
   * Last league year's free-agent moves and every contract's average a year. Absent = read from the
   * people: `freeAgentMoves` signed in the league year just ended, and the live deals' averages.
   */
  freeAgency?: (season: number, people: LeaguePeople) => { moves: FreeAgentMove[]; leagueApys: number[] } | undefined;
  /** A player's share of snaps in a season, for playing-time pick conditions (ADR-087's who-played). */
  snapShare?: (player: PlayerId, season: number) => number | undefined;
  /** The cap by season, for rookie and practice-squad pay (ADR-085's forecast). Default: flat at the rules' cap. */
  cap?: CapForSeason;
  /** ADR-085 step 13: the view ahead the cut-down judges by, shared with the league year in a season's walk (default: its own over `rate`). */
  ahead?: AheadView;
  /**
   * ADR-085 step 14: how the cut-down's market prices a man (default "rank"). A season's walk gives the
   * league year's (`LeagueYearConfig.priceList`), so the year prices a man alike from re-signing to cut-down.
   */
  priceList?: PriceList;
  /**
   * ADR-085 step 14's seat's future for cut-down day (`CutdownInput.seatFuture`; default off). A season's
   * walk gives the league year's (`LeagueYearConfig.seat.future`), unless the draft brings its own.
   */
  seatFuture?: SeatDoubt;
  /** ADR-085 step 15: cut-down day's street market for veterans (`CutdownInput.streetMarket`; default off). */
  streetMarket?: boolean;
  /** ADR-085 step 15: veterans on practice squads (`CutdownInput.squadVeterans`; default off). */
  squadVeterans?: boolean;
  /** ADR-085 step 13's seasons view for the view the draft makes for itself (`LeagueYearConfig.aheadSeasons`; default off). */
  aheadSeasons?: boolean;
  /** ADR-085 step 13's view for a man on his rookie deal, for the view the draft makes for itself (`LeagueYearConfig.aheadRookieDeals`; default off). */
  aheadRookieDeals?: boolean;
  /** The aging options the view the draft makes for itself foresees (`LeagueYearConfig.aheadAging`, ADR-087 §12.11 M2). */
  aheadAging?: AgingOptions;
  /** The durability the view the draft makes for itself weighs (`LeagueYearConfig.aheadDurability`, ADR-085 step 14; default none). */
  aheadDurability?: AheadDurability;
  /** The character reader the view the draft makes for itself weighs men by (`LeagueYearConfig.aheadCharacter`, ADR-105 §8; default none). */
  aheadCharacter?: AheadCharacter;
  /**
   * ADR-085 step 15 part 2: injured reserve and the season's signings (`./reserve.ts`; default off).
   * Cut-down day puts the men out for the season on the list before the cuts, and the list rejoins the
   * rosters when the season ends; the week's moves run in the players' week, which `runSeason` gives
   * them (`reserveMoves`), so it needs the players' injuries.
   */
  injuredReserve?: boolean;
  /**
   * ADR-085 step 14's medical read (`LeagueYearConfig.medicalRead`; `runSeason` hands the league year's
   * on): cut-down day's street market and practice squads and the season's signings pass over a man no
   * team's doctors cleared. Absent = none.
   */
  medicalRead?: MedicalRead;
  /**
   * ADR-085 step 14's small walk-away (`LeagueYearConfig.lowestPrice`; `runSeason` hands the league
   * year's on): on cut-down day's street market, practice squads and the season's signings, a man whose
   * least is above his minimum turns their pay down. Absent = none.
   */
  lowestPrice?: LowestPrice;
  /**
   * ADR-085 step 15 part 3 (`LeagueYearConfig.weeklyPay`; `runSeason` hands the league year's on): the season's
   * signings count the paychecks left, its cuts the checks earned. Absent = whole seasons.
   */
  weeklyPay?: boolean;
  /**
   * ADR-085 step 15 part 3 (`LeagueYearConfig.seasonRoom`; `runSeason` hands the league year's on), with
   * `injuredReserve`: the season's moves stay under each team's cap. Absent = none reads it.
   */
  seasonRoom?: boolean;
  /**
   * ADR-085 step 14's camp read (`./campRead.ts`; default absent): from camp on, cut-down day and the
   * season's moves see each man as the team's scouts last graded him (its draft board's draw for a man
   * drafted this season, its spring's grade for the rest) on top of the view ahead, instead of his true
   * rating. The caller hands in the spring's seed.
   */
  campRead?: CampRead;
  /**
   * ADR-085 step 14 (calendar): last season's practice squads sign their reserve/future deals and join
   * the offseason roster the day the season ends (OFF_EVAL week 1 day 1, the date those deals carry), as
   * NFL squads do once their team's season is over, so they count against the offseason limit through
   * free agency, the draft and the scramble. On by default (the owner's yes, 2026-12-18; ADR-085,
   * "Futures at season end, on by default"). False: they join at the year turn, at camp (`turnYear`),
   * the old timing, kept for comparisons.
   */
  futuresAtSeasonEnd?: boolean;
  /**
   * ADR-095 step 5b: draft-day trading, made for each draft day (`runSeason` sets it with `trades`).
   * Absent, no draft-day trades.
   */
  onTheClock?: (ctx: DayStepContext) => OnTheClock;
  /**
   * ADR-086 §14 (for ADR-095 §4b's class grades): make each class two years ahead, the day after the
   * draft before it, and hold its men (`LeaguePeople.heldProspects`) until it is announced on OFF_DRAFT
   * week 1 day 1. Before a season's draft the next two classes exist, after it the two after that; a
   * walk that finds one missing makes it on its first day. Absent or false: each class is made the day
   * it is announced, as before.
   */
  classesAhead?: boolean;
  /**
   * Real teams' cap habit B (ADR-085, "Real teams' cap habits", 2026-12-18): cut-down day and the season's
   * roster moves count what a cut adds to next season's cap against what it saves this season, so a deal
   * that costs more to cut than it saves is left alone unless its man is far worse than the one who would
   * take his place (`cutSaving`). The cap checks do the same (`LeagueYearConfig.uncuttable`). On by default;
   * `false` turns it off.
   */
  uncuttable?: boolean;
  /**
   * ADR-102 step 4: the players' personality (`runSeason`'s `personality` sets it when this is absent; set
   * here, it wins either way, for §11's checks of each part alone, step 6). On draft day each seated GM
   * first holds his character tolerances for good (`holdCharacterTolerances`), then every board reads the
   * teams' character reads (`DraftDayInput.personality`). Absent, the draft is as before.
   */
  personality?: boolean;
}

/** The drafts whose classes exist ahead on `day` of `season` (ADR-086 §14): the next two. */
export function draftsAhead(season: number, day: CalendarStamp): number[] {
  const after = compareStamps(day, { season, ...DRAFT_DAYS.draft }) >= 0;
  return after ? [season + 2, season + 3] : [season + 1, season + 2];
}

/** Every name in use: the league's men and the held classes' (a new class never repeats one). */
const namesInUse = (people: LeaguePeople) =>
  new Set([...people.players, ...(people.heldProspects ?? [])].map((p) => p.bio.displayName));

/** The save's draft block for `people` (`SaveFile.world.draft`), held prospects included (ADR-086 H1). */
export function draftForSave(people: LeaguePeople): NonNullable<SaveFile["world"]["draft"]> {
  return {
    picks: people.picks, classes: people.classes, freeAgentMoves: [...(people.freeAgentMoves ?? [])],
    ...(people.heldProspects?.length ? { heldProspects: people.heldProspects } : {}),
  };
}

/** `people` with its held prospects set to `held` (the field left out when there are none). */
function withHeld(people: LeaguePeople, held: PlayerState[]): LeaguePeople {
  const { heldProspects: _old, ...rest } = people;
  return held.length > 0 ? { ...rest, heldProspects: held } : rest;
}

export function headCoachEvaluation(team: TeamId, people: LeaguePeople): number {
  const hc = people.staff?.find((s) => s.teamId === team && s.role === "HEAD_COACH" && s.retiredAfter === undefined);
  return hc?.attributes["talentEvaluation"] ?? 50;
}

export function draftSteps(config: DraftStepsConfig): DayStep[] {
  const scouting = config.scouting ?? headCoachEvaluation;
  const capOf = (rules: LeagueRules) => config.cap ?? flatCap(rules);
  const ahead = config.ahead ?? aheadView(config.rate, aheadOptionsOf(config));
  const reserve = config.injuredReserve === true;
  return [
    // Injured reserve's season end comes before the draft order's credited seasons: men on it are on
    // full pay status, so they earn the season as the 53 do.
    ...(reserve ? [{
      id: "reserve-season-end",
      run: (people: LeaguePeople, ctx: DayStepContext) => (isDay(ctx.day, DRAFT_DAYS.order) ? reserveSeasonEnd(people) : undefined),
    }] : []),
    {
      id: "draft-order",
      run: (people, ctx) => {
        if (!isDay(ctx.day, DRAFT_DAYS.order) || ctx.state.bracket?.champion === undefined) return undefined;
        const order = draftOrder(ctx.state, ctx.seed);
        // The made draft's picks were kept for waiver order; this season's order replaces them.
        const { picks, settled } = settleConditions(people.picks.filter((p) => p.draft > ctx.season), ctx.state, config.snapShare);
        const events: FranchiseEvent[] = settled.map((payload) => ({ type: "DRAFT_PICK_CONDITION_SETTLED", payload }));
        const players = creditSeason(people, ctx.state, ctx.season);
        return { people: { ...people, players, picks, waiverOrder: order.map((r) => r.team) }, events };
      },
    },
    {
      // After the draft order, so the season's credited seasons are read off the 53s before the squads join.
      id: "futures",
      run: (people, ctx) => {
        if (config.futuresAtSeasonEnd === false || !isDay(ctx.day, DRAFT_DAYS.order)) return undefined;
        if (!people.teams.some((t) => t.practiceSquad?.length)) return undefined;
        const at: CalendarStamp = { season: ctx.day.season, phase: "OFF_EVAL", week: 1, day: 1 };
        return squadsToFutures(people, { season: ctx.day.season + 1, at, cap: capOf(ctx.rules) });
      },
    },
    {
      id: "compensatory-picks",
      run: (people, ctx) => {
        if (!isDay(ctx.day, DRAFT_DAYS.compensatory)) return undefined;
        const fa = config.freeAgency ? config.freeAgency(ctx.season, people) : movesFromPeople(people, ctx.season, config.snapShare);
        if (!fa) return undefined;
        const draft = ctx.season + 1;
        const comp = compensatoryPicks(draft, fa.moves, fa.leagueApys, draftOrder(ctx.state, ctx.seed).map((r) => r.team), ctx.rules);
        return {
          people: {
            ...people, picks: [...people.picks, ...comp],
            ...(people.freeAgentMoves ? { freeAgentMoves: people.freeAgentMoves.filter((m) => leagueYear(m.signedAt) > ctx.season) } : {}),
          },
          events: [{ type: "COMPENSATORY_PICKS_AWARDED", payload: { draft, picks: comp.map((p) => ({ team: p.owner, round: p.round, kind: p.kind })) } }],
        };
      },
    },
    {
      id: "draft-class",
      run: (people, ctx) => {
        if (!isDay(ctx.day, DRAFT_DAYS.classAnnounced)) return undefined;
        const draft = ctx.season + 1;
        const made = people.classes.find((c) => c.draft === draft);
        if (made) {
          // A class made ahead (ADR-086 §14) is announced: its men join the league.
          const ids = new Set(made.prospects.map(String));
          const held = people.heldProspects ?? [];
          const announced = held.filter((p) => ids.has(String(p.bio.id)));
          if (announced.length === 0) return undefined;
          return { people: withHeld({ ...people, players: [...people.players, ...announced] }, held.filter((p) => !ids.has(String(p.bio.id)))), events: [] };
        }
        const { draftClass, players } = config.makeClass(draft, namesInUse(people));
        return { people: { ...people, players: [...people.players, ...players], classes: [...people.classes, draftClass] }, events: [] };
      },
    },
    {
      id: "draft-day",
      run: (people, ctx) => {
        if (!isDay(ctx.day, DRAFT_DAYS.draft)) return undefined;
        const draft = ctx.season + 1;
        const picks = draftPicks(draft, draftOrder(ctx.state, ctx.seed), people.picks, ctx.rules);
        // ADR-102 step 4: each seated GM holds his character tolerances before the boards read them.
        const held = config.personality ? holdCharacterTolerances(people, ctx.seed) : people;
        const r = runDraftDay(held, {
          draft, picks, seed: ctx.seed, rules: ctx.rules, rate: config.rate, scouting: (t) => scouting(t, held), at: ctx.day, cap: capOf(ctx.rules),
          ...(config.onTheClock ? { onTheClock: config.onTheClock(ctx) } : {}),
          ...(config.personality ? { personality: true } : {}),
        });
        // The made picks stay (owners final, `overall` set) until the next order is fixed: they are the
        // waiver order a save made before then carries on with (`waiverOrderFrom`).
        const later = r.people.picks.filter((p) => p.draft !== draft);
        for (const m of r.moved) {
          const j = later.findIndex((x) => x.draft === m.draft && x.round === m.round && x.originalTeam === m.originalTeam && x.kind === m.kind);
          if (j >= 0) later[j] = { ...later[j]!, owner: m.to };
          else later.push({ draft: m.draft, round: m.round, originalTeam: m.originalTeam, owner: m.to, kind: m.kind });
        }
        return { people: { ...r.people, picks: [...later, ...r.picks] }, events: r.events };
      },
    },
    {
      // ADR-086 §14: the next two classes, made ahead and held (`classesAhead`; off by default).
      id: "classes-ahead",
      run: (people, ctx) => {
        if (!config.classesAhead) return undefined;
        const missing = draftsAhead(ctx.season, ctx.day).filter((d) => !people.classes.some((c) => c.draft === d));
        if (missing.length === 0) return undefined;
        let next = people;
        for (const draft of missing) {
          const { draftClass, players } = config.makeClass(draft, namesInUse(next));
          next = withHeld({ ...next, classes: [...next.classes, draftClass] }, [...(next.heldProspects ?? []), ...players]);
        }
        return { people: next, events: [] };
      },
    },
    {
      id: "cutdown",
      run: (people, ctx) => {
        const at = ctx.rules.cutdown ?? DEFAULT_LEAGUE_RULES.cutdown!;
        if (!isDay(ctx.day, at)) return undefined;
        // Step 15 part 2: the men out for the season go on injured reserve first, off the 53.
        // ADR-105 §11: so do the suspended men, on their own list.
        const here = serveNow(people, ctx.day);
        const placed = reserve ? placeSeasonEnding(here, ctx.day, ctx.rules) : undefined;
        const before = placed?.people ?? here;
        // ADR-085 step 13: who makes the 53 is judged ahead, through the GM's eyes, as the market judges
        // him; the depth charts stay on today's ratings.
        ahead.setToday({ at: ctx.day, people: before, rules: ctx.rules });
        const cut = runCutdown(before, {
          season: ctx.season, rules: ctx.rules, rate: config.rate, rateFor: campViews(config.campRead, ahead, before, ctx.season, scouting, ctx.seed), view: ahead,
          at: ctx.day, cap: capOf(ctx.rules),
          ...(config.lean ? { lean: config.lean } : {}), ...(config.priceList ? { priceList: config.priceList } : {}),
          ...(config.seatFuture ? { seatFuture: config.seatFuture } : {}),
          ...(config.streetMarket ? { streetMarket: true } : {}), ...(config.squadVeterans ? { squadVeterans: true } : {}),
          ...(config.medicalRead ? { medicalRead: config.medicalRead } : {}),
          ...(config.lowestPrice ? { lowestPrice: config.lowestPrice } : {}),
          ...(config.uncuttable === false ? { uncuttable: false } : {}), ...(config.seasonRoom ? { seasonRoom: true } : {}),
        });
        return placed ? { people: cut.people, events: [...placed.events, ...cut.events] } : cut;
      },
    },
  ];
}

/**
 * ADR-085 step 15 part 2: the week's moves on and off injured reserve and the season's signings
 * (`reserveWeek`), as the players' week runs them (`PlayerStepsConfig.rosterMoves`): on each week's
 * last day, for the teams with a game next week (none: nothing to do), judged by `ahead` (the view
 * the cut-down judges by, set to today, through the camp read when it is on) and priced as the cut-down
 * prices. `unfilled` is the players' lineup rule, for the side checks and the emergency signings.
 */
export function reserveMoves(
  config: DraftStepsConfig, ahead: AheadView, unfilled?: PlayerStepsConfig["unfilled"],
): NonNullable<PlayerStepsConfig["rosterMoves"]> {
  return (people, ctx) => {
    const playing = teamsPlayingNextWeek(ctx, people.teams);
    if (playing.size === 0) return undefined;
    ahead.setToday({ at: ctx.day, people, rules: ctx.rules });
    return reserveWeek(people, {
      at: ctx.day, season: ctx.season, rules: ctx.rules, state: ctx.state, seed: ctx.seed, rate: config.rate,
      rateFor: campViews(config.campRead, ahead, people, ctx.season, config.scouting ?? headCoachEvaluation, ctx.seed),
      cap: config.cap ?? flatCap(ctx.rules), playing,
      ...(config.lean ? { lean: config.lean } : {}), ...(config.priceList ? { priceList: config.priceList } : {}),
      ...(config.streetMarket ? { streetMarket: true } : {}), ...(unfilled ? { unfilled } : {}),
      ...(config.medicalRead ? { medicalRead: config.medicalRead } : {}),
      ...(config.lowestPrice ? { lowestPrice: config.lowestPrice } : {}),
      ...(config.uncuttable === false ? { uncuttable: false } : {}), ...(config.weeklyPay ? { weeklyPay: true } : {}),
      ...(config.seasonRoom ? { seasonRoom: true } : {}),
    });
  };
}

/**
 * Credited seasons (ADR-085 K5): a player on a team's 53 when the season ends is counted on full pay
 * status for every regular-season game his team played; 3+ earns the season. Read from the finished
 * season, so a saved and resumed league credits the same. Simplification until each man's games on
 * full pay status are kept: the 53 at the season's end stands for the whole season (with injured
 * reserve on, its men have rejoined the 53 by then, `reserveSeasonEnd`, so they count as real men on
 * it, on full pay status, do; a man let go in the season counts for nobody). The games a holdout missed on a
 * did-not-report list are kept, so they are left out: he earns the season from the games he was back for, and none
 * when he never came back (ADR-105 §4.1).
 * A player with none kept yet starts from his draft line (`seasonsIn`).
 */
export function creditSeason(people: LeaguePeople, state: SeasonState, season: number): PlayerState[] {
  const games = new Map<TeamId, number>();
  for (const g of state.schedule.games) {
    if (g.kind !== "REGULAR" || !state.results.some((r) => r.gameId === g.gameId)) continue;
    for (const t of [g.home, g.away]) games.set(t, (games.get(t) ?? 0) + 1);
  }
  const missed = gamesNotReported(people.teams, state);
  const onA53 = new Map<string, TeamId>();
  for (const t of people.teams) for (const id of [...t.roster, ...awayMen(t)]) onA53.set(String(id), t.id);
  return people.players.map((p) => {
    const team = onA53.get(String(p.bio.id));
    if (team === undefined) return p;
    const earned = earnsCreditedSeason((games.get(team) ?? 0) - (missed.get(String(p.bio.id)) ?? 0)) ? 1 : 0;
    return { ...p, bio: { ...p.bio, creditedSeasons: (p.bio.creditedSeasons ?? seasonsIn(p, season)) + earned } };
  });
}

export interface TurnYearOptions {
  /** The season about to start. */
  season: number;
  rules: LeagueRules;
  cap?: CapForSeason;
}

/**
 * Between seasons: everyone a year older; last year's practice squads rejoin the offseason roster,
 * each on a one-year minimum reserve/future deal in place of his squad deal (when `next` says which season).
 * A squad already moved on (`futuresAtSeasonEnd`, the default) is empty here, so it only ages everyone.
 */
export function turnYear(people: LeaguePeople, next?: TurnYearOptions): { people: LeaguePeople; events: FranchiseEvent[] } {
  const players = people.players.map((p) => ({ ...p, bio: { ...p.bio, age: p.bio.age + 1 } }));
  const at: CalendarStamp | undefined = next && { season: next.season - 1, phase: "OFF_EVAL", week: 1, day: 1 };
  return squadsToFutures({ ...people, players }, next && at ? { season: next.season, at, cap: next.cap ?? flatCap(next.rules) } : undefined);
}

/**
 * Last season's practice squads onto their teams' offseason rosters and depth charts. With `deals`,
 * each signs a one-year minimum reserve/future deal for `deals.season` dated `deals.at`, in place of
 * his squad deal, which ends then.
 */
export function squadsToFutures(
  people: LeaguePeople, deals?: { readonly season: number; readonly at: CalendarStamp; readonly cap: CapForSeason },
): { people: LeaguePeople; events: FranchiseEvent[] } {
  const byId = new Map(people.players.map((p) => [String(p.bio.id), p]));
  const events: FranchiseEvent[] = [];
  const contracts = [...(people.contracts ?? [])];
  const teams = people.teams.map((t) => {
    if (!t.practiceSquad?.length) return t;
    const depthChart = { ...t.depthChart };
    for (const id of t.practiceSquad) {
      const p = byId.get(String(id))!;
      depthChart[p.bio.position] = [...(depthChart[p.bio.position] ?? []), id];
      if (deals) {
        endSquadDeal(contracts, p.bio.id, deals.at);
        const { contract, event } = signFuture(p, t.id, deals.season, deals.at, deals.cap);
        contracts.push(contract);
        events.push(event);
      }
    }
    return { ...t, roster: [...t.roster, ...t.practiceSquad], depthChart, practiceSquad: [] };
  });
  return { people: { ...people, teams, ...(people.contracts || deals ? { contracts } : {}) }, events };
}

/**
/** A deal's average a year: its salaries and bonus over its real years. */
export function averagePerYear(c: PlayerContract): number {
  const real = c.years.filter((y) => !y.voidYear);
  return real.length === 0 ? 0 : ((c.signingBonus ?? 0) + real.reduce((s, y) => s + y.baseSalary, 0)) / real.length;
}

/**
 * The compensatory formula's inputs from the people (ADR-086 §5): the moves signed in league year
 * `season` (the one just ended), and the average a year of every deal live in it. Undefined when
 * no moves are kept.
 */
export function movesFromPeople(
  people: LeaguePeople, season: number, snapShare?: (player: PlayerId, season: number) => number | undefined,
): { moves: FreeAgentMove[]; leagueApys: number[] } | undefined {
  const kept = (people.freeAgentMoves ?? []).filter((m) => leagueYear(m.signedAt) === season);
  if (kept.length === 0) return undefined;
  const moves = kept.map(({ signedAt: _at, ...m }) => {
    const share = snapShare?.(m.player, season);
    return share === undefined ? m : { ...m, snapShare: share };
  });
  const leagueApys = (people.contracts ?? []).filter((c) => liveIn(c, season)).map(averagePerYear);
  return { moves, leagueApys };
}

/** Waiver order from a made draft's picks: round 1's slots in order (ADR-086 §8). Empty if not kept. */
export function waiverOrderFrom(picks: readonly DraftPick[], draft: number): TeamId[] {
  return picks.filter((p) => p.draft === draft && p.round === 1 && p.kind === "REGULAR" && p.overall !== undefined)
    .sort((a, b) => a.overall! - b.overall!).map((p) => p.originalTeam);
}

/**
 * The people a loaded save carries on with (ADR-086 C6): its teams and players, the draft it kept,
 * and the free agents (players on no team who are not prospects), with their deals. Waiver order is
 * the finished season's draft order once the season has finished, before that the last draft's.
 */
export function peopleFromSave(save: SaveFile): LeaguePeople {
  const w = save.world;
  const state = w.season;
  const waiverOrder = state?.bracket?.champion !== undefined
    ? draftOrder(state, save.worldSeed).map((r) => r.team)
    : waiverOrderFrom(w.draft?.picks ?? [], save.calendar.season);
  // ADR-095 step 6a: the talks with the user's team (X4's `world.trades`).
  const trades = bookFromSave(w.trades);
  return {
    teams: w.teams,
    players: w.players,
    picks: w.draft?.picks ?? [],
    classes: w.draft?.classes ?? [],
    ...(w.draft?.heldProspects?.length ? { heldProspects: w.draft.heldProspects } : {}),
    freeAgents: w.players.filter((p) => p.teamId === undefined && p.bio.draft !== "PROSPECT").map((p) => p.bio.id),
    // A league without the money side saves an empty book; the meeting would take everyone off it for leaving.
    ...(w.contracts.length > 0 ? { contracts: w.contracts } : {}),
    ...(w.deadMoney?.length ? { deadMoney: w.deadMoney } : {}),
    ...(w.draft?.freeAgentMoves.length ? { freeAgentMoves: w.draft.freeAgentMoves } : {}),
    ...(w.staff.length > 0 ? { staff: w.staff } : {}),
    ...(waiverOrder.length > 0 ? { waiverOrder } : {}),
    ...(trades ? { trades } : {}),
  };
}
