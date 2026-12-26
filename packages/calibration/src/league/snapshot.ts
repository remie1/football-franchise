/**
 * LEAGUE + WEEK → the engine's per-game `GameSnapshot`.
 *
 * `calibration.md` §10.2 chose **full-fidelity injury replay**: each simulated week imposes the
 * real active roster, so Tier 3 correlation is not diluted by health luck the sim never had.
 * That decision lands here, as `WeekRoster` — the set of players a team may field this week —
 * and it is a REQUIRED argument rather than an optional one.
 *
 * Making it required is the point. An availability-matched replay and a full-strength replay
 * produce the same shape of report and different numbers, and the difference between them is
 * invisible in the output. So there is no default: a caller states `fullStrength(team)`
 * explicitly when that is what it means, and the harness records which was used.
 *
 * The engine's `OffensivePersonnel`/`DefensivePersonnel` name the eleven by ROLE and the play
 * corpus binds its own role vocabulary from a depth chart, so both are derived from the same
 * filtered chart here. If the two disagreed about who the quarterback is, `MatchGameState`
 * would take one and the play card would name the other — silently, and only visible as a
 * passer with no attempts in the box score.
 */
import type {
  CalendarStamp,
  PlayerId,
  PlayerState,
  Position,
  RatedLeague,
  Team,
  TeamId,
} from "@ff/contracts";
import {
  DEFENSE_ROLE_POSITION, defenseOnPaper, OFFENSE_ROLE_POSITION, offenseOnPaper,
  type DefenseRole, type DepthChart, type OffenseRole,
} from "@ff/playbook";
import type {
  DefensivePersonnel,
  GameSnapshot,
  OffensivePersonnel,
  SpecialTeamsPersonnel,
  TeamSnapshot,
} from "@ff/engine";
import type { AnyProvenancedLeague } from "./provenance.js";

export class RosterUnavailableError extends Error {
  /**
   * The position the team could not fill, when that is what went wrong: the first position of the
   * role's chain. The season runner's emergency signings (ADR-087 §5.3) sign one there.
   */
  readonly position?: Position;
  constructor(message: string, position?: Position) {
    super(`@ff/calibration: ${message}`);
    this.name = "RosterUnavailableError";
    if (position !== undefined) this.position = position;
  }
}

/**
 * Who this team may field this week, and why that set is what it is.
 *
 * `source` is not decoration — a Tier 3 correlation figure means something different when the
 * roster came from real weekly availability than when it came from "everybody is fit", and the
 * report says which.
 */
export interface WeekRoster {
  readonly team: TeamId;
  readonly season: number;
  readonly week: number;
  readonly available: ReadonlySet<string>;
  /** `SEASON_AVAILABILITY`: the season runner's own injuries (ADR-087), not real weekly data. */
  readonly source: "REAL_AVAILABILITY" | "FULL_STRENGTH" | "SEASON_AVAILABILITY";
  /** Players the league rosters who are unavailable this week. Counted for the report. */
  readonly unavailableCount: number;
}

/** Everybody on the roster is fit. Stated, never defaulted. */
export function fullStrength(team: Team, season: number, week: number): WeekRoster {
  return {
    team: team.id,
    season,
    week,
    available: new Set(team.roster.map(String)),
    source: "FULL_STRENGTH",
    unavailableCount: 0,
  };
}

/** An index of a `RatedLeague` that answers the three questions a snapshot builder asks. */
export interface LeagueIndex {
  readonly league: AnyProvenancedLeague;
  readonly teams: ReadonlyMap<string, Team>;
  readonly players: ReadonlyMap<string, PlayerState>;
  teamIds(): readonly TeamId[];
}

export function indexLeague(provenanced: AnyProvenancedLeague): LeagueIndex {
  const league: RatedLeague = provenanced.league;
  const teams = new Map<string, Team>();
  for (const team of league.teams) teams.set(String(team.id), team);
  const players = new Map<string, PlayerState>();
  for (const player of league.players) players.set(String(player.bio.id), player);
  return {
    league: provenanced,
    teams,
    players,
    teamIds: () => league.teams.map((t) => t.id),
  };
}

/** The team's depth chart, filtered to who is available, order preserved. */
export function weekDepthChart(team: Team, roster: WeekRoster): DepthChart {
  const chart: Partial<Record<Position, PlayerId[]>> = {};
  for (const [position, list] of Object.entries(team.depthChart) as [Position, PlayerId[]][]) {
    const kept = list.filter((id) => roster.available.has(String(id)));
    if (kept.length > 0) chart[position] = kept;
  }
  return chart;
}

/**
 * Ordered preference chains for the ENGINE's personnel vocabulary. Deliberately the same shape
 * as `@ff/playbook`'s `OFFENSE_PREFERENCE` — two vocabularies, one football answer — and
 * deliberately not imported from it, because playbook's chains are keyed by playbook's roles
 * and coupling them would make one package's role rename break the other's snapshot builder.
 */
const OFFENSE_CHAIN = {
  quarterback: ["QB"],
  runningBack: ["RB", "FB"],
  tightEnd: ["TE", "FB", "WR"],
  leftTackle: ["LT", "RT", "LG"],
  leftGuard: ["LG", "RG", "C"],
  center: ["C", "LG", "RG"],
  rightGuard: ["RG", "LG", "C"],
  rightTackle: ["RT", "LT", "RG"],
  receiver: ["WR", "TE", "RB"],
} as const satisfies Readonly<Record<string, readonly Position[]>>;

const DEFENSE_CHAIN = {
  edge: ["DE", "OLB", "DT"],
  interior: ["DT", "NT", "DE"],
  linebacker: ["MLB", "ILB", "OLB"],
  corner: ["CB", "SS", "FS"],
  safety: ["FS", "SS", "CB"],
} as const satisfies Readonly<Record<string, readonly Position[]>>;

const SPECIAL_CHAIN = {
  kicker: ["K", "P"],
  punter: ["P", "K"],
  returner: ["WR", "RB", "CB"],
} as const satisfies Readonly<Record<string, readonly Position[]>>;

type Role = keyof typeof OFFENSE_CHAIN | keyof typeof DEFENSE_CHAIN | keyof typeof SPECIAL_CHAIN;

interface RolePick {
  readonly role: Role;
  /** The role as the error names it. */
  readonly what: string;
  readonly chain: readonly Position[];
  readonly count: number;
}

const pickOf = (role: Role, what: string, chain: readonly Position[], count = 1): RolePick => ({ role, what, chain, count });

/** The picking order, unit by unit. A man holds one role in a unit, and may hold one in another. */
const PICK_ORDER: readonly (readonly RolePick[])[] = [
  [
    pickOf("quarterback", "quarterback", OFFENSE_CHAIN.quarterback),
    pickOf("runningBack", "running back", OFFENSE_CHAIN.runningBack),
    pickOf("receiver", "receiver", OFFENSE_CHAIN.receiver, 3),
    pickOf("tightEnd", "tight end", OFFENSE_CHAIN.tightEnd),
    pickOf("leftTackle", "left tackle", OFFENSE_CHAIN.leftTackle),
    pickOf("leftGuard", "left guard", OFFENSE_CHAIN.leftGuard),
    pickOf("center", "center", OFFENSE_CHAIN.center),
    pickOf("rightGuard", "right guard", OFFENSE_CHAIN.rightGuard),
    pickOf("rightTackle", "right tackle", OFFENSE_CHAIN.rightTackle),
  ],
  [
    pickOf("edge", "edge", DEFENSE_CHAIN.edge, 2),
    pickOf("interior", "interior lineman", DEFENSE_CHAIN.interior, 2),
    pickOf("linebacker", "linebacker", DEFENSE_CHAIN.linebacker, 2),
    pickOf("corner", "corner", DEFENSE_CHAIN.corner, 3),
    pickOf("safety", "safety", DEFENSE_CHAIN.safety, 2),
  ],
  [
    pickOf("kicker", "kicker", SPECIAL_CHAIN.kicker),
    pickOf("punter", "punter", SPECIAL_CHAIN.punter),
    pickOf("returner", "returner", SPECIAL_CHAIN.returner),
  ],
];

/**
 * Every role's men, picked in order from the chart. `nobody` hears of each place left without a man,
 * with how many of its unit are placed by then.
 */
function fill(
  chart: DepthChart,
  nobody: (pick: RolePick, placed: number) => void,
): Record<Role, (PlayerId | undefined)[]> {
  const filled = {} as Record<Role, (PlayerId | undefined)[]>;
  for (const unit of PICK_ORDER) {
    const used = new Set<string>();
    for (const pick of unit) {
      filled[pick.role] = Array.from({ length: pick.count }, () => {
        const id = pick.chain.flatMap((position) => chart[position] ?? []).find((man) => !used.has(String(man)));
        if (id === undefined) nobody(pick, used.size);
        else used.add(String(id));
        return id;
      });
    }
  }
  return filled;
}

/** Fit to play this week: no injury, or one he plays through. Franchise's `isAvailable`, which calibration may not import. */
export const canPlay = (p: PlayerState): boolean => p.condition.injury === undefined || p.condition.injury.playable;

/** One spot of a team's lineup, as `nextLineup` gives it. */
export interface LineupPick {
  readonly unit: "OFFENSE" | "DEFENSE" | "SPECIAL_TEAMS";
  /** The listed position whose men are asked first, or the kick returner's spot, which is nobody's own. */
  readonly spot: Position | "KR";
  /** Absent when nobody fit is left for it: the league signs a man before the game. */
  readonly player?: PlayerId;
  /** He is listed at a position that is not this spot's own, and fills in. */
  readonly fillsIn: boolean;
}

/** The board's order, by the role each spot has in its package. */
const OFFENSE_BOARD: readonly OffenseRole[] = ["LT", "LG", "C", "RG", "RT", "TE_Y", "QB", "RB", "X", "Z", "SLOT"];
const DEFENSE_BOARD: readonly DefenseRole[] = ["DE_L", "DE_R", "DT_L", "DT_R", "LB_W", "LB_M", "CB_L", "CB_R", "CB_N", "S_F", "S_S"];
const KICKING_BOARD: readonly (readonly [LineupPick["spot"], keyof typeof SPECIAL_CHAIN])[] = [["K", "kicker"], ["P", "punter"], ["KR", "returner"]];

/** Spots that are one job under two names: a man listed at one does not fill in at the other. */
const SAME_JOB: Readonly<Partial<Record<Position, readonly Position[]>>> = {
  DE: ["OLB"], DT: ["NT"], OLB: ["MLB", "ILB"], MLB: ["ILB", "OLB"], FS: ["SS"], SS: ["FS"],
};

/**
 * Who takes the field for this team in its next game, spot by spot, from the people as they are: the men the
 * plays' own binding (`@ff/playbook`) sends out in the two packages the callers use the most (three receivers,
 * a tight end and a back; the nickel), with a spot left empty where it would throw.
 */
export function nextLineup(team: Team, players: readonly PlayerState[]): LineupPick[] {
  const byId = new Map(players.map((p) => [String(p.bio.id), p]));
  const available = new Set(team.roster.map(String).filter((id) => { const p = byId.get(id); return p !== undefined && canPlay(p); }));
  const roster: WeekRoster = { team: team.id, season: 0, week: 0, available, source: "SEASON_AVAILABILITY", unavailableCount: team.roster.length - available.size };
  const chart = weekDepthChart(team, roster);
  const offense = offenseOnPaper("11", chart);
  const defense = defenseOnPaper("NICKEL", chart);
  const kicking = fill(chart, () => {});
  const pick = (unit: LineupPick["unit"], spot: LineupPick["spot"], player: PlayerId | undefined): LineupPick => {
    if (player === undefined) return { unit, spot, fillsIn: false };
    const listed = byId.get(String(player))!.bio.position;
    return { unit, spot, player, fillsIn: spot !== "KR" && spot !== listed && !SAME_JOB[spot]?.includes(listed) };
  };
  return [
    ...OFFENSE_BOARD.map((role) => pick("OFFENSE", OFFENSE_ROLE_POSITION[role], offense[role])),
    ...DEFENSE_BOARD.map((role) => pick("DEFENSE", DEFENSE_ROLE_POSITION[role], defense[role])),
    ...KICKING_BOARD.map(([spot, role]) => pick("SPECIAL_TEAMS", spot, kicking[role][0])),
  ];
}

export interface TeamSnapshotResult {
  readonly snapshot: TeamSnapshot;
  /** The filtered chart the play corpus binds its roles against. Same chart, same week. */
  readonly depthChart: DepthChart;
}

export function buildTeamSnapshot(
  index: LeagueIndex,
  roster: WeekRoster,
): TeamSnapshotResult {
  const team = index.teams.get(String(roster.team));
  if (team === undefined) {
    throw new RosterUnavailableError(`no team ${String(roster.team)} in league ${index.league.id}`);
  }
  const chart = weekDepthChart(team, roster);

  const filled = fill(chart, ({ what, chain }, placed) => {
    throw new RosterUnavailableError(
      `${String(team.id)} cannot field a ${what}: tried ${chain.join(", ")}, ` +
        `${placed} players already placed. An availability-matched replay that cannot field ` +
        `eleven men is a data problem, not a simulation to approximate around.`,
      chain[0],
    );
  });
  // `nobody` threw for any place left empty, so every one holds a man.
  const all = (role: Role): PlayerId[] => filled[role] as PlayerId[];
  const one = (role: Role): PlayerId => all(role)[0]!;

  const offense: OffensivePersonnel = {
    quarterback: one("quarterback"),
    runningBack: one("runningBack"),
    receivers: all("receiver"),
    tightEnd: one("tightEnd"),
    leftTackle: one("leftTackle"),
    leftGuard: one("leftGuard"),
    center: one("center"),
    rightGuard: one("rightGuard"),
    rightTackle: one("rightTackle"),
  };

  const defense: DefensivePersonnel = {
    edges: all("edge"),
    interior: all("interior"),
    linebackers: all("linebacker"),
    corners: all("corner"),
    safeties: all("safety"),
  };

  const specialTeams: SpecialTeamsPersonnel = {
    kicker: one("kicker"),
    punter: one("punter"),
    returner: one("returner"),
  };

  const players: Record<string, PlayerState> = {};
  for (const id of team.roster) {
    if (!roster.available.has(String(id))) continue;
    const player = index.players.get(String(id));
    if (player === undefined) {
      throw new RosterUnavailableError(
        `${String(team.id)} rosters ${String(id)}, who is not in league ${index.league.id}'s player list`,
      );
    }
    players[String(id)] = player;
  }

  return {
    snapshot: { team: team.id, players, offense, defense, specialTeams },
    depthChart: chart,
  };
}

export interface GameSnapshotResult {
  readonly snapshot: GameSnapshot;
  readonly homeDepthChart: DepthChart;
  readonly awayDepthChart: DepthChart;
}

export function buildGameSnapshot(
  index: LeagueIndex,
  at: CalendarStamp,
  home: WeekRoster,
  away: WeekRoster,
): GameSnapshotResult {
  const h = buildTeamSnapshot(index, home);
  const a = buildTeamSnapshot(index, away);
  return {
    snapshot: { at, home: h.snapshot, away: a.snapshot },
    homeDepthChart: h.depthChart,
    awayDepthChart: a.depthChart,
  };
}
