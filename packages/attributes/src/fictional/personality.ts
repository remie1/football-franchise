/**
 * A PLAYER'S PERSONALITY SHEET (ADR-102 §3, §4.1; Spec #14 §2).
 *
 * Rolled for every made-up player, every draft prospect and every stand-in (whose roll the importer's
 * `standin-personality` step then leans by his public football record, ADR-102 §4.2). Each part is drawn
 * on its own fork of the player's stream, so no rating, name, draft line or growth draw moves: a fork reads
 * only the seed and the label path and takes no draw from its parent (contracts `rng.ts`).
 *
 * - The three ratings (contracts P1: football identity, body control, leadership): each a normal draw,
 *   mean 60, 40 and 40, standard deviation 18, clamped 1 to 99, independent of each other, of his talent and
 *   of his position (`personalityRatings`, called by `rateAttributes` after its loop).
 * - Needs: the 21 weights of Spec #14 §2, each near 1; three of them are his top needs, drawn by base shares
 *   (winning, money and playing time most common; spite and reunion rarest), at 1.5 to 2; one or two are near
 *   0, needs he does not care about (`rollSheet`).
 * - Type: the coaches' shares (`PERSONALITY_TYPE_SHARES`, a twin of franchise's `PERSONALITY_SHARES`), so the
 *   style match has the same spread on both sides.
 *
 * Every number here is CHOSEN (ADR-102 §4.1), not fitted. No position rule anywhere (Spec #14 §1.1; the
 * owner, 2026-11-06). Franchise reads the sheet only with its personality switch on (ADR-102 §10 step 2).
 */
import {
  clampRating, type AttributeMap, type NeedId, type PersonalitySheet, type PersonalityType, type Rng,
} from "@ff/contracts";

/** ADR-102 §4.1: each rating's mean and spread (CHOSEN). */
export const PERSONALITY_RATINGS = {
  footballIdentity: { mean: 60, sd: 18 },
  bodyControl: { mean: 40, sd: 18 },
  leadership: { mean: 40, sd: 18 },
} as const satisfies Record<string, { mean: number; sd: number }>;

/** The three ratings' ids, in the registry's order (contracts P1, version 6). */
export const PERSONALITY_RATING_IDS: readonly (keyof typeof PERSONALITY_RATINGS)[] = ["footballIdentity", "bodyControl", "leadership"];

/** Every need of Spec #14 §2, in the contracts' order. */
export const NEED_IDS: readonly NeedId[] = [
  "winning", "playingTime", "production", "schemeFit", "money", "market",
  "loyalty", "coachingStyle", "roleClarity", "lockerRoom", "geography",
  "championshipWindow", "coStars", "orgCompetence", "influence",
  "businessMarket", "reunion", "facilities", "contractStructure",
  "positionalCompetition", "spite",
];

/**
 * How often each need is one of a man's top three (relative shares, CHOSEN, ADR-102 §4.1): winning, money
 * and playing time most common; influence rare (Spec #14 §2: "rare, high-weight for stars"); spite and
 * reunion rarest.
 */
export const TOP_NEED_SHARES: Readonly<Record<NeedId, number>> = {
  winning: 12, money: 12, playingTime: 12,
  production: 7, roleClarity: 6, championshipWindow: 6, loyalty: 6,
  schemeFit: 5, coachingStyle: 5, lockerRoom: 5, contractStructure: 5,
  market: 4, geography: 4, orgCompetence: 4,
  coStars: 3, businessMarket: 3, positionalCompetition: 3,
  influence: 2, facilities: 2,
  reunion: 1, spite: 1,
};

/** The sizes of a sheet's needs (CHOSEN, ADR-102 §4.1). */
export const NEED_ROLL = {
  /** Every weight starts here, plus this spread (one SD), kept inside `nearOne`. */
  base: 1, spread: 0.12, nearOne: [0.75, 1.25],
  /** His top needs: this many, each uniform between the two. */
  top: 3, topRange: [1.5, 2],
  /** Needs he does not care about: one or two (even odds), each uniform between the two. */
  careless: [1, 2], carelessRange: [0, 0.25],
  /** Weights are stored to two places. */
  places: 2,
} as const;

/** A twin of franchise's `PERSONALITY_SHARES` (staff `tables.ts`): the coaches' type shares. A test holds the two equal. */
export const PERSONALITY_TYPE_SHARES: readonly (readonly [PersonalityType, number])[] = [
  ["demanding", 0.25], ["playersCoach", 0.25], ["cerebral", 0.2], ["fiery", 0.15], ["quiet", 0.15],
];

/** Standard normal draw (Box-Muller), the generator's own (`generate.ts` `gauss`), kept here so the two modules need not import each other. */
function normal(rng: Rng): number {
  const u = 1 - rng.next();
  const v = rng.next();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

const round = (x: number): number => Number(x.toFixed(NEED_ROLL.places));
const between = (rng: Rng, [lo, hi]: readonly [number, number]): number => lo + (hi - lo) * rng.next();

/** One pick from `items` by their shares. */
function pick<T>(rng: Rng, items: readonly (readonly [T, number])[]): T {
  const total = items.reduce((s, [, w]) => s + w, 0);
  let x = rng.next() * total;
  for (const [item, w] of items) {
    x -= w;
    if (x < 0) return item;
  }
  return items[items.length - 1]![0];
}

/**
 * ADR-102 §4.1: football identity, body control and leadership, on the `personality` fork of his stream.
 * `rateAttributes` adds them after its loop, so every other rating is drawn exactly as before they existed.
 */
export function personalityRatings(rng: Rng): AttributeMap {
  const own = rng.fork("personality");
  const out: AttributeMap = {};
  for (const id of PERSONALITY_RATING_IDS) {
    const { mean, sd } = PERSONALITY_RATINGS[id];
    out[id] = Math.max(1, clampRating(mean + sd * normal(own)));
  }
  return out;
}

/**
 * ADR-102 §4.1: his needs and his type, on the `sheet` fork of his stream (`rng` is the stream his ratings
 * come from). Every need is listed, in `NEED_IDS` order.
 */
export function rollSheet(rng: Rng): PersonalitySheet {
  const own = rng.fork("sheet");
  const needs: Partial<Record<NeedId, number>> = {};
  for (const id of NEED_IDS) {
    const [lo, hi] = NEED_ROLL.nearOne;
    needs[id] = Math.min(hi, Math.max(lo, NEED_ROLL.base + NEED_ROLL.spread * normal(own)));
  }
  // His top needs, by base shares, none twice.
  let open = NEED_IDS.map((id) => [id, TOP_NEED_SHARES[id]] as const);
  const top: NeedId[] = [];
  for (let k = 0; k < NEED_ROLL.top; k++) {
    const id = pick(own, open);
    top.push(id);
    needs[id] = between(own, NEED_ROLL.topRange);
    open = open.filter(([n]) => n !== id);
  }
  // One or two he does not care about, evenly among the rest.
  const careless = own.next() < 0.5 ? NEED_ROLL.careless[0] : NEED_ROLL.careless[1];
  let rest = NEED_IDS.filter((id) => !top.includes(id));
  for (let k = 0; k < careless; k++) {
    const id = rest[Math.min(rest.length - 1, Math.floor(own.next() * rest.length))]!;
    needs[id] = between(own, NEED_ROLL.carelessRange);
    rest = rest.filter((n) => n !== id);
  }
  for (const id of NEED_IDS) needs[id] = round(needs[id]!);
  return { needs, type: pick(own, PERSONALITY_TYPE_SHARES) };
}
