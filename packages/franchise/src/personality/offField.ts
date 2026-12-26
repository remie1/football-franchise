/**
 * ADR-105 §11 (its build step 10; contracts B5): off-field marks, how they come about and what they cost a man in games.
 *
 * Pure rules, in the order things happen to him; the day step that plays them is `offFieldStep.ts`:
 *   his risk     a hidden rating (`offFieldRisk`), rolled once on his own stream for every man alike, never from a real
 *                man's record (the owner's Q2 a and Q4 b)
 *   a mark       trouble with the law, a drug policy or betting, each at the real league's rate, likelier the higher his risk
 *   a ruling     the league suspends him at once for drugs or betting, and weeks later for the gravest trouble with the law
 *   his games    the real lengths, by kind
 *
 * Nothing here reads his position.
 */
import {
  attrId, compareStamps, createRng, getAttr, type OffFieldKind, type PlayerState, type SeasonState, type StaffState, type TeamId,
} from "@ff/contracts";
import type { LeaguePeople } from "../season/people.js";
import { CHARACTER, holdOnGms, measured, tolerancesOf } from "../draft/character.js";
import { clamp, normal } from "../staff/world.js";
import type { OffFieldMark, PersonalityMemory, SuspensionMemory } from "./memory.js";
import { OFF_FIELD } from "./rates.js";

const O = OFF_FIELD;
const logistic = (x: number): number => 1 / (1 + Math.exp(-x));
export const OFF_FIELD_STREAM = "franchise:personality:offField";
/** The kinds that come from his risk; TEAM_CONDUCT comes from his mood. */
export const RISK_KINDS = ["LEGAL_TROUBLE", "DRUG_POLICY", "GAMBLING"] as const;
export type RiskKind = (typeof RISK_KINDS)[number];

/** His hidden risk as the step rolls it: once, on his own stream. */
export function rollRisk(seed: string, id: string): number {
  const x = O.risk.mean + O.risk.sd * normal(createRng(seed, `${OFF_FIELD_STREAM}/risk`).fork(id));
  return Math.round(Math.min(99, Math.max(1, x)));
}

export const riskOf = (p: PlayerState): number => getAttr(p.attributes.values, attrId("offFieldRisk"), O.risk.mean);

/** How many times the league's rate his own is: averages one over the league's spread of risks. */
export const riskFactor = (risk: number): number => Math.exp(O.perPoint * (risk - O.risk.mean) - (O.perPoint * O.risk.sd) ** 2 / 2);

/** Older men are suspended more often under the drug policies. */
export function drugAgeFactor(age: number): number {
  const a = O.drugAge;
  return Math.exp(a.perYear * (Math.min(a.to, Math.max(a.from, age)) - a.age));
}

/** His chance of a mark of a kind in one week of the year's `weeks`. */
export function markChance(kind: RiskKind, x: { risk: number; age: number; weeks: number }): number {
  return Math.min(1, (O.rate[kind] / 1000 / x.weeks) * riskFactor(x.risk) * (kind === "DRUG_POLICY" ? drugAgeFactor(x.age) : 1));
}

/** The games a suspension of a kind costs, for a draw `u` of 0 to 1; undefined = indefinitely. */
export function gamesFor(kind: OffFieldKind, u: number): number | undefined {
  const table: readonly (readonly [number, number])[] = O.games[kind];
  const games = (table.find(([, share]) => u < share) ?? table[table.length - 1]!)[0];
  return games === 0 ? undefined : games;
}

/** A matter with the law: the games the league gives him for one this grave (0 to 1), or none. */
export function gamesForGrave(grave: number): number | undefined {
  return grave < O.suspendedFrom ? undefined : gamesFor("LEGAL_TROUBLE", (grave - O.suspendedFrom) / (1 - O.suspendedFrom));
}

/** How grave a mark is held to be: trouble with the law by its own gravity, the rest by kind. */
export const graveOf = (kind: OffFieldKind, grave: number): number => (kind === "LEGAL_TROUBLE" ? grave : O.grave[kind]);

/**
 * What a team takes a man's risk for: the typical man, the league's word of him, its own scouts' read and his marks, each by how
 * sure it is. `z` are the two reads' own draws; `heard` and `scouts` their errors (1 SD).
 */
export function readRisk(x: { risk: number; marks: readonly OffFieldMark[]; season: number; heard: number; scouts: number; z: readonly [number, number] }): number {
  let e = { w: 1 / O.risk.sd ** 2, wx: O.risk.mean / O.risk.sd ** 2 };
  e = measured(measured(e, x.risk + x.heard * x.z[0], x.heard), x.risk + x.scouts * x.z[1], x.scouts);
  for (const m of x.marks) e = measured(e, O.read.from + O.read.grave * m.grave, O.read.sd * (1 + O.read.fades * Math.max(0, x.season - m.season)));
  return e.wx / e.w;
}

/** The two draws behind a team's read of a man's risk: the league's word of him (one for his career), and its own scouts' (one a season). */
export const riskDraws = (seed: string, season: number, team: string, id: string): [number, number] => [
  normal(createRng(seed, `${OFF_FIELD_STREAM}/heard/${id}`)), normal(createRng(seed, `${OFF_FIELD_STREAM}/scouts/${season}/${team}/${id}`)),
];

/** The middle GM's line for it, moved by this GM's tolerance as his other lines are (`CHARACTER.tolerance`). */
export const offFieldLine = (tolerance: number): number => O.line + CHARACTER.tolerance.reach * (tolerance - 50) / 50;

/** The chance his GM lets him go over trouble with the law. `risk` the team's read of his (0 to 100), `importance` 0 to 1, `tolerance` 0 to 100, `before` his marks before this one. */
export function letGoChance(x: { grave: number; risk: number; importance: number; tolerance: number; before: number }): number {
  const A = O.answer;
  return logistic(A.base + A.grave * x.grave + A.before * x.before + A.risk * (x.risk - O.risk.mean) / 50 - A.importance * x.importance
    - A.tolerance * (x.tolerance - 50) / 50);
}

/** The chance a week that his own team suspends him, for how he carries his unhappiness. `lost`: his team is out of the race. */
export function conductChance(x: { mood: number; volatility: number; lost: boolean }): number {
  const C = O.conduct;
  return x.mood >= C.line ? 0 : logistic(C.base + C.mood * (C.line - x.mood) / 100 + C.volatility * (x.volatility - 50) / 50 + (x.lost ? C.lost : 0));
}

// ---- The GM's tolerance ------------------------------------------------------------------------------

/** The open key a GM holds his tolerance for off-field trouble under. */
export const OFF_FIELD_TOLERANCE_KEY = "toleranceOffField";

/** His tolerance for off-field trouble, 0 to 100: the one he holds, else a draw of its own about his other tolerances' middle (`CHARACTER.tolerance`). */
export function offFieldTolerance(gm: Pick<StaffState, "id" | "attributes"> | undefined, seed: string): number {
  if (gm === undefined) return 50;
  const held = gm.attributes[OFF_FIELD_TOLERANCE_KEY];
  if (held !== undefined) return held;
  const others = Object.values(tolerancesOf(gm, seed));
  const level = others.reduce((s, x) => s + x, 0) / others.length;
  return Math.round(clamp(level + CHARACTER.tolerance.spread * normal(createRng(seed, `${OFF_FIELD_STREAM}/tolerance`).fork(String(gm.id))), 0, 100));
}

/** The people with every seated GM holding that tolerance for good, as `holdCharacterTolerances` has him hold the others. */
export const holdOffFieldTolerances = (people: LeaguePeople, seed: string): LeaguePeople =>
  holdOnGms(people, (gm) => (gm.attributes[OFF_FIELD_TOLERANCE_KEY] !== undefined ? undefined : { [OFF_FIELD_TOLERANCE_KEY]: offFieldTolerance(gm, seed) }));

// ---- Suspensions -------------------------------------------------------------------------------------

/**
 * The games a suspended man has served since his games started counting this season: his team's played since that day,
 * playoffs among them; for a man with no team, one for each week of the regular season.
 */
export function gamesServed(s: SuspensionMemory, team: TeamId | undefined, state: SeasonState): number {
  const from = s.from;
  if (from === undefined) return 0;
  const games = new Map([...state.schedule.games, ...(state.bracket?.games ?? [])].map((g) => [String(g.gameId), g]));
  const weeks = new Set<number>();
  let n = 0;
  for (const r of state.results) {
    const g = games.get(String(r.gameId));
    if (g === undefined || g.kind === "PRESEASON" || compareStamps(g.at, from) <= 0) continue;
    if (team === undefined) { if (g.kind === "REGULAR") weeks.add(g.at.week); } else if (g.home === team || g.away === team) n++;
  }
  return team === undefined ? weeks.size : n;
}

/** Is he serving a suspension today: his games counting (from cut-down day), and some still to serve? */
export function isSuspended(memory: PersonalityMemory | undefined, id: string, team: TeamId | undefined, state: SeasonState): boolean {
  const s = memory?.suspended?.[id];
  return s?.from !== undefined && gamesServed(s, team, state) < s.owes;
}

const NOBODY: ReadonlySet<string> = new Set();
/** The men serving a suspension today, by id (most days: nobody): away from practice, and nobody signs or activates them. */
export function servingMen(people: Pick<LeaguePeople, "players" | "playerMemory">, state: SeasonState): ReadonlySet<string> {
  const memory = people.playerMemory?.personality;
  const suspended = memory?.suspended;
  if (suspended === undefined) return NOBODY;
  return new Set(people.players.filter((p) => suspended[String(p.bio.id)] !== undefined && isSuspended(memory, String(p.bio.id), p.teamId, state)).map((p) => String(p.bio.id)));
}

/** His marks as the league remembers them (most men: none). */
export const marksOf = (memory: PersonalityMemory | undefined, id: string): readonly OffFieldMark[] => memory?.marks?.[id] ?? [];

/** What the public holds against a man, 0 to 1: his marks' gravity, each keeping `keep` of itself for every season since. */
export function publicImage(marks: readonly OffFieldMark[], season: number, keep: number): number {
  return Math.min(1, marks.reduce((x, m) => x + m.grave * keep ** Math.max(0, season - m.season), 0));
}
