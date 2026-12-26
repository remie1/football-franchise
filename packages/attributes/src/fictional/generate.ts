/**
 * THE FICTIONAL LEAGUE GENERATOR (ADR-079; attributes.md §5 `importer/fictional/`).
 *
 * Takes the league's teams (ids, cities, names: franchise's `buildLeague`) and returns a
 * `RatedLeague`: every team filled with a 53-man roster of made-up players, every player with
 * every active rating on the absolute scale, and a depth chart with the best player first.
 *
 * How a player is made:
 *   1. a hidden talent number, drawn around his team's strength and his roster slot (a team's
 *      first quarterback is drafted to start, its third is not);
 *   2. measurements from his position's body and his athleticism (talent shows partly);
 *   3. physical ratings from the measurements (`derive.ts`), skill ratings from his position's
 *      tiers (`profiles.ts`), universal ratings for everyone;
 *   4. the team's players at a position are ranked by their overall for that position, and that
 *      ranking is the depth chart. A slot-two player can out-rate the starter he was drawn
 *      behind; then he starts.
 *
 * Everything comes from the seed. Each player draws from his own fork (`team/position/slot`),
 * so changing one position's count never reshuffles another position's players.
 *
 * With `development` on (ADR-087), each player also gets his growth rate, career snaps, body and
 * patience (`development.ts`), from another fork of his own (`development/<player id>`); with the
 * `aging` option at `"ability"` too, his fade shifts (§12.2.3), on that fork's `"aging"` fork.
 *
 * Ages (ADR-087 §12.5 and §12.2.6, AB4). Today a man is 21 plus a draw (`ageSpread`), two years more
 * at K, P and LS, and the men his draw leaves at 22 or under come into the league this season. With
 * growth on and `aging` at `"ability"`, no position is read: the specialists' two years are dropped,
 * the older men keep today's spread, and the rookies-to-be (that same draw at 22 or under) take the
 * league's own rookie age (`drawRookieAge` by `ROOKIE_AGE_ON_53`, the ages of rookies already on a 53;
 * the orchestrator's ruling on §12.5) on the `"age"` fork of their development stream, with no
 * credited seasons yet.
 */
import {
  ATTRIBUTE_REGISTRY_V1, clampRating, createRng, playerId, positionOverall,
  type AttributeMap, type PlayerId, type PlayerState, type Position, type RatedLeague, type Rng, type Team,
} from "@ff/contracts";
import { physicalRatings, type Measurements } from "./derive.js";
import { drawRookieAge, ROOKIE_AGE_ON_53, withDevelopment, type AgingOption } from "./development.js";
import { drawName } from "./names.js";
import { PERSONALITY_RATING_IDS, personalityRatings, rollSheet } from "./personality.js";
import { PHYSICAL, POCKET_FEEL, PROFILES, TIERS, isDrawnAtCore, UNIVERSAL, type Tier } from "./profiles.js";
import { BODY, POSITION_ORDER, ROSTER_SHAPE, type Dist } from "./shape.js";

/**
 * Spread of team strength, in units of player talent (ADR-079 Q2), tuned in R5 (ADR-079 §R5):
 * at 0.15 a season's spread of wins matches the NFL's (3.02 over 20 seasons vs 3.05 in
 * 2021-24). Most of the difference between teams comes from the luck of each squad's player
 * draws (0 alone gives 2.83); this only adds the rest.
 */
export const DEFAULT_TEAM_STRENGTH_SD = 0.15;

/** Where a roster slot's talent is centred: starters are drafted to start. */
export const SLOT_TALENT: readonly number[] = [0.6, -0.2, -0.6];

export interface GenerateLeagueInput {
  readonly seed: string;
  /** The season the rosters are for; sets draft years. */
  readonly season: number;
  /** The league's teams. Their roster and depth chart are replaced; everything else is kept. */
  readonly teams: readonly Team[];
  readonly teamStrengthSd?: number;
  /**
   * ADR-087: give each player his development record (P1) and patience (P6), drawn from his own
   * stream (`development.ts`). Off by default; off, the league is exactly what it was before.
   */
  readonly development?: boolean;
  /**
   * ADR-087 §12.1: how the players age. `"ability"` gives each player his fade shifts (P7,
   * `development.ts` `drawFadeShift`) on a fork of his development stream, and §12.5's ages (AB4: no
   * specialists' two years, the rookies-to-be by the league's own rookie ages, `ROOKIE_AGE_ON_53`); `"position"`, the
   * default, gives none, and the league is exactly what it was before the option. Acts only with
   * `development` on.
   */
  readonly aging?: AgingOption;
}

/**
 * A made-up man's age with `aging` at `"ability"` (§12.5, §12.2.6), reading no position: `age` on his
 * bio, `draftAge` for his draft line (`draftFor`'s seasons in the league) and whether he is a rookie.
 * A man the draw leaves at 22 or under comes in this season, as today (`draftFor`: drafted this
 * season, or undrafted with none played), and takes the league's own rookie age (`ROOKIE_AGE_ON_53`:
 * the ages of rookies already on a 53, since every rookie-to-be starts on one), from `rng`, his own
 * `"age"` stream; an older man keeps the draw.
 */
function abilityAge(p: Pick<Drawn, "talentZ" | "unlistedAge">, rng: Rng): { age: number; draftAge: number; rookie: boolean } {
  const rookie = p.unlistedAge <= ENTRY_AGE;
  return { age: rookie ? drawRookieAge(rng, p.talentZ, ROOKIE_AGE_ON_53) : p.unlistedAge, draftAge: p.unlistedAge, rookie };
}

/** What `RatedLeague.provenance` holds for a generated league. */
export interface FictionalProvenance {
  readonly generator: "fictional/1";
  readonly seed: string;
  readonly season: number;
  readonly teamStrengthSd: number;
  /** Each team's hidden strength, in talent units. Read by the spread check (R5), never by the sim. */
  readonly teamStrength: Readonly<Record<string, number>>;
  /** Each player's measurements, keyed by player id: what a scout's stopwatch would say. */
  readonly measurements: Readonly<Record<string, Measurements>>;
}

/** Standard normal draw (Box-Muller). */
export function gauss(rng: Rng): number {
  const u = 1 - rng.next();
  const v = rng.next();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

const draw = (dist: Dist, z: number): number => dist.mean + dist.sd * z;
/** `load` of `shared` plus the rest fresh, so the result is still a standard normal. */
const blend = (rng: Rng, load: number, shared: number): number =>
  load * shared + Math.sqrt(1 - load * load) * gauss(rng);

function tierRating(rng: Rng, tier: Tier, talent: number): number {
  return clampRating(tier.mean + tier.sd * blend(rng, tier.load, talent));
}

export function measure(rng: Rng, position: Position, talent: number): Measurements {
  const body = BODY[position];
  const athleticism = blend(rng, 0.5, talent);
  const round = (x: number, step: number) => Math.round(x / step) * step;
  return {
    heightIn: Math.round(draw(body.heightIn, gauss(rng))),
    weightLb: Math.round(draw(body.weightLb, gauss(rng))),
    forty: Number(draw(body.forty, -blend(rng, 0.8, athleticism)).toFixed(2)),
    bench: Math.max(0, Math.round(draw(body.bench, blend(rng, 0.4, talent)))),
    vertical: round(draw(body.vertical, blend(rng, 0.7, athleticism)), 0.5),
    cone: Number(draw(body.cone, -blend(rng, 0.7, athleticism)).toFixed(2)),
  };
}

const ACTIVE: readonly string[] = Object.values(ATTRIBUTE_REGISTRY_V1.attributes)
  .filter((a) => a.status === "active")
  .map((a) => String(a.id));

/**
 * Pocket Feel (ADR-089 P19, card 1 "From talent"): one rule at every position, on its own fork so the
 * loop in `rateAttributes` draws exactly what it drew before the rating existed. A fork reads only the
 * seed and the label path and takes no draw from its parent (contracts `rng.ts`).
 */
export function pocketFeelRating(rng: Rng, talent: number): number {
  return tierRating(rng.fork(POCKET_FEEL.id), POCKET_FEEL.tier, talent);
}

/** Ratings `rateAttributes`' loop leaves for their own forks, after it (Pocket Feel, ADR-102's three). */
const AFTER_THE_LOOP: ReadonlySet<string> = new Set<string>([POCKET_FEEL.id, ...PERSONALITY_RATING_IDS]);

/** ADR-105 §11: hidden, and rolled by franchise's off-field step for every man alike, so no generator or importer gives it. */
const NOT_ROLLED: ReadonlySet<string> = new Set<string>(["offFieldRisk"]);

/** Every active rating for one player at one position. */
export function rateAttributes(rng: Rng, position: Position, talent: number, m: Measurements): AttributeMap {
  const profile = PROFILES[position];
  const physical = physicalRatings(m, () => gauss(rng));
  const out: AttributeMap = {};
  for (const id of ACTIVE) {
    if (AFTER_THE_LOOP.has(id) || NOT_ROLLED.has(id)) continue; // their own values, after the loop, or none
    if ((PHYSICAL as readonly string[]).includes(id)) out[id] = physical[id]!;
    else if (id in UNIVERSAL) out[id] = tierRating(rng, UNIVERSAL[id]!, talent);
    else if (isDrawnAtCore(position, id)) out[id] = tierRating(rng, TIERS.core, talent);
    else if (profile.secondary.includes(id)) out[id] = tierRating(rng, TIERS.secondary, talent);
    else out[id] = tierRating(rng, TIERS.rest, talent);
  }
  out[POCKET_FEEL.id] = pocketFeelRating(rng, talent);
  // ADR-102 P1: football identity, body control and leadership, on their own fork (`personality.ts`).
  Object.assign(out, personalityRatings(rng));
  return out;
}

/**
 * How good a player is AT A POSITION: his core ratings, plus the physical ones the position
 * leans on. Used for the depth chart (ADR-079 Q5). Not a rating the sim reads. Contracts'
 * `positionOverall` since ADR-087 P5, so franchise sorts by the same number.
 */
export const overallAt = (position: Position, ratings: AttributeMap): number => positionOverall(position, ratings);

/**
 * The age at which `draftFor` dates a man's draft line this season: one older came in `age − 22`
 * seasons ago. So a man of 22 or under is a rookie, drafted this season or undrafted with none played.
 */
const ENTRY_AGE = 22;

/**
 * The made-up league's age draw: 21 plus this many years (the generator's own spread, half-normal).
 * Today's rule adds two at K, P and LS; with `aging` at `"ability"` none is added (§12.2.6).
 */
const ageSpread = (rng: Rng): number => Math.floor(Math.abs(gauss(rng)) * 4.5);

function draftFor(rng: Rng, talent: number, age: number, season: number): PlayerState["bio"]["draft"] {
  const z = talent + 0.5 * gauss(rng);
  const cuts = [1.5, 1.0, 0.6, 0.25, -0.1, -0.45, -0.8];
  const round = cuts.findIndex((c) => z > c) + 1;
  if (round === 0) return "UDFA";
  return { year: season - Math.max(0, age - ENTRY_AGE), round, pick: (round - 1) * 32 + rng.int(1, 32) };
}

interface Drawn {
  readonly talent: number;
  /** His talent's own standard score (the draw his talent is made from), §12.5's z_talent. */
  readonly talentZ: number;
  readonly measurements: Measurements;
  readonly ratings: AttributeMap;
  /** Today's age (the specialists' two years in it). */
  readonly age: number;
  /** The age draw with no position read: 21 plus `ageSpread` (aging "ability"; §12.2.6). */
  readonly unlistedAge: number;
  readonly rng: Rng;
  /** The roster slot he was drawn for (0 = drafted to start), for his career snaps (ADR-087). */
  readonly slot: number;
}

export function generateLeagueRosters(input: GenerateLeagueInput): RatedLeague {
  const sd = input.teamStrengthSd ?? DEFAULT_TEAM_STRENGTH_SD;
  const root = createRng(input.seed, "attributes:fictional");
  // ADR-087 §12.5 (AB4): the ages with no position read, with growth on only.
  const ability = input.development === true && input.aging === "ability";
  const usedNames = new Set<string>();
  const teamStrength: Record<string, number> = {};
  const measurements: Record<string, Measurements> = {};
  const players: PlayerState[] = [];
  const teams: Team[] = [];

  for (const team of input.teams) {
    const key = String(team.id);
    const strength = sd * gauss(root.fork(`strength/${key}`));
    teamStrength[key] = strength;
    const roster: PlayerId[] = [];
    const depthChart: Partial<Record<Position, PlayerId[]>> = {};

    for (const position of POSITION_ORDER) {
      const drawn: Drawn[] = [];
      for (let slot = 0; slot < ROSTER_SHAPE[position]; slot++) {
        const rng = root.fork(`${key}/${position}/${slot}`);
        const talentZ = gauss(rng);
        const talent = strength + (SLOT_TALENT[slot] ?? SLOT_TALENT[SLOT_TALENT.length - 1]!) + talentZ;
        const m = measure(rng, position, talent);
        const specialist = position === "K" || position === "P" || position === "LS";
        const spread = ageSpread(rng);
        const age = Math.min(36, 21 + (specialist ? 2 : 0) + spread);
        const unlistedAge = Math.min(36, 21 + spread);
        drawn.push({ talent, talentZ, measurements: m, ratings: rateAttributes(rng, position, talent, m), age, unlistedAge, rng, slot });
      }
      // The depth chart: best overall first. Ties keep slot order (sort is stable).
      drawn.sort((a, b) => overallAt(position, b.ratings) - overallAt(position, a.ratings));
      depthChart[position] = [];
      drawn.forEach((p, depth) => {
        const id = playerId(`p:${key}:${position}${depth}`);
        measurements[String(id)] = p.measurements;
        roster.push(id);
        depthChart[position]!.push(id);
        const age = ability ? abilityAge(p, root.fork(`development/${String(id)}`).fork("age")) : { age: p.age, draftAge: p.age, rookie: false };
        const player: PlayerState = {
          bio: {
            id,
            displayName: drawName(p.rng, usedNames),
            position,
            age: age.age,
            heightIn: p.measurements.heightIn,
            weightLb: p.measurements.weightLb,
            draft: draftFor(p.rng, p.talent, age.draftAge, input.season),
            // A rookie starts with no credited seasons, whatever his age (ADR-085 K5, as the draft signs one).
            ...(age.rookie ? { creditedSeasons: 0 } : {}),
          },
          attributes: { kind: "true", values: p.ratings, traits: new Set<string>() },
          condition: { stamina: 100, morale: 0 },
          // ADR-102 §4.1: his needs and type, on the sheet fork of his stream (`personality.ts`).
          personality: rollSheet(p.rng),
          teamId: team.id,
        };
        // ADR-087: a fork of its own, which takes no draw from his other streams, so nothing above moves.
        players.push(input.development
          ? withDevelopment(player, root.fork(`development/${String(id)}`), {
            measurements: p.measurements, career: { slot: p.slot, season: input.season },
            ...(input.aging === "ability" ? { aging: "ability" as const } : {}),
          })
          : player);
      });
    }
    teams.push({ ...team, roster, depthChart });
  }

  const provenance: FictionalProvenance = {
    generator: "fictional/1",
    seed: input.seed,
    season: input.season,
    teamStrengthSd: sd,
    teamStrength,
    measurements,
  };
  return { teams, players, provenance, coverage: null };
}
