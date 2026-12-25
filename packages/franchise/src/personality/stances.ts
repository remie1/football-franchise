/**
 * ADR-105 §3 and §4 (build step 2): camp stances, holdouts and hold-ins, in the season's walk with
 * `personalitySteps({ holdouts: true })`. A day step after the weekly mood step, so it reads the week's moods:
 *
 *   camp's reporting day   training camp week 1 day 1, after the league year's camp extensions: each man on a
 *                          team's roster, not out hurt, under a deal for the season he has played under that
 *                          a new deal could replace (a rookie deal once his third season is done), or under a
 *                          tag (though a tagged man is not extended before the season is over), weighs
 *                          a stance (`campStanceChance`): his money grievance (the weekly money score, or
 *                          the gap between his pay and his worth, what his position pays men of his talent,
 *                          if larger; heavier in his deal's last year and the year before; a tagged man's at
 *                          least the tag's) times his leverage (his place in his position's talent, less off
 *                          its starting lineup, and his worth), his unhappiness and his volatility, less his
 *                          loyalty bond.
 *                          One who takes it holds in (reports, does not
 *                          practice) or holds out (stays away), weighing what staying away would cost him
 *                          (`holdoutChance`: camp's fines, a free agent's preseason pay, the bonus his team
 *                          may take back, and the accrued season, which a man short of four weighs most); a
 *                          tagged man stays away, as in the real league (no fines, nothing kept by
 *                          reporting). A holdout under contract loses the season's accrued credit
 *                          (`accruedLost`). Camp stances are public (`PLAYER_STANCE_TAKEN`).
 *   each week's end        of camp and the preseason: his team answers (GM, `STANCE_ANSWERED`, decided by its
 *                          computer staff until the game host has the screens, §13): it extends him at his
 *                          price, which the league year's step does earlier the same day
 *                          (`stanceExtensions`), or it waits. A holdout's fines add up, and a man not extended
 *                          may give in (`giveInChance`, rising with the fines paid and as the first game nears).
 *                          Shopping him waits for the trade market's list of men a team must move (§5, the
 *                          note's step 3), and a president's taking the talks over for his (§10.2, step 8).
 *   camp's last day        the Sunday before the first game, when camp's fines stop: a hold-in plays in the
 *                          first game (`FIRST_GAME`); a holdout still away reports (`GAVE_IN`). Going on into
 *                          the season (§4.1) waits for the reserve list's "did not report" kind (B6).
 *   every day              a stance whose man has left his team ends: `TRADED`, `RELEASED`, `RETIRED`.
 *
 * A stance settled by a deal lifts his mood; one he lost (he gave in, or played without a new deal) sours it
 * and his loyalty bond, as a head coach he played under leaving does (the weekly step's loyalty fade). The
 * fines and any bonus his team takes back go on the end event, for the news, never the cap. What a stance does
 * to his weeks the players' steps read from the memory (`campStanceWeek`): a holdout is away from his team (no
 * practice growth or practice injuries; his own workouts), a hold-in is with it but does not practice, and
 * both are off the depth chart, so their backups take the camp snaps, a hold-in back on it on camp's last day.
 *
 * Every draw is forked from the season seed by what it is for and whose it is, so a carried-on walk draws what
 * a straight one draws; what the step needs to carry on lives in `people.playerMemory.personality`, which a save
 * keeps. Sizes: `CAMP_STANCE`.
 */
import {
  attrId, compareStamps, createRng, getAttr, playerId, teamId,
  type CalendarStamp, type FranchiseEvent, type LeagueRules, type NeedId, type PlayerContract, type PlayerState, type PlayerStance, type Position,
} from "@ff/contracts";
import type { DayStep, DayStepContext, LeaguePeople } from "../season/people.js";
import { DAYS_PER_WEEK, phaseWeeks } from "../calendar/clock.js";
import { decisionSeason } from "../cap/ahead.js";
import { ageFactorAt, apyOf } from "../cap/value.js";
import { seasonsIn } from "../draft/cutdown.js";
import { STARTERS } from "../draft/board.js";
import { headCoachOf } from "../players/lineup.js";
import { readSheet } from "../players/sheet.js";
import { emptyMemory } from "../players/types.js";
import type { PersonalityMemory, StanceMemory } from "./memory.js";
import { loyaltyScore, moneyScore } from "./needs.js";
import { CAMP_STANCE, WEEKLY_MOOD } from "./rates.js";
import { stageWeight } from "./stage.js";
import { readBook, type Book } from "./book.js";

export const STANCE_STREAM = "franchise:personality:stance";

const CAMP: readonly PlayerStance[] = ["HOLDOUT", "HOLD_IN"];
const clamp = (x: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, x));
const logistic = (x: number): number => 1 / (1 + Math.exp(-x));
const round2 = (x: number): number => Math.round(x * 100) / 100 + 0; // + 0: no -0

/** Camp's reporting day: the season's first (training camp week 1 day 1). */
export function isReportingDay(day: Pick<CalendarStamp, "phase" | "week" | "day">): boolean {
  return day.phase === "TRAINING_CAMP" && day.week === 1 && day.day === 1;
}

/** Camp's last day: the Sunday before the first game (the preseason's last week's last day), when camp's fines stop. */
export function isCampsLastDay(day: Pick<CalendarStamp, "phase" | "week" | "day">, rules: LeagueRules): boolean {
  return day.phase === "PRESEASON" && day.week === phaseWeeks("PRESEASON", rules) && day.day === DAYS_PER_WEEK;
}

/** Camp's weeks, from the reporting day to its last day (training camp and the preseason). */
export function campWeeks(rules: LeagueRules): number {
  return phaseWeeks("TRAINING_CAMP", rules) + phaseWeeks("PRESEASON", rules);
}

/** The camp week a day is in, 1 to `campWeeks`; 0 out of camp. */
function campWeekOf(day: Pick<CalendarStamp, "phase" | "week">, rules: LeagueRules): number {
  if (day.phase === "TRAINING_CAMP") return day.week;
  if (day.phase === "PRESEASON") return phaseWeeks("TRAINING_CAMP", rules) + day.week;
  return 0;
}

/** REPORTED (`CAMP_STANCE.finePerDay`): a day away from camp's fine in a league year, on a rookie deal or a veteran's. */
export function campFinePerDay(season: number, rookieDeal: boolean): number {
  const table = rookieDeal ? CAMP_STANCE.finePerDay.rookie : CAMP_STANCE.finePerDay.veteran;
  for (const [last, amount] of table) if (season <= last) return amount;
  return table[table.length - 1]![1];
}

/** REPORTED (`CAMP_STANCE.bonusBack`): the share of the year's bonus money a team may take back after `days` days away. */
export function bonusBackShare(days: number): number {
  const B = CAMP_STANCE.bonusBack;
  if (days <= B.freeDays) return 0;
  return Math.min(B.most, B.first + B.perDay * (days - B.freeDays - 1));
}

/** The year's bonus money a team may take a share of: the season's signing and option bonus shares and its roster bonus. */
export function yearBonus(c: PlayerContract, season: number): number {
  const y = c.years.find((x) => x.season === season && x.voidYear !== true);
  return y === undefined ? 0 : y.signingBonusProration + (y.optionBonusProration ?? 0) + (y.rosterBonus ?? 0);
}

/** The deal's base salary in a season (0 when it has no such year). */
function baseIn(c: PlayerContract, season: number): number {
  return c.years.find((x) => x.season === season && x.voidYear !== true)?.baseSalary ?? 0;
}

/** Is his deal a tag's (franchise or transition)? */
export const isTagDeal = (c: PlayerContract): boolean => c.kind === "FRANCHISE_TAG" || c.kind === "TRANSITION_TAG";

/**
 * §3, §4: the chance he takes a camp stance on the reporting day (`CAMP_STANCE.take`). `grievance` is his money
 * grievance, weighted (0 and up); `leverage` his place in his position's talent, less off the starting lineup
 * and for a worth below the league's yardstick (0 to 1); `mood` -100 to 100; `bond` his loyalty bond, weighted.
 */
export function campStanceChance(x: { grievance: number; leverage: number; mood: number; volatility: number; bond: number }): number {
  const T = CAMP_STANCE.take;
  return logistic(T.base + T.grievance * x.grievance * x.leverage + T.mood * Math.max(0, -x.mood) / 100
    + T.volatility * (x.volatility - 50) / 50 - T.bond * Math.max(0, x.bond));
}

/**
 * §4 (Q10 a): the chance a man not on a tag stays away rather than holds in (`CAMP_STANCE.holdout`). `costShare`
 * is what staying away all camp would cost him over his pay a year; `shortOfFreeAgency` whether he has fewer
 * accrued seasons than free agency needs.
 */
export function holdoutChance(x: { volatility: number; grievance: number; costShare: number; shortOfFreeAgency: boolean }): number {
  const H = CAMP_STANCE.holdout;
  return logistic(H.base + H.volatility * (x.volatility - 50) / 50 + H.grievance * x.grievance - H.cost * Math.max(0, x.costShare)
    - (x.shortOfFreeAgency ? H.accrued : 0));
}

/** §4: the chance he gives in this week, while his team waits (`CAMP_STANCE.giveIn`). `campGone` 0 to 1. */
export function giveInChance(x: { finesShare: number; campGone: number }): number {
  const G = CAMP_STANCE.giveIn;
  return logistic(G.base + G.fines * Math.max(0, x.finesShare) + G.near * clamp(x.campGone, 0, 1));
}

/** His team's limit at his price this week (`CAMP_STANCE.extend`): its value of him, a little more each week the stance has stood. */
export function stanceLimit(value: number, weeks: number): number {
  const E = CAMP_STANCE.extend;
  return value * (1 + Math.min(E.most, E.stretch * Math.max(0, weeks)));
}

/** His live camp stance against his team (absent: none, or one against a team he has left). */
export function campStanceOf(memory: PersonalityMemory | undefined, id: string, team: string | undefined): StanceMemory | undefined {
  const s = memory?.stances?.[id];
  return s !== undefined && team !== undefined && s.team === team && CAMP.includes(s.stance) ? s : undefined;
}

/**
 * What a live camp stance does to his week (§4), for the players' steps: a holdout is away from his team (`away`),
 * a hold-in is with it but does not practice; both are off the depth chart (`offChart`), so their backups take
 * the camp snaps, except a hold-in on camp's last day, whose chart is the first game's: he plays in it.
 */
export function campStanceWeek(
  memory: PersonalityMemory | undefined, id: string, team: string | undefined, day: CalendarStamp, rules: LeagueRules,
): { away: boolean; offChart: boolean } | undefined {
  const s = campStanceOf(memory, id, team);
  if (s === undefined) return undefined;
  const away = s.stance === "HOLDOUT";
  return { away, offChart: away || !isCampsLastDay(day, rules) };
}

/** The ids off the depth chart this week for a camp stance (`campStanceWeek`), of the men on these teams' rosters. */
export function offChartForStances(people: Pick<LeaguePeople, "teams" | "playerMemory">, day: CalendarStamp, rules: LeagueRules): ReadonlySet<string> | undefined {
  const stances = people.playerMemory?.personality?.stances;
  if (stances === undefined || Object.keys(stances).length === 0) return undefined;
  const out = new Set<string>();
  for (const team of people.teams) {
    for (const pid of team.roster) {
      const w = campStanceWeek(people.playerMemory?.personality, String(pid), String(team.id), day, rules);
      if (w?.offChart) out.add(String(pid));
    }
  }
  return out.size > 0 ? out : undefined;
}

/**
 * §3's worth: what his position pays men of his talent (the pay at his place in its talent, among the men with
 * live deals), less with age as the market's prices are (`ageFactorAt`); and the league's yardstick for it, the
 * pay at `CAMP_STANCE.take.worthPlace` among every live deal.
 */
function worthReader(book: Book, players: ReadonlyMap<string, PlayerState>): { worth: (p: PlayerState) => number; scale: number } {
  const pays = new Map<Position, number[]>();
  const all: number[] = [];
  for (const [id, c] of book.deal) {
    const pos = players.get(id)?.bio.position;
    if (pos === undefined) continue;
    const apy = apyOf(c);
    (pays.get(pos) ?? pays.set(pos, []).get(pos)!).push(apy);
    all.push(apy);
  }
  for (const list of pays.values()) list.sort((a, b) => a - b);
  all.sort((a, b) => a - b);
  const at = (list: readonly number[], place: number): number => {
    if (list.length === 0) return 0;
    const x = clamp(place, 0, 1) * (list.length - 1);
    const i = Math.floor(x);
    return list[i]! + (list[Math.min(i + 1, list.length - 1)]! - list[i]!) * (x - i);
  };
  return {
    worth: (p) => at(pays.get(p.bio.position) ?? [], book.talentPlace.get(String(p.bio.id)) ?? 0) * ageFactorAt(p.bio.age),
    scale: Math.max(1, at(all, CAMP_STANCE.take.worthPlace)),
  };
}

/**
 * His money grievance at camp (§4, `CAMP_STANCE.take`): the larger of the weekly money score's and the gap to his
 * worth, weighted, heavier near his deal's end; a tag's at least the tag's.
 */
function grievanceOf(p: PlayerState, deal: PlayerContract, book: Book, season: number, worth: number): number {
  const id = String(p.bio.id);
  const real = deal.years.filter((y) => y.voidYear !== true && y.season >= season);
  const last = real.length <= 1;
  const early = deal.kind === "ROOKIE" && season - decisionSeason(deal.signedAt) < WEEKLY_MOOD.money.rookieSeasons;
  const score = moneyScore(book.payPlace.get(id) ?? 0.5, book.talentPlace.get(id) ?? 0.5, early);
  const pay = Math.max(1, apyOf(deal));
  const gap = worth > pay ? Math.min(CAMP_STANCE.take.gapMost, Math.log(worth / pay)) : 0;
  const weight = (readSheet(p, true).needs.money ?? 1) * stageWeight("money", p.bio.age);
  const near = last ? WEEKLY_MOOD.money.contractYear : real.length === 2 ? CAMP_STANCE.take.yearBefore : 1;
  const g = Math.max(0, -score, gap) * weight * near;
  return isTagDeal(deal) ? Math.max(g, CAMP_STANCE.take.tagged * weight) : g;
}

/** What staying away all camp would cost him, over his pay a year (§4): the fines (a rookie deal's in part), a free agent's preseason pay, the bonus his team may take back. */
function holdoutCost(deal: PlayerContract, season: number, rules: LeagueRules): number {
  const pay = Math.max(1, apyOf(deal));
  const days = campWeeks(rules) * DAYS_PER_WEEK;
  const rookie = deal.kind === "ROOKIE";
  const fines = days * campFinePerDay(season, rookie) * (rookie ? CAMP_STANCE.holdout.rookieFines : 1);
  const preseason = deal.kind === "VETERAN" ? CAMP_STANCE.preseasonGames * baseIn(deal, season) / rules.weeksPerSeason : 0;
  const bonus = bonusBackShare(days) * yearBonus(deal, season);
  return (fines + preseason + bonus) / pay;
}

/** Can a new deal replace this one now (§4)? A rookie deal once his third season is done; never a practice squad's. */
function replaceable(p: PlayerState, deal: PlayerContract, season: number): boolean {
  if (deal.kind === "PRACTICE_SQUAD") return false;
  return deal.kind !== "ROOKIE" || seasonsIn(p, season) >= ROOKIE_EXTENSION_SEASONS;
}

/** A drafted player may sign a new deal once his third season is done (the real rule; the league year's `MARKET.rookieExtensionSeasons`). */
const ROOKIE_EXTENSION_SEASONS = 3;

function withMemory(people: LeaguePeople, memory: PersonalityMemory): LeaguePeople {
  return { ...people, playerMemory: { ...(people.playerMemory ?? emptyMemory()), personality: memory } };
}

/** The camp stances' day step (§3, §4); see the file's head. */
export function stanceStep(): DayStep {
  return { id: "personality:stances", run: stanceDay };
}

function stanceDay(people: LeaguePeople, ctx: DayStepContext): { people: LeaguePeople; events: FranchiseEvent[] } | undefined {
  const held = people.playerMemory?.personality;
  if (held === undefined) return undefined; // the weekly step starts the memory on its first day
  const { day, rules } = ctx;
  const reporting = isReportingDay(day);
  const week = day.day === DAYS_PER_WEEK ? campWeekOf(day, rules) : 0;
  const players = new Map(people.players.map((p) => [String(p.bio.id), p]));
  const left = (id: string, s: StanceMemory) => String(players.get(id)?.teamId ?? "") !== s.team;
  const live = Object.entries(held.stances ?? {});
  // Nothing to do today (the memory already says the step runs): no reporting day, no week's end with a stance, nobody gone.
  if (held.holdouts === true && !reporting && !(live.length > 0 && (week > 0 || live.some(([id, s]) => left(id, s))))) return undefined;

  const memory: PersonalityMemory = structuredClone(held);
  memory.holdouts = true;
  const season = decisionSeason(day);
  const moved = new Map<string, PlayerState>();
  const events: FranchiseEvent[] = [];
  const book = reporting || week > 0 ? readBook(people, players, season) : undefined;

  const end = (id: string, s: StanceMemory, how: Extract<FranchiseEvent, { type: "PLAYER_STANCE_ENDED" }>["payload"]["how"], bonusTaken = 0) => {
    const p = players.get(id);
    const fines = s.rookieDeal === true && how === "DEAL" ? 0 : s.fines; // a rookie deal's fines are the team's to waive: waived with a deal (CHOSEN)
    events.push({
      type: "PLAYER_STANCE_ENDED",
      payload: {
        player: p?.bio.id ?? playerId(id), team: teamId(s.team), stance: s.stance, how,
        ...(fines > 0 ? { fines } : {}), ...(bonusTaken > 0 ? { bonusTaken } : {}),
      },
    });
    delete memory.stances![id];
    if (p === undefined || (how !== "DEAL" && how !== "GAVE_IN" && how !== "FIRST_GAME")) return;
    // A stance settled by a deal lifts his mood; one he lost sours it, and his loyalty bond with it.
    const settled = how === "DEAL";
    const now = moved.get(id) ?? p;
    const mood = round2(clamp(now.condition.morale + (settled ? CAMP_STANCE.mood.settled : -CAMP_STANCE.mood.lost), WEEKLY_MOOD.min, WEEKLY_MOOD.max));
    const delta = round2(mood - now.condition.morale);
    if (delta !== 0) {
      moved.set(id, { ...now, condition: { ...now.condition, morale: mood } });
      events.push({ type: "MORALE_CHANGED", payload: { player: p.bio.id, delta, reason: settled ? "STANCE_SETTLED" : "STANCE_LOST" } });
    }
    if (!settled) {
      const coach = headCoachOf(p.teamId!, people.staff);
      memory.ties[id] = { team: s.team, ...(coach === undefined ? {} : { coach: String(coach.id) }), lost: WEEKLY_MOOD.loyalty.lostWeeks };
    }
  };

  // Every day: a stance whose man has left his team ends.
  for (const [id, s] of Object.entries(memory.stances ?? {})) {
    const p = players.get(id);
    if (p === undefined) end(id, s, "RETIRED");
    else if (p.teamId === undefined) end(id, s, "RELEASED");
    else if (String(p.teamId) !== s.team) end(id, s, "TRADED");
  }

  // Each week's end of camp and the preseason: his team's answer, the fines, and maybe he gives in.
  if (week > 0) {
    const last = isCampsLastDay(day, rules);
    for (const [id, s] of Object.entries(memory.stances ?? {}).sort(([a], [b]) => a.localeCompare(b))) {
      if (!CAMP.includes(s.stance)) continue;
      const p = players.get(id)!;
      s.weeks += 1;
      if (s.stance === "HOLDOUT" && s.tagged !== true) s.fines += DAYS_PER_WEEK * campFinePerDay(season, s.rookieDeal === true);
      const extended = (people.contracts ?? []).some((c) => String(c.player) === id && String(c.team) === s.team && c.kind === "EXTENSION"
        && c.ended === undefined && compareStamps(c.signedAt, day) === 0);
      const answer = (a: "EXTEND" | "WAIT") => events.push({
        type: "STANCE_ANSWERED",
        payload: { player: p.bio.id, team: teamId(s.team), stance: s.stance, answer: a, authority: "GM", decidedBy: "NPC" },
      });
      if (extended) { answer("EXTEND"); end(id, s, "DEAL"); continue; }
      answer("WAIT");
      const deal = book?.deal.get(id);
      const bonusTaken = () => (s.stance === "HOLDOUT" && deal ? Math.round(bonusBackShare(s.weeks * DAYS_PER_WEEK) * yearBonus(deal, season)) : 0);
      if (last) { end(id, s, s.stance === "HOLD_IN" ? "FIRST_GAME" : "GAVE_IN", bonusTaken()); continue; }
      const pay = deal ? Math.max(1, apyOf(deal)) : 1;
      const chance = giveInChance({ finesShare: s.fines / pay, campGone: week / campWeeks(rules) });
      if (createRng(ctx.seed, `${STANCE_STREAM}/give-in/${season}/${id}/${week}`).next() < chance) end(id, s, "GAVE_IN", bonusTaken());
    }
  }

  // Camp's reporting day: who takes a stance.
  if (reporting && book) {
    memory.stances ??= {};
    const { worth: worthOf, scale } = worthReader(book, players);
    for (const team of people.teams) {
      const teamKey = String(team.id);
      const coach = headCoachOf(team.id, people.staff);
      for (const pid of team.roster) {
        const id = String(pid);
        const p = players.get(id);
        const deal = book.deal.get(id);
        if (p === undefined || deal === undefined || memory.stances[id] !== undefined || !replaceable(p, deal, season)) continue;
        // Only over a deal he has played under (none just signed, nor today's camp extensions), or a tag, always this year's:
        // the league year's answer keeps the deal's past years, so a deal with none has nothing to replace.
        if (!isTagDeal(deal) && !deal.years.some((y) => y.season < season && y.voidYear !== true)) continue;
        // A man out hurt reports to rehabilitate (CHOSEN: a stance risks the pay his injury protects).
        if (p.condition.injury !== undefined && !p.condition.injury.playable) continue;
        const worth = worthOf(p);
        const grievance = grievanceOf(p, deal, book, season, worth);
        if (grievance <= 0) continue;
        const pos = p.bio.position;
        const starter = (team.depthChart[pos] ?? []).slice(0, STARTERS[pos]).some((x) => String(x) === id);
        // His standing and his worth at his position (§3).
        const leverage = (book.talentPlace.get(id) ?? 0) * (starter ? 1 : CAMP_STANCE.take.bench) * Math.min(1, worth / scale);
        // His loyalty bond as the weekly step reads it: a head coach he played under gone since its last reading leaves the fade whole.
        const tie = memory.ties[id];
        const coachId = coach === undefined ? undefined : String(coach.id);
        const lost = tie && tie.team === teamKey ? (tie.coach !== undefined && tie.coach !== coachId ? WEEKLY_MOOD.loyalty.lostWeeks : tie.lost) : 0;
        const seasonsHere = Math.max(0, season - (book.since.get(id) ?? season));
        const bond = loyaltyScore(seasonsHere, lost) * (readSheet(p, true).needs.loyalty ?? 1) * stageWeight("loyalty", p.bio.age);
        const volatility = getAttr(p.attributes.values, attrId("volatility"), WEEKLY_MOOD.typicalVolatility);
        const rng = createRng(ctx.seed, `${STANCE_STREAM}/camp/${season}/${id}`);
        if (rng.next() >= campStanceChance({ grievance, leverage, mood: p.condition.morale, volatility, bond })) continue;
        const tagged = isTagDeal(deal);
        const accrued = seasonsIn(p, season) - (memory.accruedLost?.[id] ?? 0);
        const stance: PlayerStance = tagged || rng.next() < holdoutChance({
          volatility, grievance, costShare: holdoutCost(deal, season, rules), shortOfFreeAgency: accrued < CAMP_STANCE.freeAgencySeasons,
        }) ? "HOLDOUT" : "HOLD_IN";
        const cause: NeedId = "money";
        memory.stances[id] = {
          team: teamKey, stance, cause, public: true, since: day, weeks: 0, fines: 0,
          ...(tagged ? { tagged: true as const } : {}), ...(deal.kind === "ROOKIE" ? { rookieDeal: true as const } : {}),
        };
        // A holdout under contract earns no accrued season this league year (Article 8 §1(b)); a tagged man has
        // not signed his tender, so he is not under contract.
        if (stance === "HOLDOUT" && !tagged) (memory.accruedLost ??= {})[id] = (memory.accruedLost?.[id] ?? 0) + 1;
        events.push({ type: "PLAYER_STANCE_TAKEN", payload: { player: p.bio.id, team: team.id, stance, cause, public: true } });
      }
    }
  }

  if (memory.stances !== undefined && Object.keys(memory.stances).length === 0) delete memory.stances;
  const nextPlayers = moved.size === 0 ? people.players : people.players.map((p) => moved.get(String(p.bio.id)) ?? p);
  return { people: withMemory({ ...people, players: nextPlayers }, memory), events };
}
