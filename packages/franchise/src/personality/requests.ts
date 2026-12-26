/**
 * ADR-105 §3 and §5 (build step 3): trade requests, in the season's walk with `personalitySteps({ requests: true })`.
 * A day step after the weekly mood step (and camp's stances, when they are on), so it reads the week's moods:
 *
 *   the moments          each regular-season week's end while the trade window is open, and the offseason's
 *                        moments: the season's end, the day free agency opens, the draft and camp's reporting
 *                        day. Each man on a team's roster with no request standing, whose mood has sat below
 *                        the line for a few weekly readings (`TRADE_REQUEST.line`, `weeks`), weighs asking once
 *                        each new reading (so with moods held still out of the season, at the season's end only;
 *                        with them moving, `offseason`, at each moment) and the day he takes a camp stance, by
 *                        `requestChance`, when the cause behind most of his grievance against his team lately
 *                        is one it could change (`causeOf`): playing time, his role, a clash with his coach's
 *                        style, a successor at his position, a head coach he followed gone, a veteran's championship
 *                        window on a team that turned to selling or rebuilding, or money with a camp stance
 *                        ("pay me or trade me"). His grievance on it weighs more the more his team needs him
 *                        (his leverage), his unhappiness and his volatility raise the chance, and his loyalty
 *                        bond lowers it. A request starts private (`PLAYER_STANCE_TAKEN`, `public: false`).
 *   his team's answer    the day he asks and each week's end while it stands with the window open (GM,
 *                        `STANCE_ANSWERED`, decided by its computer staff until the game host has the screens,
 *                        §13): a cause that can move gets a talk first, the head coach's, which works by his
 *                        motivation and culture (`talkChance`): a man asking for playing time is promised it
 *                        (points on the head coach's view of him in the depth chart, until the season's end), a
 *                        man unsure of his role gets a clear one, and he withdraws. Otherwise his team shops him
 *                        or refuses (`shopChance`): a selling or rebuilding team shops more, a man it needs less;
 *                        the weeks standing and going public push it to shop. A refusal is weighed again each
 *                        week's end (told only if it turns to shopping). Shopping stands: he is first among
 *                        the men his team shops, his team calls more (`TRADE_REQUEST.callerWeight`), its ties to
 *                        him fall away, and once public he goes for less (Q12 a; the trade market reads it). A man
 *                        his team shops over his camp stance (§4, §4.1) is on the same list, his stance public.
 *   each week's end      a request standing goes public with his volatility, or surely after weeks with no
 *                        deal (`PLAYER_STANCE_TAKEN` again, `public: true`); refused, his mood keeps sliding; he
 *                        withdraws once his mood is back above the line (`WITHDRAWN`).
 *   the season's end     every request standing ends (`SEASON_END`; he may ask again the same day), and every
 *                        promise of playing time with it.
 *   every day            a request whose man has left his team ends: `TRADED`, `RELEASED`, `RETIRED`.
 *
 * Every draw is forked from the season seed by what it is for and whose it is, so a carried-on walk draws what a
 * straight one draws; what the step needs to carry on lives in `people.playerMemory.personality`, which a save
 * keeps. Sizes: `TRADE_REQUEST`.
 */
import {
  attrId, compareStamps, createRng, getAttr, playerId, teamId,
  type CalendarStamp, type FranchiseEvent, type LeagueRules, type NeedId, type PlayerState, type Team,
} from "@ff/contracts";
import type { DayStep, DayStepContext, LeaguePeople } from "../season/people.js";
import { isDay } from "../season/people.js";
import { DAYS_PER_WEEK } from "../calendar/clock.js";
import { decisionSeason } from "../cap/ahead.js";
import { STARTERS } from "../draft/board.js";
import { DRAFT_DAYS } from "../draft/steps.js";
import { headCoachOf } from "../players/lineup.js";
import { emptyMemory } from "../players/types.js";
import { notForTrade } from "../staff/hand.js";
import { rating } from "../staff/ratings.js";
import { tradeWindowOpen } from "../trades/window.js";
import { didNotReport } from "./didNotReport.js";
import type { PersonalityMemory, RequestMemory, StanceMemory } from "./memory.js";
import { loyaltyBond, lostCoachWeeks } from "./bond.js";
import { TRADE_REQUEST, WEEKLY_MOOD } from "./rates.js";
import { readBook, type Book } from "./book.js";
import { watchOf } from "./leaving.js";
import { campStanceOf } from "./stances.js";

export const REQUEST_STREAM = "franchise:personality:request";

const R = TRADE_REQUEST;
const clamp = (x: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, x));
const logistic = (x: number): number => 1 / (1 + Math.exp(-x));
const round2 = (x: number): number => Math.round(x * 100) / 100 + 0; // + 0: no -0

/** The season's end: the offseason's first day, when every request standing ends. */
const SEASON_END = { phase: "OFF_EVAL", week: 1, day: 1 } as const;

/**
 * §5's moments out of the season: the season's end, the day free agency opens, the draft, camp's reporting day.
 * (A function, read when called: the draft's steps import the players' steps, which import this file.)
 */
export function requestMoments(): readonly { phase: string; week: number; day: number }[] {
  return [SEASON_END, { phase: "OFF_RESET_FA", week: 1, day: 2 }, DRAFT_DAYS.draft, { phase: "TRAINING_CAMP", week: 1, day: 1 }];
}

/** Is today a day men weigh asking (§5): a regular-season week's end while the trade window is open, or an offseason moment? */
export function isRequestMoment(day: CalendarStamp, rules: LeagueRules): boolean {
  if (day.phase === "REGULAR_SEASON") return day.day === DAYS_PER_WEEK && tradeWindowOpen(day, rules);
  return requestMoments().some((m) => isDay(day, m));
}

/**
 * §5: the chance he asks for a trade (`TRADE_REQUEST.take`). `grievance` is his recent grievance on the cause
 * (0 and up), `leverage` his place in his position's talent, less off the starting lineup (0 to 1), `mood` -100 to
 * 100, `bond` his loyalty bond, weighted.
 */
export function requestChance(x: { grievance: number; leverage: number; mood: number; volatility: number; bond: number }): number {
  const T = R.take;
  return logistic(T.base + T.grievance * x.grievance * (T.floor + (1 - T.floor) * clamp(x.leverage, 0, 1))
    + T.mood * Math.max(0, -x.mood) / 100 + T.volatility * (x.volatility - 50) / 50 - T.bond * Math.max(0, x.bond));
}

/** §5: the chance a standing private request goes public this week (`TRADE_REQUEST.public`): surely once it has stood its weeks. */
export function publicChance(x: { volatility: number; weeks: number }): number {
  const P = R.public;
  return x.weeks >= P.afterWeeks ? 1 : logistic(P.base + P.volatility * (x.volatility - 50) / 50);
}

/** §5: the chance his team shops him rather than refuses (`TRADE_REQUEST.answer`). `importance` is his leverage, 0 to 1. */
export function shopChance(x: { selling: boolean; rebuilding: boolean; importance: number; weeks: number; public: boolean }): number {
  const A = R.answer;
  return logistic(A.base + (x.selling ? A.selling : 0) + (x.rebuilding ? A.rebuild : 0) - A.importance * clamp(x.importance, 0, 1)
    + A.weeks * Math.max(0, x.weeks) + (x.public ? A.public : 0));
}

/** §5: the chance the head coach's talk settles it (`TRADE_REQUEST.talk`), by his motivation and culture (1 to 99) and the man's volatility. */
export function talkChance(x: { motivation: number; culture: number; volatility: number }): number {
  const T = R.talk;
  return logistic(T.base + T.motivation * (x.motivation - 50) / 50 + T.culture * (x.culture - 50) / 50 - T.volatility * (x.volatility - 50) / 50);
}

/** Can a talk settle this cause (§5: more snaps, a clearer role)? */
export const isTalkable = (cause: NeedId): boolean => (R.talkable as readonly NeedId[]).includes(cause);

/**
 * §5: his cause, the need behind most of his recent grievance among those his team could change and that count
 * for him now (`eligible`), with that grievance; none when he has no such grievance.
 */
export function causeOf(grudges: Partial<Record<NeedId, number>> | undefined, eligible: (need: NeedId) => boolean): { cause: NeedId; grievance: number } | undefined {
  let best: { cause: NeedId; grievance: number } | undefined;
  for (const need of R.causes) {
    const g = grudges?.[need] ?? 0;
    if (g > 0 && eligible(need) && (best === undefined || g > best.grievance)) best = { cause: need, grievance: g };
  }
  return best;
}

/** His live trade request against his team (absent: none, or one against a team he has left). */
export function requestOf(memory: PersonalityMemory | undefined, id: string, team: string | undefined): RequestMemory | undefined {
  const r = memory?.requests?.[id];
  return r !== undefined && team !== undefined && r.team === team ? r : undefined;
}

/**
 * Is he on the block (his team answered his request, or his camp stance, by shopping him), and does the league know: his
 * request is public, or he is holding out or in, which every GM can see (§4)? For the trade market. Not a man his
 * president has said is not for trade (§10.2).
 */
export function onTheBlock(memory: PersonalityMemory | undefined, id: string, team: string | undefined): { public: boolean } | undefined {
  if (notForTrade(memory, id, team)) return undefined;
  const r = requestOf(memory, id, team);
  const s = campStanceOf(memory, id, team);
  if (r?.answer !== "SHOP" && s?.answer !== "SHOP") return undefined;
  return { public: r?.public === true || s?.public === true };
}

/** The men on these teams' rosters with a head coach's promise of playing time this week, and its points on his view of each (§5). */
export function promisedPlayingTime(people: Pick<LeaguePeople, "teams" | "playerMemory">): ReadonlyMap<string, number> | undefined {
  const promises = people.playerMemory?.personality?.promises;
  if (promises === undefined || Object.keys(promises).length === 0) return undefined;
  const out = new Map<string, number>();
  for (const team of people.teams) {
    for (const pid of team.roster) {
      const p = promises[String(pid)];
      if (p !== undefined && p.team === String(team.id)) out.set(String(pid), p.points);
    }
  }
  return out.size > 0 ? out : undefined;
}

/**
 * His leverage (§3, §5): his place in his position's talent (the middle without the contracts book), less off its
 * starting lineup. A man in a camp stance is off the depth chart, so his is the stance's, read the day he took it.
 */
function leverageOf(team: Team, p: PlayerState, book: Book | undefined, stance: StanceMemory | undefined): number {
  const id = String(p.bio.id);
  if (stance?.leverage !== undefined) return stance.leverage;
  const starter = (team.depthChart[p.bio.position] ?? []).slice(0, STARTERS[p.bio.position]).some((x) => String(x) === id);
  return (book ? book.talentPlace.get(id) ?? 0 : 0.5) * (starter ? 1 : R.take.bench);
}

function withMemory(people: LeaguePeople, memory: PersonalityMemory): LeaguePeople {
  return { ...people, playerMemory: { ...(people.playerMemory ?? emptyMemory()), personality: memory } };
}

/** The trade requests' day step (§3, §5); see the file's head. */
export function requestStep(): DayStep {
  return { id: "personality:requests", run: requestDay };
}

function requestDay(people: LeaguePeople, ctx: DayStepContext): { people: LeaguePeople; events: FranchiseEvent[] } | undefined {
  const held = people.playerMemory?.personality;
  if (held === undefined) return undefined; // the weekly step starts the memory on its first day
  const { day, rules } = ctx;
  const seasonEnd = isDay(day, SEASON_END);
  const moment = isRequestMoment(day, rules);
  const weekEnd = day.day === DAYS_PER_WEEK;
  const open = tradeWindowOpen(day, rules);
  const players = new Map(people.players.map((p) => [String(p.bio.id), p]));
  const left = (id: string, team: string) => String(players.get(id)?.teamId ?? "") !== team;
  const live = Object.entries(held.requests ?? {});
  const promised = Object.entries(held.promises ?? {});
  // Nothing to do today (the memory already says the step runs): no moment, no season's end, no week's end with a
  // request standing, nobody with a request or a promise gone.
  if (held.tradeRequests === true && !moment && !seasonEnd && !(live.length > 0 && weekEnd)
    && !live.some(([id, r]) => left(id, r.team)) && !promised.some(([id, x]) => left(id, x.team))) return undefined;

  const memory: PersonalityMemory = structuredClone(held);
  memory.tradeRequests = true;
  const season = decisionSeason(day);
  const moved = new Map<string, PlayerState>();
  const events: FranchiseEvent[] = [];
  const teams = new Map(people.teams.map((t) => [String(t.id), t]));
  let book: { read: Book | undefined } | undefined;
  const bookNow = () => (book ??= { read: readBook(people, players, season) }).read;
  const now = (id: string) => moved.get(id) ?? players.get(id)!;
  const volatilityOf = (p: PlayerState) => getAttr(p.attributes.values, attrId("volatility"), WEEKLY_MOOD.typicalVolatility);

  /** A mood move of the step, batched into the weekly step's unreported sum and told once it reaches its size. */
  const moveMood = (id: string, amount: number, reason: string, tell: boolean) => {
    const p = now(id);
    const mood = round2(clamp(p.condition.morale + amount, WEEKLY_MOOD.min, WEEKLY_MOOD.max));
    const delta = round2(mood - p.condition.morale);
    if (delta === 0) return;
    moved.set(id, { ...p, condition: { ...p.condition, morale: mood } });
    if (tell) { events.push({ type: "MORALE_CHANGED", payload: { player: p.bio.id, delta, reason } }); return; }
    const unreported = round2((memory.unreported[id] ?? 0) + delta);
    if (Math.abs(unreported) >= WEEKLY_MOOD.report) {
      events.push({ type: "MORALE_CHANGED", payload: { player: p.bio.id, delta: unreported, reason } });
      delete memory.unreported[id];
    } else if (unreported === 0) delete memory.unreported[id];
    else memory.unreported[id] = unreported;
  };

  const end = (id: string, r: RequestMemory, how: Extract<FranchiseEvent, { type: "PLAYER_STANCE_ENDED" }>["payload"]["how"]) => {
    events.push({ type: "PLAYER_STANCE_ENDED", payload: { player: players.get(id)?.bio.id ?? playerId(id), team: teamId(r.team), stance: r.stance, how } });
    delete memory.requests![id];
  };

  const answered = (id: string, r: RequestMemory, answer: "SHOP" | "TALK" | "REFUSE") => events.push({
    type: "STANCE_ANSWERED",
    payload: { player: players.get(id)!.bio.id, team: teamId(r.team), stance: r.stance, answer, authority: "GM", decidedBy: "NPC" },
  });

  /**
   * His team's answer (§5): a talk first for a cause that can move, then shop him or refuse; shopping stands. A team
   * already shopping him over his camp stance (§4) shops him over this too.
   */
  const answer = (id: string, r: RequestMemory) => {
    if (r.answer === "SHOP") return;
    const team = teams.get(r.team)!;
    const p = now(id);
    const stance = campStanceOf(memory, id, r.team);
    if (stance?.answer === "SHOP") {
      r.answer = "SHOP";
      answered(id, r, "SHOP");
      return;
    }
    const key = `${season}/${day.phase}/${day.week}/${day.day}/${id}`;
    if (r.talked !== true && isTalkable(r.cause)) {
      r.talked = true;
      answered(id, r, "TALK");
      const coach = headCoachOf(team.id, people.staff);
      const chance = talkChance({
        motivation: coach ? rating(coach.attributes, "motivation") : 50, culture: coach ? rating(coach.attributes, "culture") : 50,
        volatility: volatilityOf(p),
      });
      if (createRng(ctx.seed, `${REQUEST_STREAM}/talk/${key}`).next() >= chance) return;
      // The talk settles the cause: playing time promised (the head coach's view of him in the depth chart), or a clear role.
      if (r.cause === "playingTime") (memory.promises ??= {})[id] = { team: r.team, points: R.talk.promise };
      else delete memory.churn[id];
      // Settled, his weeks below the line start over.
      const g = memory.grudges?.[id];
      if (g !== undefined && g.team === r.team) { g.low = 0; delete g.weighed; }
      moveMood(id, R.talk.lift, "STANCE_SETTLED", true);
      end(id, r, "WITHDRAWN");
      return;
    }
    const shop = createRng(ctx.seed, `${REQUEST_STREAM}/answer/${key}`).next() < shopChance({
      selling: team.stance === "SELL", rebuilding: team.direction === "REBUILD", importance: leverageOf(team, p, bookNow(), stance),
      weeks: r.weeks, public: r.public,
    });
    // A refusal is weighed again each week; told only when the answer changes. §10.2: a president's word that he is not for trade stands.
    const was = r.answer;
    r.answer = shop && !notForTrade(memory, id, r.team) ? "SHOP" : "REFUSE";
    if (r.answer !== was) answered(id, r, r.answer);
  };

  // Every day: a request whose man has left his team ends, and a promise to a man who has left goes with him.
  for (const [id, r] of Object.entries(memory.requests ?? {})) {
    const p = players.get(id);
    if (p === undefined) end(id, r, "RETIRED");
    else if (p.teamId === undefined) end(id, r, "RELEASED");
    else if (String(p.teamId) !== r.team) end(id, r, "TRADED");
  }
  for (const [id, x] of Object.entries(memory.promises ?? {})) if (left(id, x.team)) delete memory.promises![id];

  // The season's end: every request standing ends, and every promise of playing time.
  if (seasonEnd) {
    for (const [id, r] of Object.entries(memory.requests ?? {}).sort(([a], [b]) => a.localeCompare(b))) end(id, r, "SEASON_END");
    delete memory.promises;
  }

  // Each week's end: a request standing withdraws, slides, goes public, and is answered while the window is open.
  if (weekEnd) {
    for (const [id, r] of Object.entries(memory.requests ?? {}).sort(([a], [b]) => a.localeCompare(b))) {
      const p = now(id);
      r.weeks += 1;
      if (p.condition.morale > R.line + R.withdraw.margin) { end(id, r, "WITHDRAWN"); continue; }
      const volatility = volatilityOf(p);
      if (r.answer === "REFUSE") moveMood(id, -R.refused.slide * (WEEKLY_MOOD.volatilityBase + volatility / 100), "STANCE_REFUSED", false);
      if (!r.public && createRng(ctx.seed, `${REQUEST_STREAM}/public/${season}/${day.phase}/${day.week}/${id}`).next() < publicChance({ volatility, weeks: r.weeks })) {
        r.public = true;
        events.push({ type: "PLAYER_STANCE_TAKEN", payload: { player: p.bio.id, team: teamId(r.team), stance: r.stance, cause: r.cause, public: true } });
      }
      if (open) answer(id, r);
    }
  }

  // The moments: who asks.
  if (moment) {
    memory.requests ??= {};
    for (const team of people.teams) {
      const teamKey = String(team.id);
      const coach = headCoachOf(team.id, people.staff);
      const coachId = coach === undefined ? undefined : String(coach.id);
      // A holdout gone on into the season (§4.1) is on his team's reserve list, and may ask from there.
      for (const pid of [...team.roster, ...didNotReport(team)]) {
        const id = String(pid);
        const p = players.has(id) ? now(id) : undefined;
        // He weighs asking once each new reading below the line (so a mood held still out of the season is weighed
        // once), and again the day he takes a camp stance, which can give him a cause ("pay me or trade me").
        const g = memory.grudges?.[id];
        const stance = campStanceOf(memory, id, teamKey);
        const newStance = stance !== undefined && compareStamps(stance.since, day) === 0;
        if (p === undefined || memory.requests[id] !== undefined || g === undefined || g.team !== teamKey || g.low < R.weeks
          || (g.weighed === g.low && !newStance) || p.condition.morale >= R.line) continue;
        // §3: one stance at a time but a camp stance's: a man rehabbing his own way (§6), or thinking about retiring (§7), does not ask too.
        const rehab = memory.rehab?.[id];
        if ((rehab !== undefined && rehab.team === teamKey && rehab.plan === "OWN") || watchOf(memory, id, teamKey) !== undefined) continue;
        const lost = lostCoachWeeks(memory, id, teamKey, coachId);
        const veteran = p.bio.age >= R.veteranAge;
        const turned = team.stance === "SELL" || team.direction === "REBUILD";
        const camp = stance !== undefined;
        const found = causeOf(g.by, (need) =>
          need === "championshipWindow" ? veteran && turned : need === "loyalty" ? lost > 0 : need === "money" ? camp : true);
        if (found === undefined) continue;
        const b = bookNow();
        const chance = requestChance({
          grievance: found.grievance, leverage: leverageOf(team, p, b, stance), mood: p.condition.morale, volatility: volatilityOf(p),
          bond: loyaltyBond(p, b, season, lost),
        });
        g.weighed = g.low;
        if (createRng(ctx.seed, `${REQUEST_STREAM}/ask/${season}/${day.phase}/${day.week}/${day.day}/${id}`).next() >= chance) continue;
        const r: RequestMemory = { team: teamKey, stance: "TRADE_REQUEST", cause: found.cause, public: false, since: day, weeks: 0, fines: 0 };
        memory.requests[id] = r;
        events.push({ type: "PLAYER_STANCE_TAKEN", payload: { player: p.bio.id, team: team.id, stance: "TRADE_REQUEST", cause: found.cause, public: false } });
        if (open) answer(id, r);
      }
    }
  }

  if (memory.requests !== undefined && Object.keys(memory.requests).length === 0) delete memory.requests;
  if (memory.promises !== undefined && Object.keys(memory.promises).length === 0) delete memory.promises;
  const nextPlayers = moved.size === 0 ? people.players : people.players.map((p) => moved.get(String(p.bio.id)) ?? p);
  return { people: withMemory({ ...people, players: nextPlayers }, memory), events };
}
