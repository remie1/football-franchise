/**
 * ADR-105 §8 (build step 6): what each team is to a man who weighs its offer, beside the money, in contract talks and
 * free agency with `runSeason`'s `personality.signings`.
 *
 * Every offer already weighs money, winning, playing time, loyalty and how much is guaranteed (`cap/negotiation.ts`).
 * With the switch on it also weighs every other need of his sheet that has facts behind it, each a score from -1 (unmet)
 * to 1 (met), by his own weight on it, inside the same 25% reach:
 *
 *   co-stars            how many men of the best in their positions play there; for a man who wants to be the
 *                       centerpiece, the other way around
 *   how it is run       the team's record over its last three seasons, less each head coach and GM it has changed
 *   competition         his path to a job there: a clear one, or a fight for one, by his taste (football identity)
 *   the window          the course it has set; in the season its stance too (out of it, the stance is last season's)
 *   coaching style      his match with the head coach and with his side's coordinator
 *   the room            the team's last locker-room reading
 *   reunion             a coach there he has played under, less one still at the club that once had them both, and the
 *                       men there he has played with
 *   spite               the team that let him go pushes him away, and its division rivals pull him
 *
 * The first six are read against the league: his score is how far the team's lies from the 32 teams' mean, so what he
 * likes moves him between teams, and lifts nobody's price by itself. A reunion and spite are his own history, and nobody
 * has one with every team. Market size, home region, the business market and facilities wait for facts about teams;
 * influence for the game host; scheme fit, his own production and a clear role for facts an offer could show.
 *
 * A tie has a team's half too (`knownHelp`): most free agents hear from one team at a time, so who calls him settles more
 * than how he weighs its offer. In free agency a team calls first the man who would help it most, and a man its coaches have
 * had, its players have played with or a rival has let go counts as helping it more (`SIGNING.calls`), each tie on top of the
 * others. The team he has just left knows him the same way: in the real league about four in ten of the men who sign once
 * the market is open go back to their old team (REPORTED, ADR-105 §19).
 *
 * His history is what the contracts book shows (`pastSeasons`: which teams he was with in each finished season) and the
 * coaches' careers. A copied league's book starts with the deals of its first day, so his seasons before the oldest of
 * them are unknown and old ties grow as the walk goes on.
 *
 * Nothing rolls a die, and nothing here reads a listed position but to tell who competes with whom, and which
 * coordinator is his. Sizes: `SIGNING`.
 */
import {
  attrId, compareStamps, getAttr,
  type CalendarStamp, type PersonalityType, type PlayerContract, type PlayerState, type Position, type StaffState, type Team, type TeamId,
} from "@ff/contracts";
import { decisionSeason } from "../cap/ahead.js";
import { joinedDay } from "../cap/grades.js";
import type { TeamScores } from "../cap/negotiation.js";
import { STARTERS, type Rate } from "../draft/board.js";
import { SIDE_SEAT, sideOf, type Side } from "../players/depthChart.js";
import { readSheet } from "../players/sheet.js";
import type { LeaguePeople } from "../season/people.js";
import { STYLE_MATCH } from "../staff/tables.js";
import { clamp, currentJob, seatOf, winShare } from "../staff/world.js";
import { talentPlaces } from "./book.js";
import { coachingStyleScore, roomScore, windowScore } from "./needs.js";
import { SIGNING } from "./rates.js";

/** What the walk knows of the league beside its people. */
export interface OfferFacts {
  /** Each team's division, by team id: the teams of one are rivals. */
  readonly divisions: ReadonlyMap<string, string>;
}

/** The people a day's offers are read from. */
export type OfferPeople = Pick<LeaguePeople, "teams" | "players" | "staff" | "contracts" | "playerMemory">;

/** Reads what each team is to a man, day by day: a year's steps set the day first, as they set the view ahead's. */
export interface OfferReader {
  setToday(ctx: { readonly at: CalendarStamp; readonly people: OfferPeople }): void;
  /** `team`'s scores for `p`. `own`: it is his own team, or the one his deal just ran out with, so it offers him no reunion. */
  scores(team: TeamId, p: PlayerState, own: boolean): TeamScores;
  /** What a free agent's help to `team` counts for when it picks whom to call first: 1 for a man it does not know, more by its ties to him (`SIGNING.calls`). */
  knownHelp(team: TeamId, p: PlayerState): number;
}

const keyOf = (team: string, season: number): string => `${team}|${season}`;

/** Each man's finished seasons by team (`team|season`) before `season`, and each team-season's men. */
export interface PastSeasons {
  readonly of: ReadonlyMap<string, ReadonlySet<string>>;
  readonly men: ReadonlyMap<string, ReadonlySet<string>>;
}

/**
 * Which teams each man was with in the finished seasons before `before`, off the contracts book: every season he was on
 * a team's books, its practice squad's too, at some time from the first game on. A man cut before the season does not
 * count it, and one traded in it counts both teams.
 */
export function pastSeasons(contracts: readonly PlayerContract[] | undefined, before: number): PastSeasons {
  const joined = joinedDay(contracts);
  const of = new Map<string, Set<string>>();
  const men = new Map<string, Set<string>>();
  for (const c of contracts ?? []) {
    const on = joined(c);
    const first = on.phase.startsWith("OFF_") ? on.season + 1 : on.season;
    let last = Math.max(...c.years.filter((y) => y.voidYear !== true).map((y) => y.season));
    if (c.ended !== undefined) {
      const { season, phase } = c.ended.at;
      last = Math.min(last, phase === "TRAINING_CAMP" || phase === "PRESEASON" ? season - 1 : season);
    }
    const id = String(c.player);
    for (let s = first; s <= Math.min(last, before - 1); s++) {
      const key = keyOf(String(c.team), s);
      (of.get(id) ?? of.set(id, new Set()).get(id)!).add(key);
      (men.get(key) ?? men.set(key, new Set()).get(key)!).add(id);
    }
  }
  return { of, men };
}

/** How a man last left a team: the team, and whether it let him go (released or traded him) or his deal with it ran out. */
export interface LastExit {
  readonly team: string;
  readonly letGo: boolean;
}

/** The last team each man left, and how, practice squads left out (their men come and go by the week). */
export function lastExits(contracts: readonly PlayerContract[] | undefined): Map<string, LastExit> {
  const out = new Map<string, LastExit & { readonly at: CalendarStamp }>();
  for (const c of contracts ?? []) {
    if (c.ended === undefined || c.kind === "PRACTICE_SQUAD") continue;
    const letGo = c.ended.reason === "RELEASED" || c.ended.reason === "TRADED";
    if (!letGo && c.ended.reason !== "EXPIRED") continue;
    const id = String(c.player);
    const was = out.get(id);
    if (was === undefined || compareStamps(c.ended.at, was.at) >= 0) out.set(id, { team: String(c.team), letGo, at: c.ended.at });
  }
  return out;
}

/** Co-star gravity (`SIGNING.coStars`): `stars` men there of the best in their positions, against the league's `mean`. */
export function coStarScore(stars: number, mean: number, p: PlayerState): number {
  const S = SIGNING.coStars;
  const needs = readSheet(p, true).needs;
  const centerpiece = (needs.production ?? 1) >= S.topNeed && (needs.coStars ?? 1) < S.topNeed;
  return clamp((centerpiece ? -1 : 1) * S.each * (stars - mean), -1, 1);
}

/** How a team is run (`SIGNING.orgCompetence`), before the league's mean comes off: its mean win share and its changes. */
export function orgCompetenceScore(share: number, changes: number): number {
  const O = SIGNING.orgCompetence;
  return O.record * (share - 0.5) - O.change * changes;
}

/**
 * Positional competition (`SIGNING.competition`): `lead`, his rating today over the man's who holds the last starting
 * job at his position there (undefined: an open seat), by his taste for a fight.
 */
export function competitionScore(lead: number | undefined, footballIdentity: number): number {
  const C = SIGNING.competition;
  const path = lead === undefined ? 1 : clamp(lead / C.points, -1, 1);
  const taste = clamp((footballIdentity - C.from) / (C.to - C.from), 0, 1);
  const fight = path >= 0 ? 1 - path : 1 + 2 * path;
  return (1 - taste) * path + taste * fight;
}

/** Where a coach has had him: only at other clubs, or at the one he coaches now, which has let the man go since. */
export type CoachedAt = "ELSEWHERE" | "HERE";

/** What he and a team share (`SIGNING.reunion`): the head coach there who has had him or his side's coordinator there who has, whichever is more, and the old teammates he has there on top. */
export function sharedPast(headCoach: CoachedAt | undefined, coordinator: CoachedAt | undefined, teammates: number): number {
  const R = SIGNING.reunion;
  const coach = (at: CoachedAt | undefined, full: number): number => (at === undefined ? 0 : at === "HERE" ? R.oldClub * full : full);
  return Math.max(coach(headCoach, R.headCoach), coach(coordinator, R.coordinator)) + R.perDoubling * Math.log2(1 + teammates);
}

/** Reunion, his own need's score: what they share, at most 1 as every need's is. */
export function reunionScore(headCoach: CoachedAt | undefined, coordinator: CoachedAt | undefined, teammates: number): number {
  return Math.min(1, sharedPast(headCoach, coordinator, teammates));
}

/** Spite (`SIGNING.spite`): the team he last left itself, and its division rivals, by how he left it. */
export function spitePull(team: string, exit: LastExit | undefined, divisions: ReadonlyMap<string, string>): number {
  if (exit === undefined) return 0;
  const S = SIGNING.spite;
  if (exit.team === team) return exit.letGo ? S.letGo : 0;
  const division = divisions.get(team);
  return division !== undefined && division === divisions.get(exit.team) ? (exit.letGo ? S.rival : S.ranOut) : 0;
}

/** One team as a day's offers read it. */
interface TeamFacts {
  readonly team: Team;
  readonly stars: ReadonlySet<string>;
  readonly org: number;
  readonly window: number;
  readonly room: number;
  readonly headCoach: StaffState | undefined;
  readonly coordinator: Readonly<Record<Side, StaffState | undefined>>;
  /** Its men's ratings today at each position, best first, with their ids. */
  readonly at: ReadonlyMap<Position, readonly { readonly id: string; readonly r: number }[]>;
}

/** The league as a day's offers read it, and what has been read of each man that day. */
interface Day {
  readonly teams: ReadonlyMap<string, TeamFacts>;
  readonly mean: { readonly stars: number; readonly org: number; readonly window: number; readonly room: number };
  readonly style: Map<string, { readonly by: ReadonlyMap<string, number>; readonly mean: number }>;
  readonly path: Map<string, { readonly by: ReadonlyMap<string, number>; readonly mean: number }>;
  readonly mates: Map<string, ReadonlyMap<string, number>>;
  readonly coached: Map<string, ReadonlySet<string>>;
  exits?: ReadonlyMap<string, LastExit>;
}

const SIDES: readonly Side[] = ["offense", "defense", "special"];
const meanOf = (xs: readonly number[]): number => (xs.length === 0 ? 0 : xs.reduce((s, x) => s + x, 0) / xs.length);

export function offerReader(facts: OfferFacts, rate: Rate): OfferReader {
  let now: { readonly at: CalendarStamp; readonly people: OfferPeople } | undefined;
  let day: Day | undefined;
  // The finished seasons do not change while the league year goes on, so they are read once for it.
  let past: { readonly season: number; readonly read: PastSeasons } | undefined;

  const pastNow = (): PastSeasons => {
    const season = decisionSeason(now!.at);
    if (past?.season !== season) past = { season, read: pastSeasons(now!.people.contracts, season) };
    return past.read;
  };

  const readDay = (): Day => {
    const { at, people } = now!;
    const season = decisionSeason(at);
    const byId = new Map(people.players.map((p) => [String(p.bio.id), p]));
    const places = talentPlaces(people.players.filter((p) => p.teamId !== undefined), rate);
    const org = organizations(people.staff, season);
    const inSeason = at.phase === "REGULAR_SEASON" || at.phase === "PLAYOFFS";
    const seats = new Map<string, StaffState>();
    for (const s of people.staff ?? []) {
      const seat = seatOf(s);
      if (seat !== undefined) seats.set(`${String(currentJob(s)!.team)}|${seat}`, s);
    }
    const teams = new Map(people.teams.map((team): [string, TeamFacts] => {
      const id = String(team.id);
      const men = new Map<Position, { id: string; r: number }[]>();
      const stars = new Set<string>();
      for (const pid of team.roster) {
        const p = byId.get(String(pid));
        if (!p) continue;
        const pos = p.bio.position;
        (men.get(pos) ?? men.set(pos, []).get(pos)!).push({ id: String(pid), r: rate(p) });
        if ((places.get(String(pid)) ?? 0) >= SIGNING.coStars.place) stars.add(String(pid));
      }
      for (const list of men.values()) list.sort((a, b) => b.r - a.r || a.id.localeCompare(b.id));
      const room = people.playerMemory?.personality?.rooms[id]?.room;
      return [id, {
        team, stars, at: men,
        org: org.get(id) ?? 0,
        window: windowScore(inSeason ? team.stance : undefined, team.direction) ?? 0,
        room: room === undefined ? 0 : roomScore(room),
        headCoach: seats.get(`${id}|HEAD_COACH`),
        coordinator: Object.fromEntries(SIDES.map((s) => [s, seats.get(`${id}|${SIDE_SEAT[s]}`)])) as Record<Side, StaffState | undefined>,
      }];
    }));
    const all = [...teams.values()];
    return {
      teams,
      mean: {
        stars: meanOf(all.map((t) => t.stars.size)), org: meanOf(all.map((t) => t.org)),
        window: meanOf(all.map((t) => t.window)), room: meanOf(all.map((t) => t.room)),
      },
      style: new Map(), path: new Map(), mates: new Map(), coached: new Map(),
    };
  };

  /** Each team's coaching-style score for men of one type on one side, and the league's mean. */
  const styleOf = (d: Day, type: PersonalityType, side: Side) => {
    const key = `${type}|${side}`;
    let s = d.style.get(key);
    if (!s) {
      const by = new Map([...d.teams].map(([id, t]) => {
        const over = [t.headCoach, t.coordinator[side]].filter((c): c is StaffState => c !== undefined);
        return [id, coachingStyleScore(over.map((c) => STYLE_MATCH[c.personalityType][type])) ?? 0] as const;
      }));
      s = { by, mean: meanOf([...by.values()]) };
      d.style.set(key, s);
    }
    return s;
  };

  /** Each team's path to a job for him, by his taste, and the league's mean. */
  const pathOf = (d: Day, p: PlayerState) => {
    const id = String(p.bio.id);
    let s = d.path.get(id);
    if (!s) {
      const pos = p.bio.position;
      const seat = Math.max(1, STARTERS[pos]) - 1;
      const mine = rate(p);
      const identity = getAttr(p.attributes.values, attrId("footballIdentity"), SIGNING.competition.from);
      const by = new Map([...d.teams].map(([team, t]) => {
        const holder = (t.at.get(pos) ?? []).filter((m) => m.id !== id)[seat];
        return [team, competitionScore(holder === undefined ? undefined : mine - holder.r, identity)] as const;
      }));
      s = { by, mean: meanOf([...by.values()]) };
      d.path.set(id, s);
    }
    return s;
  };

  /** How many men each team has whom he has played with, in the finished seasons. */
  const matesOf = (d: Day, id: string): ReadonlyMap<string, number> => {
    let m = d.mates.get(id);
    if (!m) {
      const read = pastNow();
      const mates = new Set<string>();
      for (const key of read.of.get(id) ?? []) for (const other of read.men.get(key) ?? []) if (other !== id) mates.add(other);
      const counts = new Map<string, number>();
      if (mates.size > 0) {
        for (const [team, t] of d.teams) {
          const n = t.team.roster.reduce((s, x) => s + (mates.has(String(x)) ? 1 : 0), 0);
          if (n > 0) counts.set(team, n);
        }
      }
      m = counts;
      d.mates.set(id, m);
    }
    return m;
  };

  /** Where this coach of `team` has coached him in a finished season, as his head coach or his side's coordinator, if he has. */
  const coachedHim = (d: Day, team: string, coach: StaffState | undefined, id: string, side: Side): CoachedAt | undefined => {
    if (coach === undefined) return undefined;
    const mine = pastNow().of.get(id);
    if (!mine) return undefined;
    const key = `${String(coach.id)}|${side}`;
    let seasons = d.coached.get(key);
    if (!seasons) {
      const before = decisionSeason(now!.at);
      const out = new Set<string>();
      for (const job of coach.career) {
        if (job.level !== "NFL" || job.team === undefined || (job.role !== "HEAD_COACH" && job.role !== SIDE_SEAT[side])) continue;
        for (let s = job.firstSeason; s <= Math.min(job.lastSeason ?? before - 1, before - 1); s++) out.add(keyOf(String(job.team), s));
      }
      seasons = out;
      d.coached.set(key, seasons);
    }
    let at: CoachedAt | undefined;
    for (const k of mine) {
      if (!seasons.has(k)) continue;
      if (k.startsWith(`${team}|`)) return "HERE";
      at = "ELSEWHERE";
    }
    return at;
  };

  /** The coaches there who have had him, and his old teammates there: the arguments of `sharedPast`. */
  const pastWith = (d: Day, t: TeamFacts, p: PlayerState): [headCoach: CoachedAt | undefined, coordinator: CoachedAt | undefined, teammates: number] => {
    const me = String(p.bio.id);
    const id = String(t.team.id);
    const side = sideOf(p.bio.position);
    return [coachedHim(d, id, t.headCoach, me, side), coachedHim(d, id, t.coordinator[side], me, side), matesOf(d, me).get(id) ?? 0];
  };

  /** How a man with no team last left one. One under contract has nothing against his team, or for its rivals. */
  const exitOf = (d: Day, p: PlayerState): LastExit | undefined =>
    (p.teamId === undefined ? (d.exits ??= lastExits(now!.people.contracts)).get(String(p.bio.id)) : undefined);

  return {
    setToday(ctx) {
      now = ctx;
      day = undefined;
    },
    scores(team, p, own) {
      if (now === undefined) return {};
      const d = (day ??= readDay());
      const id = String(team);
      const t = d.teams.get(id);
      if (!t) return {};
      const style = styleOf(d, readSheet(p, true).type, sideOf(p.bio.position));
      const path = pathOf(d, p);
      // He is not his own co-star: his team's count, and the league's, leave him out.
      const mine = p.teamId === undefined ? undefined : d.teams.get(String(p.teamId));
      const star = mine?.stars.has(String(p.bio.id)) === true ? 1 : 0;
      const stars = t.stars.size - (t === mine ? star : 0);
      return {
        coStars: coStarScore(stars, d.mean.stars - star / d.teams.size, p),
        orgCompetence: clamp(t.org - d.mean.org, -1, 1),
        positionalCompetition: clamp(path.by.get(id)! - path.mean, -1, 1),
        championshipWindow: clamp(t.window - d.mean.window, -1, 1),
        coachingStyle: clamp(style.by.get(id)! - style.mean, -1, 1),
        lockerRoom: clamp(t.room - d.mean.room, -1, 1),
        reunion: own ? 0 : reunionScore(...pastWith(d, t, p)),
        spite: spitePull(id, exitOf(d, p), facts.divisions),
      };
    },
    knownHelp(team, p) {
      if (now === undefined) return 1;
      const d = (day ??= readDay());
      const t = d.teams.get(String(team));
      if (!t) return 1;
      return 1 + SIGNING.calls * Math.max(0, sharedPast(...pastWith(d, t, p)) + spitePull(String(team), exitOf(d, p), facts.divisions));
    },
  };
}

/**
 * How each team is run (`SIGNING.orgCompetence`), by team id: its mean win share over the finished seasons of the last
 * `seasons` before `season`, off its people's careers (a head coach fired in a season has only its games to that day, so
 * the longest record of a season is the team's), and the head coaches and GMs it has changed since the first of them.
 */
function organizations(staff: readonly StaffState[] | undefined, season: number): Map<string, number> {
  const from = season - SIGNING.orgCompetence.seasons;
  const records = new Map<string, Map<number, { games: number; share: number }>>();
  const heads = new Map<string, Set<string>>();
  for (const s of staff ?? []) {
    for (const job of s.career) {
      if (job.level !== "NFL" || job.team === undefined || (job.lastSeason !== undefined && job.lastSeason < from)) continue;
      const team = String(job.team);
      if (job.role === "HEAD_COACH" || job.role === "GM") {
        const key = `${team}|${job.role}`;
        (heads.get(key) ?? heads.set(key, new Set()).get(key)!).add(String(s.id));
      }
      for (const x of job.seasons) {
        if (x.season < from || x.season >= season) continue;
        const games = x.record.wins + x.record.losses + x.record.ties;
        const by = records.get(team) ?? records.set(team, new Map()).get(team)!;
        const was = by.get(x.season);
        if (games > 0 && (was === undefined || games > was.games)) by.set(x.season, { games, share: winShare(x.record) });
      }
    }
  }
  const out = new Map<string, number>();
  for (const team of new Set([...records.keys(), ...[...heads.keys()].map((k) => k.slice(0, k.indexOf("|")))])) {
    const shares = [...(records.get(team)?.values() ?? [])].map((r) => r.share);
    const changes = (["HEAD_COACH", "GM"] as const).reduce((n, role) => n + Math.max(0, (heads.get(`${team}|${role}`)?.size ?? 0) - 1), 0);
    out.set(team, orgCompetenceScore(shares.length === 0 ? 0.5 : meanOf(shares), changes));
  }
  return out;
}
