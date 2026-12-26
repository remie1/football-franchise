/**
 * ADR-105 §6 (build step 4): rehab plans and rifts, in the season's walk with `personalitySteps({ rehab: true })`. The
 * last of the personality's day steps, after the weekly mood step, camp's stances and the trade requests:
 *
 *   the day he is hurt   a man on a team's roster or reserve list who will be out four weeks or more (`REHAB.weeks`;
 *                        his team's doctors set his date that day) takes a plan. He goes his own way (`OWN_REHAB`,
 *                        private at first) by `ownWayChance`: more the more he trusts his own people and his own
 *                        timing over the team's (his body control), the unhappier he is, and when he doubts the
 *                        diagnosis (`doubtChance`); less with a loyalty bond. Otherwise his own people work beside
 *                        the team's doctors (a shared plan, `sharedChance`), or he takes the doctors' plan. Those two
 *                        are quiet: no stance and no event. A man in a camp stance, with a trade request
 *                        standing or thinking about retiring takes no second stance (§3).
 *   his team's answer    to his own way, the same day (COACH, `STANCE_ANSWERED`, decided by its computer staff until
 *                        the game host has the screens, §13): agree to his plan, which lifts his mood, or insist on
 *                        its doctors' (`agreeChance`: a head coach of a strong culture agrees more and an edgy one
 *                        less, more for a man he needs, more when the weeks it may cost have no games in them, less in
 *                        a playoff race). Insisting is a rift, which his team remembers (`rift.ts`).
 *   each week's end      a team in a rift presses him for its first weeks: it fines him as the labor deal lets it,
 *                        unless a second doctor of his own stands behind his plan, and he may give in
 *                        (`riftGiveInChance`): back on the doctors' plan and date, his mood down, the rift forgotten. A
 *                        rift goes public with his volatility, and surely once the doctors' date passes without him
 *                        (`PLAYER_STANCE_TAKEN` again, `public: true`). With a week to go to that date, the weeks his
 *                        plan takes past it are drawn, once, and go on his injury (`REHAB.later`).
 *   every day            a plan ends when he is over that injury (`BACK`), or has left his team (`TRADED`, `RELEASED`,
 *                        `RETIRED`); his own way tells it (`PLAYER_STANCE_ENDED`, with the fines).
 *
 * The weekly step reads his plan while he is out: a long injury's sour note stops under a plan he trusts and grows in a
 * rift, and a man in a rift keeps his whole voice in the room. Nothing here touches his ratings: the weeks he misses are
 * the practice and the games he misses. Every draw is forked from the season seed by what it is for, the day and whose
 * it is, so a carried-on walk draws what a straight one draws; what the step needs to carry on lives in
 * `people.playerMemory.personality`, which a save keeps. Sizes: `REHAB`.
 */
import {
  CALENDAR_PHASE_ORDER, attrId, compareStamps, createRng, getAttr, playerId, teamId,
  type CalendarStamp, type FranchiseEvent, type LeagueRules, type PlayerState, type Team,
} from "@ff/contracts";
import type { DayStep, DayStepContext, LeaguePeople } from "../season/people.js";
import { DAYS_PER_WEEK, phaseWeeks } from "../calendar/clock.js";
import { decisionSeason } from "../cap/ahead.js";
import { STARTERS } from "../draft/board.js";
import { holdCharacterTolerances } from "../draft/character.js";
import { headCoachOf } from "../players/lineup.js";
import { readSheet } from "../players/sheet.js";
import { emptyMemory } from "../players/types.js";
import { rating } from "../staff/ratings.js";
import { loyaltyBond, lostCoachWeeks } from "./bond.js";
import { readBook, type Book } from "./book.js";
import { watchOf } from "./leaving.js";
import type { PersonalityMemory, RehabMemory } from "./memory.js";
import { REHAB, WEEKLY_MOOD } from "./rates.js";
import { requestOf } from "./requests.js";
import { drawEdge } from "./room.js";
import { stageWeight } from "./stage.js";
import { campStanceOf } from "./stances.js";

export const REHAB_STREAM = "franchise:personality:rehab";

const R = REHAB;
const clamp = (x: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, x));
const logistic = (x: number): number => 1 / (1 + Math.exp(-x));
const round2 = (x: number): number => Math.round(x * 100) / 100 + 0; // + 0: no -0

type StanceEnd = Extract<FranchiseEvent, { type: "PLAYER_STANCE_ENDED" }>["payload"]["how"];

/** §6: the chance he doubts the team's diagnosis: `facilities` his weight on facilities and medical, `again` hurt the same way before. */
export function doubtChance(x: { facilities: number; again: boolean }): number {
  return clamp(R.doubt.chance * Math.max(0, x.facilities) + (x.again ? R.doubt.again : 0), 0, 1);
}

/** §6: the chance he goes his own way (`REHAB.own`). `bodyControl` 0 to 100, `mood` -100 to 100, `bond` his loyalty bond, weighted. */
export function ownWayChance(x: { bodyControl: number; mood: number; doubts: boolean; bond: number }): number {
  const O = R.own;
  return logistic(O.base + O.control * (x.bodyControl - 50) / 50 + O.mood * Math.max(0, -x.mood) / 100 + (x.doubts ? O.doubt : 0)
    - O.bond * Math.max(0, x.bond));
}

/** §6: the chance a man who does not go his own way shares the plan (his own people beside the team's), by his body control. */
export function sharedChance(bodyControl: number): number {
  return clamp((bodyControl - R.shared.from) / (R.shared.to - R.shared.from), 0, 1);
}

/** §6: the chance his team agrees to his plan (`REHAB.agree`), by its head coach (1 to 99), his leverage (0 to 1) and what the weeks may cost. */
export function agreeChance(x: { culture: number; edge: number; importance: number; games: boolean; race: boolean }): number {
  const A = R.agree;
  return logistic(A.base + A.culture * (x.culture - 50) / 50 - A.edge * (x.edge - 50) / 50 + A.importance * clamp(x.importance, 0, 1)
    + (x.games ? 0 : A.noGames) - (x.race ? A.race : 0));
}

/** §6: the chance a man in a rift gives in at a week's end his team presses him (`REHAB.press`). `fines` is his fines so far, in weeks of his pay. */
export function riftGiveInChance(x: { bodyControl: number; mood: number; volatility: number; bond: number; fines: number }): number {
  const P = R.press;
  return logistic(P.base - P.control * (x.bodyControl - 50) / 50 - P.mood * Math.max(0, -x.mood) / 100 - P.volatility * (x.volatility - 50) / 50
    + P.bond * Math.max(0, x.bond) + P.fines * Math.max(0, x.fines));
}

/** §6: the chance a private rift goes public at a week's end before the doctors' date (after it, surely). */
export function riftPublicChance(volatility: number): number {
  return logistic(R.public.base + R.public.volatility * (volatility - 50) / 50);
}

/** The labor deal's fine for not following the club's rehab program (REPORTED, `REHAB.fine`): a man's first, second or later offense in a league year. */
export function rehabFine(season: number, offense: number): number {
  const { most, share } = R.fine;
  const cap = (most.find(([through]) => season <= through) ?? most[most.length - 1]!)[1];
  return Math.round(cap * share[clamp(offense, 1, share.length) - 1]!);
}

/**
 * Would the weeks a rift may add cost games: hurt on `day` and out `weeks` weeks by his team's doctors, is any of the
 * weeks a rift could keep him out past their date a regular-season week, or a playoff week for a team in the race?
 */
export function gamesAtStake(day: Pick<CalendarStamp, "phase" | "week">, weeks: number, race: boolean, rules: LeagueRules): boolean {
  let i = CALENDAR_PHASE_ORDER.indexOf(day.phase);
  let week = day.week;
  for (let k = 1; k <= weeks + R.later.rift[1]; k++) {
    week += 1;
    if (week > phaseWeeks(CALENDAR_PHASE_ORDER[i]!, rules)) {
      i = (i + 1) % CALENDAR_PHASE_ORDER.length;
      week = 1;
    }
    const phase = CALENDAR_PHASE_ORDER[i]!;
    if (k > weeks && (phase === "REGULAR_SEASON" || (race && phase === "PLAYOFFS"))) return true;
  }
  return false;
}

/** His rehab plan with this team, when it is not its doctors' own (absent: none, or one with a team he has left). */
export function rehabOf(memory: PersonalityMemory | undefined, id: string, team: string | undefined): RehabMemory | undefined {
  const r = memory?.rehab?.[id];
  return r !== undefined && team !== undefined && r.team === team ? r : undefined;
}

/** Is this plan a rift: his own way, against a team that insists on its doctors'? */
export const isRift = (plan: RehabMemory | undefined): boolean => plan?.plan === "OWN" && plan.answer === "INSIST";

/** How a plan is over, if it is: he has left the team he was hurt on, or that injury is behind him. */
function howOver(p: PlayerState | undefined, r: RehabMemory): StanceEnd | undefined {
  if (p === undefined) return "RETIRED";
  if (p.teamId === undefined) return "RELEASED";
  if (String(p.teamId) !== r.team) return "TRADED";
  const injury = p.condition.injury;
  return injury === undefined || compareStamps(injury.since, r.since) !== 0 ? "BACK" : undefined;
}

function withMemory(people: LeaguePeople, memory: PersonalityMemory): LeaguePeople {
  return { ...people, playerMemory: { ...(people.playerMemory ?? emptyMemory()), personality: memory } };
}

/** The rehab plans' day step (§6); see the file's head. */
export function rehabStep(): DayStep {
  return { id: "personality:rehab", run: rehabDay };
}

function rehabDay(people: LeaguePeople, ctx: DayStepContext): { people: LeaguePeople; events: FranchiseEvent[] } | undefined {
  const held = people.playerMemory?.personality;
  if (held === undefined) return undefined; // the weekly step starts the memory on its first day
  const { day, rules } = ctx;
  const weekEnd = day.day === DAYS_PER_WEEK;
  const players = new Map(people.players.map((p) => [String(p.bio.id), p]));
  const hurt = (ctx.earlier ?? []).flatMap((e) => (e.type === "INJURY_OCCURRED" && e.payload.weeks >= R.weeks ? [String(e.payload.player)] : []));
  const live = Object.entries(held.rehab ?? {});
  // Nothing to do today (the memory already says the step runs): nobody badly hurt, no plan over, no week's end with one standing.
  if (held.rehabPlans === true && hurt.length === 0 && !(weekEnd && live.length > 0)
    && !live.some(([id, r]) => howOver(players.get(id), r) !== undefined)) return undefined;

  const memory: PersonalityMemory = structuredClone(held);
  memory.rehabPlans = true;
  const season = decisionSeason(day);
  const moved = new Map<string, PlayerState>();
  const events: FranchiseEvent[] = [];
  const teams = new Map(people.teams.map((t) => [String(t.id), t]));
  let book: { read: Book | undefined } | undefined;
  const bookNow = () => (book ??= { read: readBook(people, players, season) }).read;
  const now = (id: string) => moved.get(id) ?? players.get(id)!;
  const bodyControlOf = (p: PlayerState) => getAttr(p.attributes.values, attrId("bodyControl"), 0);
  const volatilityOf = (p: PlayerState) => getAttr(p.attributes.values, attrId("volatility"), WEEKLY_MOOD.typicalVolatility);
  const draw = (what: string, id: string) => createRng(ctx.seed, `${REHAB_STREAM}/${what}/${season}/${day.phase}/${day.week}/${day.day}/${id}`);
  const inOrder = () => Object.entries(memory.rehab ?? {}).sort(([a], [b]) => a.localeCompare(b));
  const bondOf = (p: PlayerState, team: Team) => {
    const coach = headCoachOf(team.id, people.staff);
    return loyaltyBond(p, bookNow(), season, lostCoachWeeks(memory, String(p.bio.id), String(team.id), coach === undefined ? undefined : String(coach.id)));
  };

  /** A mood move of the step, told as it is made. */
  const moveMood = (id: string, amount: number, reason: string) => {
    const p = now(id);
    const mood = round2(clamp(p.condition.morale + amount, WEEKLY_MOOD.min, WEEKLY_MOOD.max));
    const delta = round2(mood - p.condition.morale);
    if (delta === 0) return;
    moved.set(id, { ...p, condition: { ...p.condition, morale: mood } });
    events.push({ type: "MORALE_CHANGED", payload: { player: p.bio.id, delta, reason } });
  };

  /** A plan ends; a shared one was never a stance, so it ends quietly. */
  const end = (id: string, r: RehabMemory, how: StanceEnd) => {
    delete memory.rehab![id];
    if (r.plan !== "OWN") return;
    events.push({
      type: "PLAYER_STANCE_ENDED",
      payload: {
        player: players.get(id)?.bio.id ?? playerId(id), team: teamId(r.team), stance: "OWN_REHAB", how,
        ...(r.fines !== undefined ? { fines: r.fines } : {}),
      },
    });
  };

  // Every day: a plan whose man is over his injury, or has left his team, ends.
  for (const [id, r] of inOrder()) {
    const how = howOver(players.get(id), r);
    if (how !== undefined) end(id, r, how);
  }

  // Each week's end: a rift is pressed and may go public, and a plan a week from the doctors' date takes its weeks past it.
  if (weekEnd) {
    for (const [id, r] of inOrder()) {
      r.weeks += 1;
      const rift = isRift(r);
      const passed = r.late === true; // the weeks past it went on his injury at an earlier week's end: the date is here, and he is not
      if (rift && r.weeks <= R.press.weeks) {
        const p = now(id);
        if (r.backed !== true) r.fines = (r.fines ?? 0) + rehabFine(season, r.weeks);
        const base = bookNow()?.deal.get(id)?.years.find((y) => y.season === season)?.baseSalary ?? 0;
        const chance = riftGiveInChance({
          bodyControl: bodyControlOf(p), mood: p.condition.morale, volatility: volatilityOf(p), bond: bondOf(p, teams.get(r.team)!),
          fines: base > 0 ? (r.fines ?? 0) / (base / rules.weeksPerSeason) : 0,
        });
        if (draw("press", id).next() < chance) {
          delete memory.rifts?.[id];
          moveMood(id, -R.mood.gaveIn, "STANCE_LOST");
          end(id, r, "GAVE_IN");
          continue;
        }
      }
      const p = now(id);
      const injury = p.condition.injury!;
      if (!passed && injury.weeksRemaining <= 1) {
        r.late = true;
        const [from, to] = R.later[r.plan === "SHARED" ? "shared" : rift ? "rift" : "agreed"];
        const more = draw("later", id).int(from, to);
        if (more > 0) moved.set(id, { ...p, condition: { ...p.condition, injury: { ...injury, weeksRemaining: injury.weeksRemaining + more } } });
      }
      if (rift && r.public !== true && (passed || draw("public", id).next() < riftPublicChance(volatilityOf(p)))) {
        r.public = true;
        const remembered = memory.rifts?.[id];
        if (remembered !== undefined) remembered.public = true;
        events.push({ type: "PLAYER_STANCE_TAKEN", payload: { player: p.bio.id, team: teamId(r.team), stance: "OWN_REHAB", cause: "facilities", public: true } });
      }
    }
  }

  // The men badly hurt today: whose plan each takes, and his team's answer when it is his own.
  let rifted = false;
  for (const id of hurt) {
    const p = players.has(id) ? now(id) : undefined;
    const injury = p?.condition.injury;
    const team = p?.teamId === undefined ? undefined : teams.get(String(p.teamId));
    // The injury he has now, from today, on a team's roster or reserve list (a practice squad's man is not read).
    if (p === undefined || injury === undefined || injury.weeksRemaining < R.weeks || compareStamps(injury.since, day) !== 0 || memory.rehab?.[id] !== undefined
      || team === undefined || ![...team.roster, ...(team.reserve ?? [])].some((x) => String(x) === id)) continue;
    const teamKey = String(team.id);
    const bodyControl = bodyControlOf(p);
    let own = false;
    if (campStanceOf(memory, id, teamKey) === undefined && requestOf(memory, id, teamKey) === undefined && watchOf(memory, id, teamKey) === undefined) {
      const facilities = (readSheet(p, true).needs.facilities ?? 1) * stageWeight("facilities", p.bio.age);
      const again = (people.playerMemory?.injuries[id] ?? []).some((h) => h.kind === injury.kind && compareStamps(h.at, injury.since) < 0);
      const doubts = draw("doubt", id).next() < doubtChance({ facilities, again });
      own = draw("own", id).next() < ownWayChance({ bodyControl, mood: p.condition.morale, doubts, bond: bondOf(p, team) });
    }
    if (!own) {
      if (draw("shared", id).next() < sharedChance(bodyControl)) (memory.rehab ??= {})[id] = { team: teamKey, plan: "SHARED", since: injury.since, weeks: 0 };
      continue;
    }
    events.push({ type: "PLAYER_STANCE_TAKEN", payload: { player: p.bio.id, team: team.id, stance: "OWN_REHAB", cause: "facilities", public: false } });
    const coach = headCoachOf(team.id, people.staff);
    // Whether he starts, off the depth chart as the day began: a man out this long goes on injured reserve, off the chart, today.
    const pos = p.bio.position;
    const chart = (ctx.dayStart?.teams.find((t) => t.id === team.id) ?? team).depthChart[pos] ?? [];
    const starter = chart.slice(0, STARTERS[pos]).some((x) => String(x) === id);
    const b = bookNow();
    const race = team.stance === "BUY" && (day.phase === "REGULAR_SEASON" || day.phase === "PLAYOFFS");
    const agrees = draw("answer", id).next() < agreeChance({
      culture: coach ? rating(coach.attributes, "culture") : 50, edge: coach ? memory.edge[String(coach.id)] ?? drawEdge(coach, ctx.seed) : 50,
      importance: (b ? b.talentPlace.get(id) ?? 0 : 0.5) * (starter ? 1 : R.agree.bench), games: gamesAtStake(day, injury.weeksRemaining, race, rules), race,
    });
    events.push({
      type: "STANCE_ANSWERED",
      payload: { player: p.bio.id, team: team.id, stance: "OWN_REHAB", answer: agrees ? "AGREE_PLAN" : "INSIST", authority: "COACH", decidedBy: "NPC" },
    });
    const r: RehabMemory = { team: teamKey, plan: "OWN", since: injury.since, weeks: 0, answer: agrees ? "AGREE_PLAN" : "INSIST" };
    (memory.rehab ??= {})[id] = r;
    if (agrees) {
      moveMood(id, R.mood.agreed, "STANCE_SETTLED");
      continue;
    }
    if (starter) r.starter = true;
    if (draw("backed", id).next() < R.fine.backed) r.backed = true;
    (memory.rifts ??= {})[id] = { team: teamKey, season };
    rifted = true;
  }

  // A rift no team reads any more is forgotten, and one whose man is out of the league.
  for (const [id, x] of Object.entries(memory.rifts ?? {})) if (!players.has(id) || season > x.season + R.read.seasons) delete memory.rifts![id];
  if (memory.rehab !== undefined && Object.keys(memory.rehab).length === 0) delete memory.rehab;
  if (memory.rifts !== undefined && Object.keys(memory.rifts).length === 0) delete memory.rifts;
  const nextPlayers = moved.size === 0 ? people.players : people.players.map((p) => moved.get(String(p.bio.id)) ?? p);
  const next = withMemory({ ...people, players: nextPlayers }, memory);
  // His GM's tolerance for a man who trusts his own doctors weighs in the team's read of a rift, so the GMs hold theirs from now on.
  return { people: rifted ? holdCharacterTolerances(next, ctx.seed) : next, events };
}
