/**
 * ADR-105 §11 (build step 10): off-field marks in the season's walk, with `personalitySteps({ offField: true })`. A day step of
 * the personality's, after the players' other stances:
 *
 *   the first day       every man's hidden risk is rolled (`offFieldRisk`, `rollRisk`); a new man's the day he is first seen
 *   each week's end     a mark comes out on a few men, whoever they are, by their risk (`markChance`), and in the regular season
 *                       a team suspends a man whose unhappiness has boiled over (`conductChance`)
 *   the same day        his GM answers trouble with the law (`letGoChance`): he stands by the man or lets him go. Drugs and
 *                       betting are the league's to answer: it suspends him at once
 *   weeks later         the league suspends the men in the gravest trouble with the law
 *   his games           a suspended man goes on his team's reserve list (the kind SUSPENDED, `didNotReport.ts`), off the 53 and
 *                       unpaid: the week the league rules in the season, and on cut-down day for one it ruled on before. The
 *                       players' week brings him back once his games are served; what he still owes when the season ends he
 *                       owes the next. A man on injured reserve, on a practice squad or with no team serves his where he is
 *
 * The public (`mood/steps.ts`) and the other teams' GMs (`character.ts`) read the marks. Every draw is forked from the
 * season's seed by what it is for, the day and whose it is; what the step needs to carry on lives in
 * `people.playerMemory.personality`, which a save keeps. Sizes: `OFF_FIELD`.
 */
import {
  CALENDAR_PHASE_ORDER, attrId, compareStamps, createRng, type CalendarStamp, type DeadMoneyCharge, type FranchiseEvent, type LeagueRules,
  type OffFieldKind, type PlayerContract, type PlayerState, type Position, type Team,
} from "@ff/contracts";
import type { DayStep, DayStepContext, LeaguePeople } from "../season/people.js";
import { DAYS_PER_WEEK, phaseWeeks } from "../calendar/clock.js";
import { decisionSeason, gmOf } from "../cap/ahead.js";
import { STARTERS } from "../draft/board.js";
import { readAccuracyOf, scoutsError } from "../draft/character.js";
import { weeklyPayOf } from "../draft/cutdown.js";
import { release } from "../draft/money.js";
import { cutdownStamp } from "../draft/reserve.js";
import { emptyMemory } from "../players/types.js";
import { readBook, type Book } from "./book.js";
import { placeAway, returnAway, suspendedMen } from "./didNotReport.js";
import type { PersonalityMemory, SuspensionMemory } from "./memory.js";
import {
  conductChance, gamesFor, gamesForGrave, gamesServed, graveOf, holdOffFieldTolerances, letGoChance, marksOf, markChance, offFieldTolerance, OFF_FIELD_STREAM, readRisk,
  RISK_KINDS, riskDraws, riskOf, rollRisk,
} from "./offField.js";
import { heardError } from "./character.js";
import { OFF_FIELD, WEEKLY_MOOD } from "./rates.js";
import { volatilityOf } from "./stances.js";

const O = OFF_FIELD;
const RISK = attrId("offFieldRisk");
const clamp = (x: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, x));
const round2 = (x: number): number => Math.round(x * 100) / 100 + 0; // + 0: no -0

/** The season's end: the offseason's first day, after its credited seasons are counted (`DRAFT_DAYS.order`). */
const isSeasonsEnd = (d: CalendarStamp): boolean => d.phase === "OFF_EVAL" && d.week === 1 && d.day === 1;
/** The weeks of a year, every phase's. */
const yearWeeks = (rules: LeagueRules): number => CALENDAR_PHASE_ORDER.reduce((n, phase) => n + phaseWeeks(phase, rules), 0);
/** From cut-down day through the playoffs: a suspended man serves now. */
const isServing = (d: CalendarStamp, rules: LeagueRules): boolean =>
  d.phase === "REGULAR_SEASON" || d.phase === "PLAYOFFS" || (d.phase === "PRESEASON" && compareStamps(d, cutdownStamp(d.season, rules)) >= 0);

/** The off-field marks' day step (§11); see the file's head. `weeklyPay`: ADR-085 step 15 part 3's, for a man let go in the season. */
export function offFieldStep(weeklyPay = false): DayStep {
  return { id: "personality:off-field", run: (people, ctx) => offFieldDay(people, ctx, weeklyPay) };
}

function offFieldDay(before: LeaguePeople, ctx: DayStepContext, weeklyPay: boolean): { people: LeaguePeople; events: FranchiseEvent[] } | undefined {
  const held = before.playerMemory?.personality;
  if (held === undefined) return undefined; // the weekly step starts the memory on its first day
  const people = holdOffFieldTolerances(before, ctx.seed); // a new GM's, from his first day in the job
  const { day, rules } = ctx;
  const first = held.offField !== true;
  const weekEnd = day.day === DAYS_PER_WEEK;
  const over = isSeasonsEnd(day);
  const serving = isServing(day, rules);
  const unrolled = people.players.filter((p) => first || p.attributes.values[RISK] === undefined);
  const owing = Object.keys(held.suspended ?? {}).length > 0;
  if (unrolled.length === 0 && !weekEnd && !(over && owing) && !(serving && owing && serveNow(people, day) !== people)) {
    return people === before ? undefined : { people, events: [] };
  }

  const memory: PersonalityMemory = structuredClone(held);
  memory.offField = true;
  const season = decisionSeason(day);
  const players = new Map(people.players.map((p) => [String(p.bio.id), p]));
  const teams = new Map(people.teams.map((t) => [String(t.id), t]));
  const moved = new Map<string, PlayerState>();
  const freed: PlayerState["bio"]["id"][] = [];
  const contracts: PlayerContract[] = [...(people.contracts ?? [])];
  const dead: DeadMoneyCharge[] = [...(people.deadMoney ?? [])];
  const events: FranchiseEvent[] = [];
  const now = (id: string) => moved.get(id) ?? players.get(id)!;
  const teamOf = (p: PlayerState): Team | undefined => (p.teamId === undefined ? undefined : teams.get(String(p.teamId)));
  const on = (p: PlayerState) => { const t = teamOf(p); return t === undefined ? {} : { team: t.id }; };
  const draw = (what: string, id: string) => createRng(ctx.seed, `${OFF_FIELD_STREAM}/${what}/${season}/${day.phase}/${day.week}/${day.day}/${id}`);
  let read: { book: Book | undefined } | undefined;
  const book = () => (read ??= { book: readBook(people, players, season) }).book;

  for (const p of unrolled) {
    const values = { ...p.attributes.values, [RISK]: rollRisk(ctx.seed, String(p.bio.id)) };
    moved.set(String(p.bio.id), { ...p, attributes: { ...p.attributes, values } });
  }

  /** A mood move of the step, told as it is made. */
  const moveMood = (id: string, amount: number, reason: string) => {
    const p = now(id);
    const mood = round2(clamp(p.condition.morale + amount, WEEKLY_MOOD.min, WEEKLY_MOOD.max));
    const delta = round2(mood - p.condition.morale);
    if (delta === 0) return;
    moved.set(id, { ...p, condition: { ...p.condition, morale: mood } });
    events.push({ type: "MORALE_CHANGED", payload: { player: p.bio.id, delta, reason } });
  };
  const remember = (id: string, kind: OffFieldKind, grave: number) => { (memory.marks ??= {})[id] = [...marksOf(memory, id), { kind, season, grave: round2(graveOf(kind, grave)) }]; };

  const ended = (id: string, s: SuspensionMemory, served: number) => {
    const p = now(id);
    events.push({ type: "SUSPENSION_ENDED", payload: { player: p.bio.id, ...on(p), games: s.served + served } });
    delete memory.suspended![id];
  };
  /** A suspension: more games on one he is already serving. `games` absent = indefinitely, a season's. */
  const suspend = (id: string, kind: OffFieldKind, by: "LEAGUE" | "TEAM", games: number | undefined) => {
    const p = now(id);
    events.push({ type: "PLAYER_SUSPENDED", payload: { player: p.bio.id, ...on(p), kind, by, ...(games === undefined ? {} : { games }) } });
    const owes = games ?? phaseWeeks("REGULAR_SEASON", rules) - 1;
    const already = memory.suspended?.[id];
    if (already) already.owes += owes; else (memory.suspended ??= {})[id] = { kind, by, owes, served: 0 };
  };

  // The men gone from the league take their matters with them.
  for (const list of [memory.suspended, memory.rulings, memory.marks]) for (const id of Object.keys(list ?? {})) if (!players.has(id)) delete list![id];

  if (weekEnd || over) {
    for (const [id, s] of Object.entries(memory.suspended ?? {}).sort(([a], [b]) => a.localeCompare(b))) {
      const served = gamesServed(s, now(id).teamId, ctx.state);
      if (served >= s.owes) { ended(id, s, served); continue; }
      if (!over) continue;
      s.owes -= served;
      s.served += served;
      delete s.from;
    }
  }
  // The season is over: a man still on a list is back on his team's roster until the next cut-down day.
  if (over) {
    for (const [key, team] of teams) {
      if (!(team.reserveLog ?? []).some((e) => e.kind === "SUSPENDED")) continue;
      const back = suspendedMen(team).reduce((t, id) => (players.has(String(id)) ? returnAway(t, now(String(id)), day) : t), team);
      teams.set(key, { ...back, reserveLog: (back.reserveLog ?? []).filter((e) => e.kind !== "SUSPENDED") });
    }
  }

  if (weekEnd) {
    // The league rules on last weeks' matters with the law.
    for (const [id, r] of Object.entries(memory.rulings ?? {}).sort(([a], [b]) => a.localeCompare(b))) {
      r.weeks -= 1;
      if (r.weeks > 0) continue;
      delete memory.rulings![id];
      suspend(id, "LEGAL_TROUBLE", "LEAGUE", r.games);
    }
    const weeks = yearWeeks(rules);
    const inSeason = day.phase === "REGULAR_SEASON";
    for (const { bio: { id: pid, draft } } of people.players) {
      if (draft === "PROSPECT") continue;
      const id = String(pid);
      const p = now(id);
      const risk = riskOf(p);
      const week = draw("week", id);
      for (const kind of RISK_KINDS) {
        if (week.next() >= markChance(kind, { risk, age: p.bio.age, weeks })) continue;
        const rng = draw(`mark/${kind}`, id);
        const earlier = marksOf(memory, id);
        events.push({ type: "OFF_FIELD_MARK", payload: { player: pid, ...on(p), kind } });
        const grave = rng.next();
        remember(id, kind, grave);
        if (kind !== "LEGAL_TROUBLE") {
          suspend(id, kind, "LEAGUE", kind === "DRUG_POLICY" && earlier.some((m) => m.kind === kind) ? O.secondDrug : gamesFor(kind, rng.next()));
          continue;
        }
        const games = gamesForGrave(grave);
        if (games !== undefined) {
          const pending = memory.rulings?.[id];
          (memory.rulings ??= {})[id] = { games: games + (pending?.games ?? 0), weeks: pending?.weeks ?? rng.int(O.ruling[0], O.ruling[1]) };
        }
        const team = teamOf(p);
        if (team === undefined) continue;
        const b = book();
        const starter = (team.depthChart[p.bio.position] ?? []).slice(0, STARTERS[p.bio.position]).some((x) => String(x) === id);
        const chance = letGoChance({
          grave, before: earlier.length, tolerance: offFieldTolerance(gmOf(team.id, people.staff), ctx.seed),
          risk: readRisk({
            risk, marks: marksOf(memory, id), season, heard: heardError(p, season), scouts: O.read.own * scoutsError(readAccuracyOf(team.id, people.staff)),
            z: riskDraws(ctx.seed, season, String(team.id), id),
          }),
          importance: ((b ? b.talentPlace.get(id) ?? 0 : 0.5) + (starter ? 1 : 0)) / 2,
        });
        const goes = rng.next() < chance;
        events.push({ type: "OFF_FIELD_ANSWERED", payload: { player: pid, team: team.id, kind, answer: goes ? "RELEASED" : "STOOD_BY", authority: "GM", decidedBy: "NPC" } });
        moveMood(id, goes ? O.mood.letGo : O.mood.stoodBy, goes ? "OFF_FIELD_LET_GO" : "OFF_FIELD_STOOD_BY");
        if (goes) letGo(id, team);
      }
      // His own team suspends him: a man on its 53, in the season, whose unhappiness has boiled over.
      const team = inSeason ? teamOf(now(id)) : undefined;
      const boils = team === undefined ? 0 : conductChance({ mood: now(id).condition.morale, volatility: volatilityOf(p), lost: team.stance === "SELL" });
      if (team === undefined || boils === 0 || memory.suspended?.[id] !== undefined || !team.roster.some((x) => String(x) === id)) continue;
      const rng = draw("conduct", id);
      if (rng.next() >= boils) continue;
      events.push({ type: "OFF_FIELD_MARK", payload: { player: pid, team: team.id, kind: "TEAM_CONDUCT" } });
      events.push({ type: "OFF_FIELD_ANSWERED", payload: { player: pid, team: team.id, kind: "TEAM_CONDUCT", answer: "SUSPENDED", authority: "GM", decidedBy: "NPC" } });
      remember(id, "TEAM_CONDUCT", 0);
      suspend(id, "TEAM_CONDUCT", "TEAM", gamesFor("TEAM_CONDUCT", rng.next()));
      moveMood(id, O.mood.suspended, "TEAM_SUSPENSION");
    }
  }

  function letGo(id: string, team: Team): void {
    const p = now(id);
    events.push(...release(contracts, dead, p.bio.id, team.id, day, weeklyPayOf(p, ctx.season, weeklyPay ? rules.weeksPerSeason : undefined)));
    const without = (list: Team["roster"] | undefined) => (list ?? []).filter((x) => String(x) !== id);
    const depthChart = Object.fromEntries(Object.entries(team.depthChart).map(([pos, list]) => [pos, without(list)])) as Partial<Record<Position, Team["roster"]>>;
    teams.set(String(team.id), {
      ...team, roster: without(team.roster), depthChart, ...(team.practiceSquad ? { practiceSquad: without(team.practiceSquad) } : {}),
      ...(team.reserve ? { reserve: without(team.reserve), reserveLog: (team.reserveLog ?? []).filter((e) => String(e.player) !== id) } : {}),
    });
    const { teamId: _gone, ...rest } = p;
    moved.set(id, rest as PlayerState);
    freed.push(p.bio.id);
  }

  for (const key of ["suspended", "rulings", "marks"] as const) if (memory[key] !== undefined && Object.keys(memory[key]!).length === 0) delete memory[key];
  const next: LeaguePeople = {
    ...people, teams: people.teams.map((t) => teams.get(String(t.id))!),
    players: moved.size === 0 ? people.players : people.players.map((p) => moved.get(String(p.bio.id)) ?? p),
    ...(freed.length > 0 ? { freeAgents: [...people.freeAgents, ...freed], contracts, deadMoney: dead } : {}),
    playerMemory: { ...(people.playerMemory ?? emptyMemory()), personality: memory },
  };
  return { people: serving ? serveNow(next, day) : next, events };
}

/**
 * From cut-down day through the playoffs (§11): each suspended man's games count from now, and one on a team's 53 goes on its
 * reserve list. Cut-down day calls it before the cuts (`draft/steps.ts`), so he takes none of the 53 places. The same people
 * when nobody moves.
 */
export function serveNow(people: LeaguePeople, day: CalendarStamp): LeaguePeople {
  const memory = people.playerMemory?.personality;
  const owing = Object.entries(memory?.suspended ?? {}).sort(([a], [b]) => a.localeCompare(b));
  if (memory === undefined || owing.length === 0) return people;
  const teams = new Map<string, Team>();
  for (const [id] of owing) {
    const at = people.teams.find((t) => t.roster.some((x) => String(x) === id));
    if (at === undefined) continue;
    const team = teams.get(String(at.id)) ?? at;
    teams.set(String(at.id), placeAway(team, team.roster.find((x) => String(x) === id)!, day, "SUSPENDED"));
  }
  const starts = owing.some(([, s]) => s.from === undefined);
  if (!starts && teams.size === 0) return people;
  return {
    ...people, teams: people.teams.map((t) => teams.get(String(t.id)) ?? t),
    playerMemory: {
      ...people.playerMemory!,
      personality: starts ? { ...memory, suspended: Object.fromEntries(owing.map(([id, s]) => [id, s.from === undefined ? { ...s, from: day } : s])) } : memory,
    },
  };
}
