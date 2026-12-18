/**
 * THE PODCAST'S READ OF A SAVED SEASON (ADR-096 step 3).
 *
 * The rundown reads the file `pnpm --filter @ff/calibration season -- ... --mood --out <file>` writes:
 * the league as the season started, the season's public events, the players as they started, and,
 * with mood on, a `podcast` block with every coach's name and (stand-in league only) the contracts as
 * the league file has them. Narrative imports nothing but contracts, so everything here is read off
 * that file; nothing is made up and nothing changes game state (Iron Rule 3).
 *
 * `at(seq)` replays the events up to one envelope and returns what was public at that moment:
 * results, records, who starts where, who is hurt and for how long, each GM's stance, the arguments,
 * and the fans' and media's latest readings.
 */
import {
  positionOverall,
  type AttributeMap, type FranchiseEventEnvelope, type GameKind, type GameResult, type LeagueStructure,
  type MoodReading, type MoodSeat, type Position, type ScheduledGame, type SeasonState,
} from "@ff/contracts";
import { nicknameOf, type TeamNames } from "../news/league.js";

/** A player as the season file keeps him: name, position, age and his ratings as the season started. */
export interface SavedPlayer {
  readonly bio: { readonly id: string; readonly displayName: string; readonly position: Position; readonly age: number };
  readonly attributes: { readonly values: AttributeMap };
}

/** One contract year as the stand-in league file has it (ADR-085); the rundown reads a few fields. */
export interface SavedContractYear {
  readonly season: number;
  readonly capHit: number;
  readonly signingBonusProration?: number;
  readonly optionBonusProration?: number;
}

export interface SavedContract {
  readonly player: string;
  readonly team: string;
  readonly years: readonly SavedContractYear[];
}

export interface PodcastSeasonFile {
  readonly seed: string;
  readonly league: {
    readonly structure: LeagueStructure;
    readonly teams: readonly (TeamNames & { readonly depthChart?: Partial<Record<Position, readonly string[]>> })[];
  };
  readonly season: Pick<SeasonState, "season" | "schedule">;
  readonly events?: readonly FranchiseEventEnvelope[];
  readonly players?: Readonly<Record<string, SavedPlayer>> | readonly SavedPlayer[];
  readonly coaching?: { readonly seats: readonly { readonly id: string; readonly team: string; readonly role: string }[] };
  readonly podcast?: {
    readonly staffNames: Readonly<Record<string, string>>;
    /** Men signed during the run, who aren't among the players as the season started. */
    readonly playerNames?: Readonly<Record<string, string>>;
    readonly contracts?: readonly SavedContract[];
  };
}

/** One of a team's games, from its side. */
export interface TeamGame {
  readonly seq: number;
  readonly week: number;
  readonly kind: GameKind;
  readonly gameId: string;
  readonly opponent: string;
  readonly home: boolean;
  readonly us: number;
  readonly them: number;
  readonly result: GameResult;
}

export interface Record3 { readonly wins: number; readonly losses: number; readonly ties: number }

/** A man out hurt at a moment: how many more weeks, as the injury report had it. */
export interface Hurt { readonly player: string; readonly kind: string; readonly weeksLeft: number; readonly seq: number; readonly week: number }

export interface Argument { readonly seq: number; readonly week: number; readonly gmStance: string; readonly coachStance: string; readonly heat: string; readonly outcome: string }

/** One reading as it stood, with the envelope it came from. */
export interface HeldReading extends MoodReading { readonly seq: number; readonly week: number | undefined }

/** What was public at one moment of the season. */
export interface Moment {
  readonly seq: number;
  readonly season: number;
  /** Each team's regular-season and playoff games so far, oldest first. */
  games(team: string): readonly TeamGame[];
  record(team: string): Record3;
  /** Straight wins (+n) or losses (-n) in the team's last games; 0 after a tie. */
  streak(team: string): number;
  /** The team's chart at a position: starter first. */
  chart(team: string, position: Position): readonly string[];
  /** Every chart in the league: team → position → men. */
  charts(): ReadonlyMap<string, ReadonlyMap<Position, readonly string[]>>;
  /** Men out hurt now (a week or more), with the weeks left. */
  hurt(team?: string): readonly Hurt[];
  stance(team: string): { readonly stance: string; readonly seq: number; readonly week: number } | undefined;
  arguments(team: string): readonly Argument[];
  /** The team's newest mood readings (both audiences, every subject it named that time). */
  readings(team: string): readonly HeldReading[];
  /** A subject's past fan readings for the team, oldest first (game weeks only). */
  history(team: string, subjectKey: string): readonly HeldReading[];
  /** Who sat in a seat at this moment, read off the latest readings (the mood names the seats). */
  seat(team: string, seat: MoodSeat): string | undefined;
  /** Who was fired or hired at the team, oldest first. */
  staffMoves(team: string): readonly { readonly seq: number; readonly staff: string; readonly move: "FIRED" | "LEFT" | "HIRED"; readonly role?: string }[];
}

export interface PodcastSeason {
  readonly seed: string;
  readonly season: number;
  readonly events: readonly FranchiseEventEnvelope[];
  readonly schedule: readonly ScheduledGame[];
  readonly teamIds: readonly string[];
  teamName(team: string): { readonly city: string; readonly nickname: string };
  /** The team whose id, nickname, city or full name this is, or undefined. */
  findTeam(name: string): string | undefined;
  hasPlayer(id: string): boolean;
  playerName(id: string): string;
  position(id: string): Position | undefined;
  age(id: string): number | undefined;
  /** His overall at his own position as the season started (positionOverall); undefined with no ratings. */
  overall(id: string, at?: Position): number | undefined;
  hasStaff(id: string): boolean;
  staffName(id: string): string;
  contract(player: string): SavedContract | undefined;
  /** Cap hit this season, from the file's contract; undefined when the file has none or a new deal replaced it. */
  capHit(player: string, before?: number): number | undefined;
  /** The last season of his deal and where that was read: the file's contract, or a deal signed in the season before `seq`. */
  lastSeason(player: string, before?: number): { readonly season: number; readonly from: string } | undefined;
  /** The team's cap hits this season, biggest first (stand-in league only). */
  capRank(team: string, player: string): number | undefined;
  at(seq: number): Moment;
}

export const subjectKey = (r: Pick<MoodReading, "subject">): string =>
  r.subject.kind === "TEAM" ? "TEAM" : r.subject.kind === "STAFF" ? `STAFF:${r.subject.seat}:${r.subject.staff}` : `PLAYER:${r.subject.player}`;

/** Read a season file. Throws with a plain message when it has no events or no mood. */
export function readPodcastSeason(file: PodcastSeasonFile): PodcastSeason {
  if (!Array.isArray(file.events)) {
    throw new Error("this season file has no event list; play it again with `pnpm --filter @ff/calibration season -- --seed <seed> --development --injuries --mood --out <file>`");
  }
  const events = file.events;
  if (!events.some((e) => e.event.type === "PUBLIC_MOOD_UPDATED")) {
    throw new Error("this season was played without the fans' and media's mood; play it again with `--mood` (and `--development --injuries`)");
  }
  const season = file.season.season;
  const teams = new Map(file.league.teams.map((t) => [String(t.id), t]));
  const teamIds = [...teams.keys()];
  const players = new Map<string, SavedPlayer>();
  for (const p of Array.isArray(file.players) ? file.players : Object.values(file.players ?? {})) players.set(p.bio.id, p as SavedPlayer);
  const staffNames = file.podcast?.staffNames ?? {};
  const joinedNames = file.podcast?.playerNames ?? {};
  const contracts = new Map((file.podcast?.contracts ?? []).map((c) => [c.player, c]));
  const overalls = new Map<string, number>();

  // Deals signed during the season, by player: the season's own record of a new contract.
  const signed = new Map<string, { seq: number; years: number; season: number }[]>();
  for (const e of events) {
    if (e.event.type !== "CONTRACT_SIGNED") continue;
    const p = String(e.event.payload.player);
    const list = signed.get(p) ?? [];
    list.push({ seq: e.seq, years: e.event.payload.years, season: e.at.season });
    signed.set(p, list);
  }
  const newDeal = (player: string, before: number) => (signed.get(player) ?? []).filter((d) => d.seq <= before).at(-1);

  const capHit = (player: string, before = Infinity): number | undefined => {
    if (newDeal(player, before)) return undefined;
    return contracts.get(player)?.years.find((y) => y.season === season)?.capHit;
  };
  const capRank = (team: string, player: string): number | undefined => {
    const mine = capHit(player);
    if (mine === undefined) return undefined;
    let rank = 1;
    for (const c of contracts.values()) {
      if (c.team !== team || c.player === player) continue;
      const hit = c.years.find((y) => y.season === season)?.capHit;
      if (hit !== undefined && hit > mine) rank++;
    }
    return rank;
  };

  const findTeam = (name: string): string | undefined => {
    const n = name.trim().toLowerCase();
    for (const t of teams.values()) {
      if ([String(t.id), t.city, nicknameOf(t), t.displayName].some((s) => s.toLowerCase() === n)) return String(t.id);
    }
    return undefined;
  };

  const at = (seq: number): Moment => replay(file, events, seq);

  return {
    seed: file.seed,
    season,
    events,
    schedule: file.season.schedule.games,
    teamIds,
    teamName: (team) => {
      const t = teams.get(team);
      if (t === undefined) throw new Error(`podcast: team ${team} is not in this league`);
      return { city: t.city, nickname: nicknameOf(t) };
    },
    findTeam,
    hasPlayer: (id) => players.has(id) || id in joinedNames,
    playerName: (id) => players.get(id)?.bio.displayName ?? joinedNames[id] ?? id,
    position: (id) => players.get(id)?.bio.position,
    age: (id) => players.get(id)?.bio.age,
    overall: (id, pos) => {
      const p = players.get(id);
      if (p === undefined) return undefined;
      const position = pos ?? p.bio.position;
      const key = `${id}/${position}`;
      let v = overalls.get(key);
      if (v === undefined) { v = positionOverall(position, p.attributes.values); overalls.set(key, v); }
      return v;
    },
    hasStaff: (id) => id in staffNames,
    staffName: (id) => staffNames[id] ?? id,
    contract: (player) => contracts.get(player),
    capHit,
    lastSeason: (player, before = Infinity) => {
      const d = newDeal(player, before);
      if (d) return { season: d.season + d.years - 1, from: `event ${d.seq}` };
      const c = contracts.get(player);
      return c === undefined || c.years.length === 0 ? undefined : { season: Math.max(...c.years.map((y) => y.season)), from: "contracts" };
    },
    capRank,
    at,
  };
}

/** Replays the season's events up to and including `seq`. */
function replay(file: PodcastSeasonFile, events: readonly FranchiseEventEnvelope[], seq: number): Moment {
  const season = file.season.season;
  const games = new Map<string, TeamGame[]>();
  const charts = new Map<string, Map<Position, string[]>>();
  for (const t of file.league.teams) {
    const m = new Map<Position, string[]>();
    for (const [pos, men] of Object.entries(t.depthChart ?? {})) m.set(pos as Position, [...(men ?? [])]);
    charts.set(String(t.id), m);
  }
  const injuries: { player: string; kind: string; weeks: number; seq: number; week: number; passed: number }[] = [];
  const stances = new Map<string, { stance: string; seq: number; week: number }>();
  const args = new Map<string, Argument[]>();
  const latest = new Map<string, Map<string, HeldReading>>(); // team → audience/subject → reading
  const hist = new Map<string, HeldReading[]>(); // team|subject → fan readings in game weeks
  const moves = new Map<string, { seq: number; staff: string; move: "FIRED" | "LEFT" | "HIRED"; role?: string }[]>();
  const teamOfPlayer = (p: string): string | undefined => {
    for (const [team, m] of charts) for (const men of m.values()) if (men.includes(p)) return team;
    return undefined;
  };

  for (const e of events) {
    if (e.seq > seq) break;
    const ev = e.event;
    switch (ev.type) {
      case "GAME_COMPLETED": {
        if (ev.payload.kind === "PRESEASON") break;
        const r = ev.payload.result;
        for (const side of ["home", "away"] as const) {
          const team = String(r[side]);
          const list = games.get(team) ?? [];
          list.push({
            seq: e.seq, week: e.at.week, kind: ev.payload.kind, gameId: String(r.gameId),
            opponent: String(side === "home" ? r.away : r.home), home: side === "home",
            us: side === "home" ? r.homeScore : r.awayScore, them: side === "home" ? r.awayScore : r.homeScore, result: r,
          });
          games.set(team, list);
        }
        break;
      }
      case "DEPTH_CHART_CHANGED": {
        // The franchise's record of a starter change (ADR-087 E5): `up` takes the spot, `down` loses it.
        const m = charts.get(String(ev.payload.team));
        if (!m) break;
        const up = ev.payload.up === undefined ? undefined : String(ev.payload.up);
        const down = ev.payload.down === undefined ? undefined : String(ev.payload.down);
        const rest = (m.get(ev.payload.position) ?? []).filter((p) => p !== up && p !== down);
        // Only the starter spot is recorded; the man who lost it is put second (a guess at the order below).
        const next = up !== undefined ? [up, ...(down === undefined ? [] : [down]), ...rest]
          : down !== undefined ? [...rest.slice(0, 1), down, ...rest.slice(1)] : rest;
        m.set(ev.payload.position, next);
        break;
      }
      case "INJURY_OCCURRED":
        if (ev.payload.weeks >= 1) injuries.push({ player: String(ev.payload.player), kind: ev.payload.kind, weeks: ev.payload.weeks, seq: e.seq, week: e.at.week, passed: 0 });
        break;
      case "WEEK_ADVANCED":
        for (const i of injuries) i.passed++;
        break;
      case "TEAM_STANCE_SET":
        stances.set(String(ev.payload.team), { stance: ev.payload.stance, seq: e.seq, week: ev.payload.week });
        break;
      case "COURSE_ARGUED": {
        const team = String(ev.payload.team);
        const list = args.get(team) ?? [];
        list.push({ seq: e.seq, week: ev.payload.week, gmStance: ev.payload.gmStance, coachStance: ev.payload.coachStance, heat: ev.payload.heat, outcome: ev.payload.outcome });
        args.set(team, list);
        break;
      }
      case "STAFF_DEPARTED":
      case "STAFF_HIRED": {
        const team = ev.payload.team === undefined ? undefined : String(ev.payload.team);
        if (team === undefined) break;
        const list = moves.get(team) ?? [];
        list.push(ev.type === "STAFF_HIRED"
          ? { seq: e.seq, staff: String(ev.payload.staff), move: "HIRED", role: String(ev.payload.role) }
          : { seq: e.seq, staff: String(ev.payload.staff), move: ev.payload.reason === "FIRED" ? "FIRED" : "LEFT" });
        moves.set(team, list);
        break;
      }
      case "PUBLIC_MOOD_UPDATED": {
        const team = String(ev.payload.team);
        const m = latest.get(team) ?? new Map<string, HeldReading>();
        for (const r of ev.payload.readings) {
          const held: HeldReading = { ...r, seq: e.seq, week: ev.payload.week };
          m.set(`${r.audience}|${subjectKey(r)}`, held);
          if (r.audience === "FANS" && ev.payload.week !== undefined) {
            const k = `${team}|${subjectKey(r)}`;
            const list = hist.get(k) ?? [];
            list.push(held);
            hist.set(k, list);
          }
        }
        latest.set(team, m);
        break;
      }
      default:
        break;
    }
  }

  const record = (team: string): Record3 => {
    let wins = 0, losses = 0, ties = 0;
    for (const g of games.get(team) ?? []) {
      if (g.kind !== "REGULAR") continue;
      if (g.us > g.them) wins++; else if (g.us < g.them) losses++; else ties++;
    }
    return { wins, losses, ties };
  };
  const out = injuries.filter((i) => i.weeks - i.passed >= 1);
  // A newer injury to the same man replaces the older one.
  const hurtNow = [...new Map(out.map((i) => [i.player, i])).values()];
  return {
    seq, season,
    games: (team) => games.get(team) ?? [],
    record,
    streak: (team) => {
      const list = games.get(team) ?? [];
      let n = 0;
      for (let i = list.length - 1; i >= 0; i--) {
        const g = list[i]!;
        const sign = g.us > g.them ? 1 : g.us < g.them ? -1 : 0;
        if (sign === 0 || (n !== 0 && Math.sign(n) !== sign)) break;
        n += sign;
      }
      return n;
    },
    chart: (team, position) => charts.get(team)?.get(position) ?? [],
    charts: () => charts,
    hurt: (team) => hurtNow
      .filter((i) => team === undefined || teamOfPlayer(i.player) === team)
      .map((i) => ({ player: i.player, kind: i.kind, weeksLeft: i.weeks - i.passed, seq: i.seq, week: i.week })),
    stance: (team) => stances.get(team),
    arguments: (team) => args.get(team) ?? [],
    readings: (team) => {
      const all = [...(latest.get(team)?.values() ?? [])];
      const newest = Math.max(-1, ...all.map((r) => r.seq));
      return all.filter((r) => r.seq === newest);
    },
    history: (team, key) => hist.get(`${team}|${key}`) ?? [],
    seat: (team, seat) => {
      let best: HeldReading | undefined;
      for (const r of latest.get(team)?.values() ?? []) {
        if (r.subject.kind === "STAFF" && r.subject.seat === seat && (best === undefined || r.seq > best.seq)) best = r;
      }
      return best?.subject.kind === "STAFF" ? String(best.subject.staff) : undefined;
    },
    staffMoves: (team) => moves.get(team) ?? [],
  };
}
