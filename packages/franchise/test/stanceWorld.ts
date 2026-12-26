/**
 * The camp stances' test worlds (ADR-105 §4, §4.1), shared by `personality.stances.test.ts` (camp) and
 * `personality.seasonHoldouts.test.ts` (into the season): a small camp of one team's receivers, with a second team
 * for a trade, for the step on a day; and the players' test league (`playersWorld.ts`) with contracts and stars
 * who will hold out, for the season's walk.
 */
import {
  ATTRIBUTE_REGISTRY_V1, DEFAULT_LEAGUE_RULES, playerId, staffId,
  type AttributeMap, type CalendarStamp, type FranchiseEvent, type PlayerContract, type PlayerState, type Position, type SeasonState, type StaffState, type Team,
} from "@ff/contracts";
import {
  buildLeague, capForecast, emptyPersonalityMemory, minimumSalary, stanceStep, tagContract, veteranContract,
  type LeaguePeople, type PersonalityMemory, type StanceMemory,
} from "../src/index.js";
import { emptyMemory } from "../src/players/types.js";
import { WANTED, type Rate } from "../src/draft/board.js";
import { SEASON as WALK_SEASON, league, resolve, startingPeople } from "./playersWorld.js";

export const RULES = DEFAULT_LEAGUE_RULES;
export const cap = capForecast("stance-cap");
export const SEASON = 2026;
export const at = (phase: CalendarStamp["phase"], week: number, day: number, season = SEASON): CalendarStamp => ({ season, phase, week, day });
export const REPORTING = at("TRAINING_CAMP", 1, 1);
export const CAMP_WEEK_1 = at("TRAINING_CAMP", 1, 7);
export const LAST_DAY = at("PRESEASON", 3, 7);
export const ctxAt = (day: CalendarStamp, seed = "stances") => ({ day, season: day.season, seed, rules: RULES, state: { standings: [] } as unknown as SeasonState, games: [] });

export const of = <T extends FranchiseEvent["type"]>(events: readonly FranchiseEvent[], type: T) => events.filter((e) => e.type === type) as Extract<FranchiseEvent, { type: T }>[];

// ─── A small camp: one team's receivers, a second team for a trade ─────────────────────────────────

const ACTIVE = Object.values(ATTRIBUTE_REGISTRY_V1.attributes).filter((d) => d.status === "active").map((d) => String(d.id));
export const [TA, TB] = buildLeague("stance-world").teams as [Team, Team];
export const SIGNED: CalendarStamp = { season: 2024, phase: "OFF_RESET_FA", week: 2, day: 1 };

/** A team's GM, whose career keeps its record last season. */
export const gmOf = (team: Team, wins: number, losses: number): StaffState => ({
  id: staffId(`GM-${String(team.id)}`), displayName: "GM", role: "GM", age: 50, attributes: {}, lineage: [], personalityType: "quiet", teamId: team.id,
  career: [{ level: "NFL", role: "GM", team: team.id, employer: team.displayName, firstSeason: SEASON - 3, seasons: [{ season: SEASON - 1, record: { wins, losses, ties: 0 } }] }],
});

export interface Man {
  id: string; ovr: number; age: number; cs: number; team?: Team;
  /** His deal: pay a year, its first season and length (to 2026 by default), its kind; "TAG" a franchise tag for 2026. */
  apy: number; from?: number; years?: number; kind?: "VETERAN" | "ROOKIE" | "TAG";
  volatility?: number; morale?: number; hurt?: boolean;
}
export function man(m: Man): PlayerState {
  const values: AttributeMap = Object.fromEntries(ACTIVE.map((a) => [a, m.ovr]));
  values["volatility"] = m.volatility ?? 50;
  return {
    bio: { id: playerId(m.id), displayName: m.id, position: "WR", age: m.age, heightIn: 74, weightLb: 200, draft: { year: SEASON - m.cs, round: 1, pick: 20 }, creditedSeasons: m.cs },
    attributes: { kind: "true", values, traits: new Set<string>() },
    condition: {
      stamina: 100, morale: m.morale ?? 0,
      ...(m.hurt ? { injury: { kind: "HAMSTRING", weeksRemaining: 6, playable: false, setting: "AWAY" as const, band: "LONG" as const, since: at("OFF_SUMMER", 5, 7) } } : {}),
    },
    personality: { needs: {}, type: "quiet" },
    teamId: (m.team ?? TA).id,
  };
}
export function dealOf(m: Man): PlayerContract {
  const team = (m.team ?? TA).id;
  if (m.kind === "TAG") {
    return tagContract({ player: playerId(m.id), team, season: SEASON, signedAt: at("OFF_EVAL", 3, 1, 2025), position: "WR", kind: "FRANCHISE_TAG", cap: cap(SEASON) });
  }
  const from = m.from ?? SEASON - 2;
  const years = m.years ?? SEASON - from + 1;
  const c = veteranContract({
    player: playerId(m.id), team, season: from, signedAt: { ...SIGNED, season: from - 1 }, apy: m.apy, years, bonusShare: 0.2, guaranteedYears: 1,
    minimum: (i) => minimumSalary(from + i, Math.max(0, m.cs - (SEASON - from) + i), cap),
  });
  return m.kind === "ROOKIE" ? { ...c, kind: "ROOKIE" } : c;
}
/** The stars: the best receivers, paid far below the rest (who are paid $40M a year), in their deals' last year. */
export const STAR: Man = { id: "star", ovr: 90, age: 27, cs: 5, apy: 15_000_000, volatility: 100, morale: -100 };
export const ROOKIE: Man = { id: "rookie", ovr: 89, age: 25, cs: 3, apy: 1_100_000, kind: "ROOKIE", volatility: 100, morale: -100 };
export const YOUNG: Man = { id: "young", ovr: 89, age: 23, cs: 1, apy: 1_000_000, kind: "ROOKIE", from: SEASON - 1, years: 4, volatility: 100, morale: -100 };
export const TAGGED: Man = { id: "tagged", ovr: 88, age: 28, cs: 6, apy: 0, kind: "TAG", volatility: 100, morale: -100 };
export const HURT: Man = { id: "hurt", ovr: 90, age: 27, cs: 5, apy: 15_000_000, volatility: 100, morale: -100, hurt: true };
export const PAID: Man = { id: "paid", ovr: 87, age: 27, cs: 5, apy: 60_000_000, volatility: 100, morale: -100 };
const DEPTH: Man[] = Array.from({ length: 8 }, (_, i) => ({ id: `depth-${i}`, ovr: 50, age: 27, cs: 5, apy: 40_000_000 }));
const OTHER: Man[] = Array.from({ length: 4 }, (_, i) => ({ id: `other-${i}`, ovr: 50, age: 27, cs: 5, apy: 40_000_000, team: TB }));

export function camp(extra: Man[] = [], memory: PersonalityMemory = emptyPersonalityMemory()): LeaguePeople {
  const men = [STAR, ROOKIE, YOUNG, TAGGED, HURT, PAID, ...DEPTH, ...OTHER, ...extra];
  const players = men.map(man);
  const onTeam = (t: Team) => men.filter((m) => (m.team ?? TA).id === t.id).map((m) => playerId(m.id));
  return {
    teams: [TA, TB].map((t) => ({ ...t, roster: onTeam(t), depthChart: { WR: onTeam(t) } })),
    players, picks: [], classes: [], freeAgents: [], contracts: men.map(dealOf), deadMoney: [],
    playerMemory: { ...emptyMemory(), personality: memory },
  };
}
export const stance = (s: Partial<StanceMemory> & Pick<StanceMemory, "stance">): StanceMemory => ({
  team: String(TA.id), cause: "money", public: true, since: REPORTING, weeks: 0, fines: 0, ...s,
});
export const withStances = (stances: Record<string, StanceMemory>, extra?: Partial<PersonalityMemory>): PersonalityMemory =>
  ({ ...emptyPersonalityMemory(), holdouts: true, stances, ...extra });
export const day = (people: LeaguePeople, d: CalendarStamp, seed?: string, market?: boolean) => stanceStep(market === undefined ? {} : { market }).run(people, ctxAt(d, seed));
/** The same people with every mood level, so a day's change of mood reads whole. */
export const calm = (people: LeaguePeople): LeaguePeople => ({ ...people, players: people.players.map((p) => ({ ...p, condition: { ...p.condition, morale: 0 } })) });

// ─── One team's 53, and the star it would extend ──────────────────────────────────────────────────

export const ovrRate: Rate = (p) => p.attributes.values["ovr"] ?? 50;
/** One team of the 53's shape, every man paid by his rating, and a star receiver, its best, undrafted and still on his first deal, paid far less in the second of its three years. It won every game last season, so it is sure to talk (`tableChance`). */
export function team53(): LeaguePeople {
  const men: PlayerState[] = [];
  const contracts: PlayerContract[] = [];
  for (const pos of Object.keys(WANTED) as Position[]) {
    for (let i = 0; i < WANTED[pos]; i++) {
      const star = pos === "WR" && i === 0;
      const id = star ? "star" : `${pos}-${i}`;
      const ovr = star ? 82 : 66 - 2 * i;
      men.push({
        bio: { id: playerId(id), displayName: id, position: pos, age: star ? 25 : 27, heightIn: 74, weightLb: 230, draft: "UDFA", creditedSeasons: star ? 3 : 5 },
        attributes: { kind: "true", values: { ovr }, traits: new Set<string>() },
        condition: { stamina: 100, morale: 0 }, personality: { needs: {}, type: "quiet" }, teamId: TA.id,
      });
      const apy = star ? 2_000_000 : Math.max(minimumSalary(SEASON - 1, 5, cap), 20_000 * Math.max(0, ovr - 50) ** 2);
      contracts.push(veteranContract({
        player: playerId(id), team: TA.id, season: SEASON - 1, signedAt: { ...SIGNED, season: SEASON - 2 }, apy, years: 3, bonusShare: 0.2,
        guaranteedYears: 0, minimum: (k) => minimumSalary(SEASON - 1 + k, 5 + k, cap),
      }));
    }
  }
  return {
    teams: [{ ...TA, roster: men.map((p) => p.bio.id), depthChart: {} }], players: men, picks: [], classes: [], freeAgents: [], contracts, deadMoney: [],
    staff: [gmOf(TA, 17, 0)], playerMemory: { ...emptyMemory(), personality: emptyPersonalityMemory() },
  };
}

// ─── The season's walk ────────────────────────────────────────────────────────────────────────────

// The players' test league, every man on a three-year deal priced by his rating, and in each team its best man at
// three positions, much the best there, paid below the others there (veterans overpaid), two years from his deal's
// end (so camp's extensions, for men in their deals' last year, pass him by), unhappy and volatile. The players'
// steps run, so the depth charts are set each week. `starAge` makes every star that age: from 29 no team extends one
// (camp's extensions' age rule), so his holdout is settled by nothing before the season. `secondPay` is what each star's
// backup is paid a year: the more, the more a star stands to win by a stance.
export const walkRate: Rate = (p) => p.attributes.values["speed"] ?? 50;
const STARS = new Set<Position>(["QB", "TE", "DE"]);
const price = (ovr: number) => Math.round(4_000 * Math.max(0, ovr - 45) ** 2 / 1000) * 1000;
export function walkPeople(starAge?: number, secondPay = 16_000_000): LeaguePeople {
  const start = startingPeople();
  const contracts: PlayerContract[] = [];
  const stars = new Set<string>();
  const seconds = new Set<string>();
  for (const t of start.teams) for (const pos of STARS) { stars.add(String(t.depthChart[pos]![0])); seconds.add(String(t.depthChart[pos]![1])); }
  const players = start.players.map((p) => {
    if (p.teamId === undefined) return p;
    const id = String(p.bio.id);
    const star = stars.has(id);
    const cs = p.bio.creditedSeasons ?? 0;
    const apy = star ? 9_000_000 : seconds.has(id) ? secondPay : STARS.has(p.bio.position) ? 11_000_000 : Math.max(minimumSalary(WALK_SEASON, cs), price(walkRate(p)));
    contracts.push(veteranContract({
      // Signed long enough ago to stand up over it (`CAMP_STANCE.take.signed`).
      player: p.bio.id, team: p.teamId, season: WALK_SEASON - 3, signedAt: { ...SIGNED, season: WALK_SEASON - 4 }, apy, years: 5, bonusShare: 0.2,
      guaranteedYears: 1, minimum: (k) => minimumSalary(WALK_SEASON - 3 + k, Math.max(0, cs - 3 + k)),
    }));
    if (!star) return p;
    const values = Object.fromEntries(Object.entries(p.attributes.values).map(([k, v]) => [k, k === "volatility" ? 100 : (v ?? 0) + 12]));
    return {
      ...p, attributes: { ...p.attributes, values }, condition: { ...p.condition, morale: -100 },
      ...(starAge === undefined ? {} : { bio: { ...p.bio, age: starAge } }),
    };
  });
  return { ...start, players, contracts, deadMoney: [] };
}
export const walk = {
  league, season: WALK_SEASON, seed: league.seed, resolve, players: { development: true, injuries: true }, leagueYear: { rate: walkRate, cap }, through: "YEAR" as const,
};
export { WALK_SEASON };
