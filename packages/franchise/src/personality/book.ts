/**
 * ADR-102 step 3: what the contracts book says about each man in a week, for the personality's day steps (the
 * weekly mood step, `steps.ts`, and ADR-105's camp stances, `stances.ts`). Moved here from `steps.ts` unchanged
 * when the stances came (ADR-105 build step 2).
 */
import { positionOverall, type PlayerContract, type PlayerState } from "@ff/contracts";
import type { LeaguePeople } from "../season/people.js";
import { decisionSeason } from "../cap/ahead.js";
import { apyOf } from "../cap/value.js";
import { ROOM } from "./rates.js";

/** Places 0 (least) to 1 (most) of each id by value, equal values sharing their mean place; 0.5 alone. */
function places(entries: readonly { id: string; value: number }[]): Map<string, number> {
  const sorted = [...entries].sort((a, b) => a.value - b.value || a.id.localeCompare(b.id));
  const out = new Map<string, number>();
  const n = sorted.length;
  for (let i = 0; i < n;) {
    let j = i;
    while (j + 1 < n && sorted[j + 1]!.value === sorted[i]!.value) j++;
    const place = n <= 1 ? 0.5 : (i + j) / 2 / (n - 1);
    for (let k = i; k <= j; k++) out.set(sorted[k]!.id, place);
    i = j + 1;
  }
  return out;
}

/** Each man's place, 0 to 1, in his position's talent among `men`, by player id. `rate`: his rating (default his overall at his position). */
export function talentPlaces(
  men: readonly PlayerState[], rate: (p: PlayerState) => number = (p) => positionOverall(p.bio.position, p.attributes.values),
): Map<string, number> {
  const by = new Map<string, { id: string; value: number }[]>();
  for (const p of men) {
    const pos = p.bio.position;
    (by.get(pos) ?? by.set(pos, []).get(pos)!).push({ id: String(p.bio.id), value: rate(p) });
  }
  return new Map([...by.values()].flatMap((rows) => [...places(rows)]));
}

/** What the contracts book says this week (absent: the walk keeps none). */
export interface Book {
  /** Each man's live deal with his team this league year. */
  deal: Map<string, PlayerContract>;
  /** Each man's first league year with his team (his earliest deal with it). */
  since: Map<string, number>;
  /** The teams that released or traded each man. */
  letGo: Map<string, Set<string>>;
  /** Each man's place in his position's pay, and in its talent, among the men with live deals. */
  payPlace: Map<string, number>;
  talentPlace: Map<string, number>;
  /** Each team's best paid. */
  topPaid: Set<string>;
}

export function readBook(people: LeaguePeople, players: ReadonlyMap<string, PlayerState>, season: number): Book | undefined {
  const contracts = people.contracts;
  if (contracts === undefined || contracts.length === 0) return undefined;
  const deal = new Map<string, PlayerContract>();
  const since = new Map<string, number>();
  const letGo = new Map<string, Set<string>>();
  for (const c of contracts) {
    const id = String(c.player);
    const p = players.get(id);
    if (c.ended !== undefined && (c.ended.reason === "RELEASED" || c.ended.reason === "TRADED")) {
      (letGo.get(id) ?? letGo.set(id, new Set()).get(id)!).add(String(c.team));
    }
    if (!p || p.teamId === undefined || String(c.team) !== String(p.teamId)) continue;
    const first = decisionSeason(c.signedAt);
    since.set(id, Math.min(since.get(id) ?? first, first));
    if (c.ended === undefined && c.years.some((y) => y.season === season && y.voidYear !== true)) deal.set(id, c);
  }
  const pay = new Map<string, { id: string; value: number }[]>();
  const talent = new Map<string, { id: string; value: number }[]>();
  const byTeam = new Map<string, { id: string; apy: number }[]>();
  for (const [id, c] of deal) {
    const p = players.get(id)!;
    const pos = p.bio.position;
    const apy = apyOf(c);
    (pay.get(pos) ?? pay.set(pos, []).get(pos)!).push({ id, value: apy });
    (talent.get(pos) ?? talent.set(pos, []).get(pos)!).push({ id, value: positionOverall(pos, p.attributes.values) });
    (byTeam.get(String(c.team)) ?? byTeam.set(String(c.team), []).get(String(c.team))!).push({ id, apy });
  }
  const payPlace = new Map<string, number>();
  const talentPlace = new Map<string, number>();
  for (const rows of pay.values()) for (const [id, x] of places(rows)) payPlace.set(id, x);
  for (const rows of talent.values()) for (const [id, x] of places(rows)) talentPlace.set(id, x);
  const topPaid = new Set<string>();
  for (const rows of byTeam.values()) {
    rows.sort((a, b) => b.apy - a.apy || a.id.localeCompare(b.id));
    for (const r of rows.slice(0, ROOM.standing.topPaid)) topPaid.add(r.id);
  }
  return { deal, since, letGo, payPlace, talentPlace, topPaid };
}
