/**
 * ADR-105 §8 (build step 6): the GMs' character tolerances outside the draft, with `runSeason`'s `personality.tolerances`.
 *
 * ADR-102 §7 gave each GM a tolerance for each kind of trouble a player can bring (a temper, little effort, his own doctors,
 * a leader who splits a room), and had him weigh the draft's prospects by them (`../draft/character.ts`). With the switch on
 * he weighs every man of the league the same way, in everything that judges men by the view ahead (`AheadCharacter`,
 * `../cap/ahead.ts`): free agency, re-signing, extensions, cuts, claims, practice squads, the season's signings and trades.
 * It never touches a depth chart or a game.
 *
 *   within his lines    nothing changes
 *   past one            the man is marked down, `CHARACTER.mark` grade points a point past it, his own men too
 *   far past one        (`CHARACTER.off` points) he is off the GM's list: a man of another team, or of none, is one his team
 *                       signs, claims or trades for on no terms; his own man is not re-signed or extended
 *
 * How a GM knows a man: his own men, on his team now or last season (`knownMen`), as they are. Everyone else through fog,
 * as the draft's prospects are read: the typical man, what the league has heard of him (one lasting reputation, sharper with
 * his years in the league), his own scouts' read of him this league year (their director's `readAccuracy`), and what his
 * public stances say (`LEAGUE_CHARACTER.stances`): the league knows who held out, asked for a trade out loud or fought his
 * team over his rehab. Each is weighed by how sure it is, so a read seldom crosses a line on noise alone.
 *
 * Every draw is on a stream of its own, so nothing else moves with it. No position rule.
 */
import type { FranchiseEvent, PlayerState, StaffState, TeamId } from "@ff/contracts";
import { decisionSeason, gmOf, type AheadCharacter, type AheadContext } from "../cap/ahead.js";
import { knownMen, springSeasonOf } from "../cap/grades.js";
import {
  CHARACTER, CHARACTER_TRAITS, characterDraws, characterOf, gmLine, holdCharacterTolerances, measured, pastLines, priorEstimate, readAccuracyOf,
  scoutsError, tolerancesOf,
  type CharacterRead, type CharacterTrait, type Estimate, type Tolerances,
} from "../draft/character.js";
import { seasonsIn } from "../draft/cutdown.js";
import { emptyMemory } from "../players/types.js";
import type { DayStep } from "../season/people.js";
import { emptyPersonalityMemory, type PublicStance } from "./memory.js";
import { LEAGUE_CHARACTER } from "./rates.js";

export interface LeagueCharacterInput {
  /** The walk's own seed: a man's reputation is drawn once for his career, not once a season. */
  readonly seed: string;
  /** The season's seed: a GM who holds no tolerances yet draws the ones he will hold (`tolerancesOf`). */
  readonly seasonSeed: string;
}

/** The view ahead's character reader, with the reads behind it. */
export interface LeagueCharacter extends AheadCharacter {
  /** What `team` takes his five ratings for: the truth for a man it has or had last season, else its estimate. */
  read(team: TeamId, p: PlayerState, today: AheadContext): CharacterRead;
}

/** The league on a day as the reads need it; kept while none of it changes, with what has been read off it. */
interface Now {
  readonly season: number;
  readonly spring: number;
  readonly staff: readonly StaffState[] | undefined;
  readonly stances: Readonly<Record<string, readonly PublicStance[]>> | undefined;
  readonly gms: Map<string, { readonly tolerances: Tolerances; readonly sd: number }>;
  readonly men: WeakMap<PlayerState, Man>;
}

/** One man as he is, what the whole league can tell of him, and each team's verdict on him. */
interface Man {
  readonly truth: CharacterRead;
  heard?: Readonly<Record<CharacterTrait, Estimate>>;
  readonly by: Map<string, { readonly mark: number; readonly off: boolean }>;
}

const estimates = (of: (t: CharacterTrait) => number): CharacterRead => Object.fromEntries(CHARACTER_TRAITS.map((t) => [t, of(t)])) as Record<CharacterTrait, number>;

export function leagueCharacter(input: LeagueCharacterInput): LeagueCharacter {
  let now: Now | undefined;
  // One draw a man for his career, and one a team, man and league year.
  const reputations = new Map<string, CharacterRead>();
  let scouted = new Map<string, CharacterRead>();
  // The men each team had last season do not change once that season is over.
  const known = new Map<number, ReadonlyMap<string, ReadonlySet<string>>>();

  const nowOf = ({ at, people }: AheadContext): Now => {
    const season = decisionSeason(at);
    const spring = springSeasonOf(at, at.season);
    const stances = people.playerMemory?.personality?.publicStances;
    if (now?.season === season && now.spring === spring && now.staff === people.staff && now.stances === stances) return now;
    if (now?.season !== season) scouted = new Map();
    if (!known.has(spring)) known.set(spring, knownMen(people.contracts, spring));
    return (now = { season, spring, staff: people.staff, stances, gms: new Map(), men: new WeakMap() });
  };

  const gmHere = (n: Now, team: TeamId) => {
    const key = String(team);
    let g = n.gms.get(key);
    if (!g) n.gms.set(key, (g = { tolerances: tolerancesOf(gmOf(team, n.staff), input.seasonSeed), sd: scoutsError(readAccuracyOf(team, n.staff)) }));
    return g;
  };

  const manOf = (n: Now, p: PlayerState): Man => {
    let man = n.men.get(p);
    if (!man) n.men.set(p, (man = { truth: characterOf(p), by: new Map() }));
    return man;
  };

  /** What the whole league can tell of him: his reputation and his public stances. */
  const heardOf = (n: Now, p: PlayerState, truth: CharacterRead): Readonly<Record<CharacterTrait, Estimate>> => {
    const id = String(p.bio.id);
    let z = reputations.get(id);
    if (!z) reputations.set(id, (z = characterDraws(input.seed, `character/reputation/${id}`)));
    const sd = CHARACTER.read.public / Math.sqrt(1 + seasonsIn(p, n.season) / LEAGUE_CHARACTER.reputation.seasons);
    const out = {} as Record<CharacterTrait, Estimate>;
    for (const t of CHARACTER_TRAITS) out[t] = measured(priorEstimate(t), truth[t] + sd * z[t], sd);
    for (const { stance } of n.stances?.[id] ?? []) {
      const says = LEAGUE_CHARACTER.stances[stance];
      out[says.rating] = measured(out[says.rating], says.reads, says.sd);
    }
    return out;
  };

  const readBy = (n: Now, team: TeamId, p: PlayerState, man: Man): CharacterRead => {
    const id = String(p.bio.id);
    if (p.teamId === team || known.get(n.spring)?.get(String(team))?.has(id) === true) return man.truth;
    const heard = (man.heard ??= heardOf(n, p, man.truth));
    const key = `${String(team)}|${id}`;
    let z = scouted.get(key);
    if (!z) scouted.set(key, (z = characterDraws(input.seed, `character/scouts/${n.season}/${String(team)}/${id}`)));
    const { sd } = gmHere(n, team);
    return estimates((t) => {
      const e = measured(heard[t], man.truth[t] + sd * z[t], sd);
      return e.wx / e.w;
    });
  };

  const verdict = (team: TeamId, p: PlayerState, today: AheadContext) => {
    const n = nowOf(today);
    const man = manOf(n, p);
    const key = String(team);
    let v = man.by.get(key);
    if (!v) {
      const { tolerances } = gmHere(n, team);
      const { sum, most } = pastLines(readBy(n, team, p, man), (k) => gmLine(k, tolerances[k]));
      const off = most >= CHARACTER.off;
      man.by.set(key, (v = { mark: CHARACTER.mark * sum + (off && p.teamId !== team ? LEAGUE_CHARACTER.off : 0), off }));
    }
    return v;
  };

  return {
    mark: (team, p, today) => verdict(team, p, today).mark,
    offList: (team, p, today) => verdict(team, p, today).off,
    read: (team, p, today) => {
      const n = nowOf(today);
      return readBy(n, team, p, manOf(n, p));
    },
  };
}

const TOLD: ReadonlySet<string> = new Set(Object.keys(LEAGUE_CHARACTER.stances));

/** The public stances the league remembers after a day: the day's new ones added, the old ones dropped; the same record when neither. */
export function publicStancesAfter(
  before: Readonly<Record<string, readonly PublicStance[]>> | undefined, events: readonly FranchiseEvent[], season: number,
): Readonly<Record<string, readonly PublicStance[]>> {
  const heard = events.flatMap((e) => (e.type === "PLAYER_STANCE_TAKEN" && e.payload.public && TOLD.has(e.payload.stance) ? [e.payload] : []));
  const recent = (s: PublicStance) => s.season >= season - LEAGUE_CHARACTER.stays;
  if (before !== undefined && heard.length === 0 && Object.values(before).every((xs) => xs.every(recent))) return before;
  const out = new Map(Object.entries(before ?? {}).map(([id, xs]): [string, readonly PublicStance[]] => [id, xs.filter(recent)]));
  for (const h of heard) {
    const id = String(h.player);
    out.set(id, [...(out.get(id) ?? []), { stance: h.stance as PublicStance["stance"], season }]);
  }
  return Object.fromEntries([...out].filter(([, xs]) => xs.length > 0));
}

/**
 * The day step, the last of the personality's: every seated GM holds his tolerances for good from the first day he is in
 * the job (`holdCharacterTolerances`, the ones the draft would have him draw), and the league keeps the day's public stances.
 */
export function characterStep(): DayStep {
  return {
    id: "personality:character",
    run: (people, ctx) => {
      const held = holdCharacterTolerances(people, ctx.seed);
      const memory = held.playerMemory?.personality ?? emptyPersonalityMemory();
      const publicStances = publicStancesAfter(memory.publicStances, ctx.earlier ?? [], decisionSeason(ctx.day));
      if (publicStances === memory.publicStances) return held === people ? undefined : { people: held, events: [] };
      return { people: { ...held, playerMemory: { ...(held.playerMemory ?? emptyMemory()), personality: { ...memory, publicStances } } }, events: [] };
    },
  };
}
