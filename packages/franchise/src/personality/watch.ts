/**
 * ADR-105 §7 (build step 5): who stops, and the retirement watch, in the season's walk with
 * `personalitySteps({ retirement: true })`, on top of retiring by his own choice (`players/retirement.ts`,
 * `retirement: "choice"`).
 *
 * **Who stops** (`stopPushes`, which the players' steps hand to the own-choice moments): a man's log-odds of stopping
 * rise the less of his life football is (his football identity), the unhappier he is, and once he is heard thinking
 * about it. One shift per age band and role holds each group's mean chance, so as many men retire as without it: which
 * men go changes, never how many.
 *
 * **The watch**, a day step after the weekly mood step:
 *
 *   the season's end     the offseason's first day (`WATCH_DAY`, six days before the first moment): people hear that a
 *                        man on a team's roster or reserve list is thinking about retiring (`RETIREMENT_WATCH`, public),
 *                        by a chance that rises with his own chance of going this year (`watchChance`): the older and
 *                        the better he is the more people ask, and nobody asks a man in the lower half of his
 *                        position's talent. The cause is the largest of his reasons (`watchCause`). A man who signs for
 *                        the coming season that same day has decided, and one in a camp stance or a rehab of his own
 *                        takes no second one (§3).
 *   his team's answer    the same day (GM, `STANCE_ANSWERED`, decided by its computer staff until the game host has the
 *                        screens, §13): talk to him early, with rest and an honest word about his part (`TALK`), or plan
 *                        for his exit (`WAIT`), by `answerTalkChance`: the more it needs him, and on a contender, the
 *                        more it talks; a rebuilding team plans. A talk takes some off his log-odds, by his head
 *                        coach and his bond with the team (`talkStays`), and lifts his mood; sometimes nothing works.
 *                        Its cost: his team counts on him, so it finds no successor if he goes all the same, and
 *                        when he comes back camp is lighter for him (`restShare`: he practices less). A team that
 *                        plans counts on him less, and drafts as if he were gone (`leaving.ts`); so does every other
 *                        team that thinks of him.
 *   after each moment    the men still weighing it may say they are back (`WITHDRAWN`); by camp's first day all have.
 *   every day            a watch ends when he retires (`RETIRED`), signs a deal of his own (`DEAL`) or is traded
 *                        (`TRADED`). A man whose deal runs out, or whose team lets him go, is still thinking.
 *
 * Every draw is forked from the season seed by what it is for, the day and whose it is, so a carried-on walk draws what
 * a straight one draws; what the step needs to carry on lives in `people.playerMemory.personality`, which a save keeps.
 * Sizes: `RETIREMENT_WATCH`.
 */
import {
  attrId, createRng, getAttr, playerId, teamId,
  type CalendarStamp, type FranchiseEvent, type NeedId, type PlayerState,
} from "@ff/contracts";
import type { DayStep, DayStepContext, LeaguePeople } from "../season/people.js";
import { isDay } from "../season/people.js";
import { decisionSeason } from "../cap/ahead.js";
import { STARTERS } from "../draft/board.js";
import { flatCap, type CapForSeason } from "../draft/money.js";
import { headCoachOf } from "../players/lineup.js";
import { RETIREMENT_CHANCE, ownMoment, yearlyChances, type RetirementInputs } from "../players/retirement.js";
import { emptyMemory } from "../players/types.js";
import { rating } from "../staff/ratings.js";
import { loyaltyBond, lostCoachWeeks } from "./bond.js";
import { readBook, talentPlaces } from "./book.js";
import type { PersonalityMemory, WatchMemory } from "./memory.js";
import { RETIREMENT_WATCH, WEEKLY_MOOD } from "./rates.js";
import { campStanceOf } from "./stances.js";

export const WATCH_STREAM = "franchise:personality:watch";

/** The day a man is heard thinking about it: the offseason's first, before the first own-choice moment. */
export const WATCH_DAY = { phase: "OFF_EVAL", week: 1, day: 1 } as const;

const W = RETIREMENT_WATCH;
const clamp = (x: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, x));
const logistic = (x: number): number => 1 / (1 + Math.exp(-x));
const round2 = (x: number): number => Math.round(x * 100) / 100 + 0; // + 0: no -0

type StanceEnd = Extract<FranchiseEvent, { type: "PLAYER_STANCE_ENDED" }>["payload"]["how"];

/** §7: what his football identity (1 to 99) and his mood (-100 to 100) put on his log-odds of stopping (`RETIREMENT_WATCH.lean`). */
export function stopLean(x: { footballIdentity: number; mood: number }): number {
  return W.lean.identity * (50 - x.footballIdentity) / 50 + W.lean.mood * Math.max(0, -x.mood) / 100;
}

const leanOf = (p: PlayerState): number => stopLean({ footballIdentity: getAttr(p.attributes.values, attrId("footballIdentity"), 50), mood: p.condition.morale });

/**
 * §7: each man's push on his log-odds at an own-choice moment, for the players' steps: his lean, and on a watch what
 * being heard weighing it adds, less what his team's talk took off. Undefined while the watch's step does not run.
 */
export function stopPushes(people: Pick<LeaguePeople, "playerMemory">): ((p: PlayerState) => number) | undefined {
  const memory = people.playerMemory?.personality;
  if (memory?.retirementWatch !== true) return undefined;
  return (p) => {
    const w = memory.watches?.[String(p.bio.id)];
    return leanOf(p) + (w === undefined ? 0 : W.heard - (w.stays ?? 0));
  };
}

/** §7: the chance people hear him thinking about it (`RETIREMENT_WATCH.open`): `chance` his own of going this year, `place` his in his position's talent, 0 to 1. */
export function watchChance(x: { chance: number; age: number; place: number }): number {
  const O = W.open;
  const asked = clamp((x.age - O.asked.from) / (O.asked.to - O.asked.from), O.asked.least, 1);
  const standing = clamp((x.place - O.standing.from) / (O.standing.to - O.standing.from), 0, 1);
  return clamp(O.rate * x.chance * asked * standing, 0, O.most);
}

/** §7: the chance his GM talks to him rather than plan for his exit (`RETIREMENT_WATCH.answer`). `importance` is his leverage, 0 to 1. */
export function answerTalkChance(x: { importance: number; contending: boolean; rebuilding: boolean }): number {
  const A = W.answer;
  return logistic(A.base + A.importance * clamp(x.importance, 0, 1) + (x.contending ? A.contend : 0) - (x.rebuilding ? A.rebuild : 0));
}

/** §7: what the talk takes off his log-odds of stopping (`RETIREMENT_WATCH.talk`), by his head coach's motivation and culture (1 to 99) and his loyalty bond, weighted. */
export function talkStays(x: { motivation: number; culture: number; bond: number }): number {
  const T = W.talk;
  return T.most * clamp(T.base + T.motivation * (x.motivation - 50) / 50 + T.culture * (x.culture - 50) / 50 + T.bond * x.bond, 0, 1);
}

/**
 * §7: the need behind his watch: the largest of his reasons, by what each puts on his log-odds of going: a long injury
 * (his health and his doctors), a lost job (playing time), ratings that fell (production), his unhappiness (the need
 * behind his grievance, or winning), or how little of his life football is (home and family), which it is with no other.
 */
export function watchCause(x: Pick<RetirementInputs, "longInjury" | "lostJob" | "ratingFall"> & { footballIdentity: number; mood: number; grievance?: NeedId }): NeedId {
  const C = RETIREMENT_CHANCE;
  const reasons: readonly (readonly [NeedId, number])[] = [
    ["geography", W.lean.identity * Math.max(0, 50 - x.footballIdentity) / 50],
    ["facilities", x.longInjury ? C.longInjury : 0],
    ["playingTime", x.lostJob ? C.lostJob : 0],
    ["production", C.ratingFall * Math.max(0, x.ratingFall)],
    [x.grievance ?? "winning", W.lean.mood * Math.max(0, -x.mood) / 100],
  ];
  return reasons.reduce((best, r) => (r[1] > best[1] ? r : best))[0];
}

/** §7: the share of camp's practices he takes part in: all of them, or `RETIREMENT_WATCH.rest` for a man his team talked round. */
export function restShare(memory: PersonalityMemory | undefined, id: string, team: string | undefined, day: Pick<CalendarStamp, "phase">): number {
  const r = memory?.rest?.[id];
  return r !== undefined && team !== undefined && r.team === team && day.phase === "TRAINING_CAMP" ? W.rest : 1;
}

/** The need behind most of his recent grievance against his team, when trade requests keep one (§5). */
function grievanceOf(memory: PersonalityMemory, id: string, team: string): NeedId | undefined {
  const g = memory.grudges?.[id];
  if (g === undefined || g.team !== team) return undefined;
  return (Object.entries(g.by) as [NeedId, number][]).reduce<[NeedId, number] | undefined>((best, x) => (x[1] > (best?.[1] ?? 0) ? x : best), undefined)?.[0];
}

/** The deals today that a man signs himself (a tag or a tender is his team's doing), by player id, with the team. */
function signedToday(ctx: DayStepContext): Map<string, string> {
  const out = new Map<string, string>();
  for (const e of ctx.earlier ?? []) {
    if (e.type !== "CONTRACT_SIGNED" || e.payload.kind === "FRANCHISE_TAG" || e.payload.kind === "TRANSITION_TAG"
      || e.payload.kind === "RFA_TENDER" || e.payload.kind === "ERFA_TENDER") continue;
    out.set(String(e.payload.player), String(e.payload.team));
  }
  return out;
}

export interface WatchStepConfig {
  /** The cap by season his money ahead is weighed against, the walk's own (default: flat at the rules' cap). */
  readonly cap?: CapForSeason;
}

/** The retirement watch's day step (§7); see the file's head. */
export function watchStep(config: WatchStepConfig = {}): DayStep {
  return { id: "personality:watch", run: (people, ctx) => watchDay(people, ctx, config) };
}

function watchDay(people: LeaguePeople, ctx: DayStepContext, config: WatchStepConfig): { people: LeaguePeople; events: FranchiseEvent[] } | undefined {
  const held = people.playerMemory?.personality;
  if (held === undefined) return undefined; // the weekly step starts the memory on its first day
  const { day } = ctx;
  const opens = isDay(day, WATCH_DAY);
  const live = Object.keys(held.watches ?? {}).length > 0;
  const campOver = held.rest !== undefined && isDay(day, { phase: "PRESEASON", week: 1, day: 1 });
  // Nothing to do today (the memory already says the step runs): nobody is thinking about it, and it is not the day men are heard.
  if (held.retirementWatch === true && !opens && !live && !campOver) return undefined;

  const memory: PersonalityMemory = structuredClone(held);
  memory.retirementWatch = true;
  if (campOver) delete memory.rest;
  const players = new Map(people.players.map((p) => [String(p.bio.id), p]));
  const moved = new Map<string, PlayerState>();
  const events: FranchiseEvent[] = [];
  const draw = (what: string, id: string) => createRng(ctx.seed, `${WATCH_STREAM}/${what}/${day.season}/${day.phase}/${day.week}/${day.day}/${id}`).next();

  // Every day: the watches of the men who have retired, signed or been traded end; after a moment the rest may say they are back.
  if (live) {
    const signed = signedToday(ctx);
    const moment = ownMoment(day);
    for (const [id, w] of Object.entries(memory.watches!).sort(([a], [b]) => a.localeCompare(b))) {
      const p = players.get(id);
      const team = p?.teamId === undefined ? undefined : String(p.teamId);
      const how: StanceEnd | undefined = p === undefined ? "RETIRED" : signed.has(id) ? "DEAL" : team !== undefined && team !== w.team ? "TRADED"
        : moment !== undefined && (moment === "LATE" || draw("back", id) < W.back[moment === "IMMEDIATE" ? 0 : 1]) ? "WITHDRAWN" : undefined;
      if (how === undefined) continue;
      events.push({ type: "PLAYER_STANCE_ENDED", payload: { player: p?.bio.id ?? playerId(id), team: teamId(w.team), stance: "RETIREMENT_WATCH", how } });
      delete memory.watches![id];
      // Talked round, and still this team's: camp is lighter for him.
      if (w.stays !== undefined && team === w.team) (memory.rest ??= {})[id] = { team };
    }
  }

  // The offseason's first day: who is heard thinking about it, and what his team does.
  if (opens) {
    const { switches } = people.playerMemory!;
    const chances = yearlyChances({
      people, at: day, cap: config.cap ?? flatCap(ctx.rules), push: leanOf,
      ...(switches?.freeAgentsRetire === true ? { freeAgents: true } : {}), ...(switches?.hurtRetire === true ? { hurtRetire: true } : {}),
      ...(switches?.dealRates === true ? { dealRates: true } : {}),
    });
    const season = decisionSeason(day);
    const book = readBook(people, players, season);
    // His place in his position's talent among every man on a team, whether or not his deal is up (the book has only next season's deals).
    const place = talentPlaces(people.players.filter((p) => p.teamId !== undefined));
    const signed = signedToday(ctx);
    for (const team of people.teams) {
      const teamKey = String(team.id);
      const coach = headCoachOf(team.id, people.staff);
      for (const pid of [...team.roster, ...(team.reserve ?? [])]) {
        const id = String(pid);
        const p = players.get(id);
        const own = chances.get(id);
        // A man who signed for the coming season today (a practice squad's man, his future deal) has decided. §3: one
        // stance at a time (a trade request ends today, with the season).
        if (p === undefined || own === undefined || signed.has(id) || campStanceOf(memory, id, teamKey) !== undefined
          || (memory.rehab?.[id]?.team === teamKey && memory.rehab[id]!.plan === "OWN")) continue;
        if (draw("heard", id) >= watchChance({ chance: own.chance, age: p.bio.age, place: place.get(id) ?? 0 })) continue;
        const footballIdentity = getAttr(p.attributes.values, attrId("footballIdentity"), 50);
        const grievance = grievanceOf(memory, id, teamKey);
        const cause = watchCause({ ...own.inputs, footballIdentity, mood: p.condition.morale, ...(grievance === undefined ? {} : { grievance }) });
        events.push({ type: "PLAYER_STANCE_TAKEN", payload: { player: p.bio.id, team: team.id, stance: "RETIREMENT_WATCH", cause, public: true } });
        const starter = (team.depthChart[p.bio.position] ?? []).slice(0, STARTERS[p.bio.position]).some((x) => String(x) === id);
        const talks = draw("answer", id) < answerTalkChance({
          importance: (place.get(id) ?? 0) * (starter ? 1 : W.answer.bench),
          contending: team.direction === "CONTEND", rebuilding: team.direction === "REBUILD",
        });
        events.push({
          type: "STANCE_ANSWERED",
          payload: { player: p.bio.id, team: team.id, stance: "RETIREMENT_WATCH", answer: talks ? "TALK" : "WAIT", authority: "GM", decidedBy: "NPC" },
        });
        const w: WatchMemory = { team: teamKey, answer: talks ? "TALK" : "WAIT" };
        (memory.watches ??= {})[id] = w;
        if (!talks) continue;
        const lost = lostCoachWeeks(memory, id, teamKey, coach === undefined ? undefined : String(coach.id));
        w.stays = round2(talkStays({
          motivation: coach ? rating(coach.attributes, "motivation") : 50, culture: coach ? rating(coach.attributes, "culture") : 50,
          bond: loyaltyBond(p, book, season, lost),
        }));
        const mood = round2(clamp(p.condition.morale + W.talk.lift, WEEKLY_MOOD.min, WEEKLY_MOOD.max));
        const delta = round2(mood - p.condition.morale);
        if (delta === 0) continue;
        moved.set(id, { ...p, condition: { ...p.condition, morale: mood } });
        events.push({ type: "MORALE_CHANGED", payload: { player: p.bio.id, delta, reason: "STANCE_SETTLED" } });
      }
    }
  }

  if (memory.watches !== undefined && Object.keys(memory.watches).length === 0) delete memory.watches;
  if (memory.rest !== undefined && Object.keys(memory.rest).length === 0) delete memory.rest;
  const nextPlayers = moved.size === 0 ? people.players : people.players.map((p) => moved.get(String(p.bio.id)) ?? p);
  return { people: { ...people, players: nextPlayers, playerMemory: { ...(people.playerMemory ?? emptyMemory()), personality: memory } }, events };
}
