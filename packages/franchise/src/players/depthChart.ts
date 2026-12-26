/**
 * The weekly depth chart, set by each head coach's style (ADR-087 §3.1, F3; labels E5).
 *
 * On each week's last day every team's chart is rebuilt from its roster: every available player (no
 * injury, or one he plays through) at his `bio.position`, players who are out left off. The head
 * coach names the starters (franchise's `STARTERS` per position); below them the order is his
 * coordinators' read. Ties go by id.
 *
 * **A lineup set by hand** (ADR-110; `orderRules.ts`): a position the user holds is not the head
 * coach's to decide. Its line is the user's order, hurt men passed over and back in their places when
 * fit, and its changes are labelled as his (`decidedBy: "HUMAN"`). A man an order gives a job
 * elsewhere in his unit is away from his other positions: the staff fill in for him without a label
 * and give him his place back when he returns. A team without orders is untouched by any of this.
 *
 * - **Grades** (kept in memory, last four each). A game grade from this week's who-played report
 *   (P4): his contests won against lost, pulled toward even when the sample is small or he played
 *   few snaps; 50 is even. A practice grade every week his team practises, for every healthy rostered
 *   player, so a backup who seldom plays is still seen: his position overall plus seeded noise.
 *   Grades are dropped in offseason weeks with no practice, so camp starts fresh.
 * - **The coordinators' read** of a player: his position overall through a blur set by the side's
 *   coordinator's `talentEvaluation` (OC offence, DC defence, STC for K/P/LS; absent = 50), drawn once
 *   per coordinator, player and season (ADR-080 Q6's lens), blended with how he has looked lately
 *   (his practice grades, with those ratings counted as a couple of weeks of them, shifted by his
 *   game grades).
 * - **The head coach decides** with his leanings (`teamLineup`): his own weight on recent looks
 *   (`form`), a bonus for veterans (`veteran`), and the margin a challenger must beat an incumbent by
 *   (`incumbent`). In a declared battle the margin is small. A fiery coach's quick hook benches a
 *   starter after one bad game.
 * - **Open competition.** At camp a spot the coordinator rates close is declared open; a coach who
 *   leans hard to incumbents rarely sees one as close. A coach who plays who looks best (`form` of
 *   `COACH.formCoachFrom` or more) opens every spot at camp and keeps them open all season. A battle
 *   ends when the coach names a starter: at the end of preseason, or for a form coach when the
 *   season is over.
 * - **Labels** come from what the player can see (his own grades, his injury, whether the spot was
 *   declared open: a benching in a declared battle is open competition, whoever the challenger is,
 *   so on a form coach's team every one is), never the coach's private read, and set the morale each
 *   change costs (`MORALE_HIT`), scaled by the player's true `volatility`. The strain a sudden demotion puts on his view of his coach (F3)
 *   waits for players' views (ADR-084's later step); E5's `DEPTH_CHART_CHANGED` is the record it will read.
 *
 * When the head coach decides: in camp, preseason and the regular season, for every team; in the
 * playoffs, for the teams that played that week (a team knocked out, or on a bye, keeps its
 * starters). In the offseason the starters are kept. Injuries move the chart at any time (injury
 * cover, a starter's return), and a spot left by a player who has gone (released, traded, moved to
 * another position) is filled without a label, since nobody lost it.
 *
 * The incumbents are the starters this step named last week (`memory.weeksInJob`), so another step
 * re-sorting a chart (cut-down day) does not change who holds a job; in the first week, the current
 * chart's order.
 *
 * This is a COACH-authority decision (Iron Rule 6), made by the computer for every team, the owner's
 * included while the staff sets his chart (`decidedBy: "NPC"`). Pure: same inputs, same output. Every
 * draw is forked from the season seed by what it is for, so a resumed run draws what a straight run draws.
 */
import {
  attrId, createRng, getAttr, positionOverall, stampToString,
  type CalendarPhase, type CalendarStamp, type DepthChartSituation, type FranchiseEvent, type GameParticipation, type LeagueRules,
  type PlayerId, type PlayerState, type Position, type StaffState, type Team, type TeamId,
} from "@ff/contracts";
import { phaseWeeks } from "../calendar/clock.js";
import { STARTERS } from "../draft/board.js";
import { clamp, currentJob, normal, seatOf } from "../staff/world.js";
import { isAvailable } from "./injuries.js";
import { hasQuickHook, headCoachOf, teamLineup, type Lineup } from "./lineup.js";
import {
  POSITIONS, SIDE_SEAT, awayBy, battleWinner, byId, byRead as sortByRead, cleanOrders, handOutJobs, nobodyAway, onRecord, orderOf, settle, sideOf, unitOf,
  yourLine, type Away, type OrderList,
} from "./orderRules.js";
import type { InjuredStarter, PlayerMemory, PositionBattle, TeamOrders } from "./types.js";
import { LINEUP_HOPES } from "../winNow/lineupHopes.js";

export interface DepthWeekInput {
  /** The week's last day. */
  readonly at: CalendarStamp;
  readonly rules: LeagueRules;
  readonly seed: string;
  readonly teams: readonly Team[];
  readonly players: readonly PlayerState[];
  readonly staff?: readonly StaffState[];
  readonly memory: PlayerMemory;
  /** This week's who-played reports (every game), for game grades. */
  readonly reports: readonly GameParticipation[];
  /** The owner's team: even leanings until ADR-083's trait; decided "NPC" while the staff sets it. */
  readonly ownerTeam?: TeamId;
  /**
   * ADR-094 §9: each computer head coach's lineup mood for the week, by team (`lineupHopes`), read in
   * the regular season only. Absent: nobody's leanings move.
   */
  readonly hopes?: ReadonlyMap<string, WeekHope>;
  /**
   * ADR-105 §4: the men kept off the chart this week by a camp stance (`offChartForStances`), read as a man
   * who is out is: not fit, so his backup takes the snaps (an incumbent's place waits for him as an injured
   * starter's does), and no practice grade. Absent: nobody.
   */
  readonly out?: ReadonlySet<string>;
  /**
   * ADR-105 §5: the men a head coach promised playing time after a trade request's talk (`promisedPlayingTime`),
   * with the points his promise adds to his view of each (`look().view`), so a promised man wins a close spot.
   * Absent: nobody.
   */
  readonly promised?: ReadonlyMap<string, number>;
}

/** ADR-094 §9: what a head coach's read of his hopes does to his lineup this week. */
export interface WeekHope {
  readonly veteranDrop: number;
  readonly youthLook: boolean;
  readonly shakeUp: boolean;
}

export interface DepthWeekResult {
  /** New depth charts; a team whose chart did not change is the same object. */
  readonly teams: Team[];
  /** Same order; morale moved (`condition.morale`, -100..100). Unchanged players are the same objects. */
  readonly players: PlayerState[];
  readonly events: FranchiseEvent[];
  readonly memory: PlayerMemory;
}

// ─── Tables (every number CHOSEN, tuned in D5 unless marked) ──────────────────────────────────────

/** The random stream for practice grades and the coordinators' blur. */
export const DEPTH_STREAM = "franchise:depth";

/**
 * The coordinators' blur on a player's position overall: one standard deviation, in rating points,
 * = min + span × (1 − talentEvaluation / 100). The shape of ADR-080 Q6's interview lens; the sizes are
 * CHOSEN for player ratings (a typical coordinator, 50, misreads by about 3 points).
 */
export const READ_BLUR = {
  min: 1,
  span: 4,
  /** The skill read for a seat with nobody in it (the brief: "absent = 50", a typical coordinator). */
  absentSkill: 50,
} as const;

/** `READ_BLUR`'s standard deviation for one coordinator, or for an empty seat. */
export function readSd(coordinator: StaffState | undefined): number {
  const skill = coordinator?.attributes["talentEvaluation"] ?? READ_BLUR.absentSkill;
  return READ_BLUR.min + READ_BLUR.span * (1 - skill / 100);
}

/**
 * How far a coordinator misreads a player this season (§7): `readSd` × a seeded normal draw, the
 * same all season for the same coordinator (or empty seat) and player. The depth chart's read and the
 * emergency signings' read both use it, so neither reads truth.
 *
 * `awayAt` gives a second draw, one for each position: how far he further misjudges the man somewhere
 * he does not play (H17). Only what `lineupOrders` shows uses it; it decides nobody's place.
 */
export function readBlur(input: {
  readonly seed: string; readonly at: CalendarStamp; readonly team: TeamId; readonly seat: "OC" | "DC" | "STC";
  readonly coordinator: StaffState | undefined; readonly player: PlayerId; readonly awayAt?: Position;
}): number {
  const { seed, at, team, seat, coordinator, player, awayAt } = input;
  const lens = coordinator ? String(coordinator.id) : `${String(team)}:${seat}`;
  const key = awayAt === undefined
    ? `blur/${at.season}/${lens}/${String(player)}`
    : `away/${at.season}/${lens}/${String(player)}/${awayAt}`;
  return readSd(coordinator) * normal(createRng(seed, DEPTH_STREAM).fork(key));
}

/** How grades are made and kept. CHOSEN, except where marked. */
export const GRADES = {
  /** The grade scale, 0..100 (a practice grade is on the rating scale), and an even game's grade on it. Scale, not tuned. */
  min: 0,
  max: 100,
  even: 50,
  /** Weeks of grades kept, each kind: "the last four weeks" (ADR-087 §3.1, ruled). */
  keep: 4,
  /** One standard deviation of a week's practice look about his position overall, rating points. */
  practiceNoiseSd: 4,
  /** Game-grade points either side of 50 for winning (or losing) every contest of a full game. */
  gameSpread: 50,
  /** Even contests added to his own when grading a game, so a small sample stays near 50. */
  gamePriorContests: 4,
  /** Snaps for a full-weight game grade, by his side of the ball; fewer snaps pull the grade toward 50. */
  fullSnaps: { offense: 40, defense: 40, special: 10 },
  /** Decimal places a grade keeps, so saves stay tidy. */
  decimals: 1,
} as const;

/** How recent form enters the read and the head coach's view, and when a player sees his own form drop. CHOSEN. */
export const FORM = {
  /** Rating points a run of perfect game grades (100 against an even 50) adds to how he looks. */
  gamePoints: 4,
  /** Weeks of practice his blurred ratings count for in how he looks, so one week's practice does not outweigh them. */
  priorWeeks: 2,
  /** The coordinators' weight on recent looks against the blurred ratings, 0..1. */
  readWeight: 0.5,
  /** The head coach's weight on recent looks = coachMin + coachSpan × form leaning / 100. */
  coachMin: 0.2,
  coachSpan: 0.7,
  /** A game grade at or below this is a bad game: the fiery coach's hook, and the player sees his form drop. */
  badGame: 35,
  /** Game-grade points his newest grades sit below his earlier ones for his form to have dropped. */
  gameDrop: 10,
  /** The same for practice grades, in rating points. */
  practiceDrop: 6,
  /** Grades needed before a drop can show: game grades, and practice grades (three, so one noisy week is not a drop). */
  gameDropGrades: 2,
  practiceDropGrades: 3,
  /** The newest grades compared with the ones before them (one when only two are kept). */
  recentGrades: 2,
} as const;

/** How the head coach decides. CHOSEN. */
export const COACH = {
  /** Rating points a challenger must beat an incumbent by = incumbentMin + incumbentSpan × incumbent leaning / 100. */
  incumbentMin: 0.5,
  incumbentSpan: 5,
  /** The margin between two players in a declared battle (or on a form coach's team): a little, so they do not swap on noise alone. */
  openMargin: 0.5,
  /** Rating points a veteran is worth to him = veteranPoints × veteran leaning / 100. */
  veteranPoints: 3,
  /** A veteran: this many credited seasons (ADR-085 K5), or, where they are not kept, this age. From the ADR-087 build brief. */
  veteranSeasons: 4,
  veteranAge: 27,
  /** Fiery: after a bad game the challenger may be this many points worse and still take the job. */
  quickHookPoints: 2,
  /** A form leaning of this or more opens every spot at camp and keeps it open all season. */
  formCoachFrom: 70,
  /** Camp: a spot is declared open when the coordinator's read has the two within closeMax × (1 − incumbent leaning / 100) points. */
  closeMax: 3,
} as const;

/**
 * Morale (-100..100) the player who loses the spot takes, by situation (E5). CHOSEN, ordered as
 * ruled (F3): open competition and a kept-after-injury both hurt less than a sudden demotion.
 */
export const MORALE_HIT: Readonly<Record<DepthChartSituation, number>> = {
  OPEN_COMPETITION: -2,
  INJURY_COVER: 0,
  STARTER_RETURNS: -1,
  KEPT_AFTER_INJURY: -4,
  FORM: -5,
  SUDDEN: -10,
  // ADR-094 W3: benched for a younger man in a lost season, and benched in a desperate shake-up.
  YOUTH_LOOK: -6,
  SHAKE_UP: -8,
};

/** The rest of the morale step. CHOSEN, except where marked. */
export const MORALE = {
  /** The lift for the player who gains a spot. */
  lift: 2,
  /** Every delta × (volatilityBase + volatility / 100) (the registry's "rate morale moves in both directions"). */
  volatilityBase: 0.5,
  /** Volatility read when a player has none. */
  typicalVolatility: 50,
  decimals: 2,
  /** PlayerCondition's range (contracts). */
  min: -100,
  max: 100,
} as const;

// ─── The calendar and the sides ───────────────────────────────────────────────────────────────

export { SIDE_SEAT, sideOf, type Side } from "./orderRules.js";

/** Weeks a team in its year practises (§3's table); in the playoffs, only the teams that played that week (see `weekGrades`). */
const PRACTICE_PHASES: ReadonlySet<CalendarPhase> = new Set(["OFF_ROOKIES_OTAS", "TRAINING_CAMP", "PRESEASON", "REGULAR_SEASON", "PLAYOFFS"]);
/** Weeks the head coach names his starters. */
const DECIDING_PHASES: ReadonlySet<CalendarPhase> = new Set(["TRAINING_CAMP", "PRESEASON", "REGULAR_SEASON", "PLAYOFFS"]);
/** Camp and preseason: every non-injury change is open competition. */
export const OPEN_PHASES: ReadonlySet<CalendarPhase> = new Set(["TRAINING_CAMP", "PRESEASON"]);
/** Mid-season, where a benching can be sudden. */
const SEASON_PHASES: ReadonlySet<CalendarPhase> = new Set(["REGULAR_SEASON", "PLAYOFFS"]);

// ─── Small helpers ────────────────────────────────────────────────────────────────────────────

const mean = (xs: readonly number[]) => xs.reduce((s, x) => s + x, 0) / xs.length;
const roundTo = (x: number, decimals: number) => {
  const k = 10 ** decimals;
  return Math.round(x * k) / k;
};
const keepLast = (xs: number[]) => xs.slice(-GRADES.keep);

/** The highest-scoring id, ties to the lower id. Undefined when there are none. */
function bestOf(ids: readonly string[], score: (id: string) => number): string | undefined {
  let best: string | undefined;
  for (const id of ids) {
    if (best === undefined) { best = id; continue; }
    const d = score(id) - score(best);
    if (d > 0 || (d === 0 && byId(id, best) < 0)) best = id;
  }
  return best;
}

/** A veteran (§3.1): credited seasons when kept, else age. */
export function isVeteran(p: PlayerState): boolean {
  const seasons = p.bio.creditedSeasons;
  return seasons !== undefined ? seasons >= COACH.veteranSeasons : p.bio.age >= COACH.veteranAge;
}

/** Has his own form dropped, as he can see it: a bad last game, or his newest grades well below his earlier ones. */
export function formDropped(grades: { readonly game: readonly number[]; readonly practice: readonly number[] } | undefined): boolean {
  if (!grades) return false;
  const lastGame = grades.game[grades.game.length - 1];
  if (lastGame !== undefined && lastGame <= FORM.badGame) return true;
  return fell(grades.game, FORM.gameDropGrades, FORM.gameDrop) || fell(grades.practice, FORM.practiceDropGrades, FORM.practiceDrop);
}

/** The newest grades (`FORM.recentGrades`, fewer when few are kept) sit at least `drop` below the ones before them. */
function fell(series: readonly number[], least: number, drop: number): boolean {
  if (series.length < Math.max(2, least)) return false;
  const recent = Math.min(FORM.recentGrades, series.length - 1);
  return mean(series.slice(0, -recent)) - mean(series.slice(-recent)) >= drop;
}

// ─── Grades ───────────────────────────────────────────────────────────────────────────────────

interface GameLine { snaps: number; won: number; lost: number }

/** This week's snaps and contests by player, over every game he played. */
function gameLines(reports: readonly GameParticipation[]): Map<string, GameLine> {
  const lines = new Map<string, GameLine>();
  for (const r of reports) {
    const line = lines.get(String(r.player)) ?? { snaps: 0, won: 0, lost: 0 };
    line.snaps += r.snaps.offense + r.snaps.defense + r.snaps.special;
    for (const c of r.contests) { line.won += c.won; line.lost += c.lost; }
    lines.set(String(r.player), line);
  }
  return lines;
}

/** A game grade, 0..100 (50 = even): contests won against lost, pulled toward even by a small sample or few snaps. */
export function gameGrade(line: { readonly snaps: number; readonly won: number; readonly lost: number }, position: Position): number {
  const weight = Math.min(1, line.snaps / GRADES.fullSnaps[sideOf(position)]);
  const share = (line.won - line.lost) / (line.won + line.lost + GRADES.gamePriorContests);
  return roundTo(clamp(GRADES.even + GRADES.gameSpread * share * weight, GRADES.min, GRADES.max), GRADES.decimals);
}

/** A practice grade: how good he looked this week, his position overall plus seeded noise. */
export function practiceGrade(p: PlayerState, seed: string, at: CalendarStamp): number {
  const rng = createRng(seed, DEPTH_STREAM).fork(`practice/${stampToString(at)}/${String(p.bio.id)}`);
  const look = positionOverall(p.bio.position, p.attributes.values) + GRADES.practiceNoiseSd * normal(rng);
  return roundTo(clamp(look, GRADES.min, GRADES.max), GRADES.decimals);
}

/**
 * This week's grades for every rostered player, added to the last four kept. A player who has left
 * every roster is forgotten; in an offseason week with no practice everyone is. In the playoffs only
 * the teams that played that week practise here: the step cannot tell a team on a bye from one
 * knocked out, so a bye team simply keeps last week's grades.
 */
function weekGrades(
  input: DepthWeekInput, players: ReadonlyMap<string, PlayerState>, lines: ReadonlyMap<string, GameLine>, played: ReadonlySet<string>,
): { grades: PlayerMemory["grades"]; gameThisWeek: Map<string, number> } {
  const { at, seed } = input;
  const practiceWeek = PRACTICE_PHASES.has(at.phase);
  const rostered = new Set(input.teams.flatMap((t) => t.roster.map(String)));
  const grades: PlayerMemory["grades"] = {};
  if (practiceWeek) for (const [id, g] of Object.entries(input.memory.grades)) if (rostered.has(id)) grades[id] = g;
  const gameThisWeek = new Map<string, number>();
  for (const team of input.teams) {
    const practises = practiceWeek && (at.phase !== "PLAYOFFS" || played.has(String(team.id)));
    for (const pid of team.roster) {
      const id = String(pid);
      const p = players.get(id);
      if (!p || p.bio.draft === "PROSPECT") continue;
      const line = lines.get(id);
      const game = line && line.snaps > 0 ? gameGrade(line, p.bio.position) : undefined;
      const practice = practises && p.condition.injury === undefined && input.out?.has(id) !== true ? practiceGrade(p, seed, at) : undefined;
      if (game === undefined && practice === undefined) continue;
      if (game !== undefined) gameThisWeek.set(id, game);
      const was = grades[id] ?? { game: [], practice: [] };
      grades[id] = {
        game: game === undefined ? was.game : keepLast([...was.game, game]),
        practice: practice === undefined ? was.practice : keepLast([...was.practice, practice]),
      };
    }
  }
  return { grades, gameThisWeek };
}

// ─── One team ─────────────────────────────────────────────────────────────────────────────────

/** Everything one team's week reads and writes. */
interface TeamWeek {
  readonly input: DepthWeekInput;
  readonly team: Team;
  readonly lineup: Lineup;
  /** A form coach: every spot open all season. */
  readonly formCoach: boolean;
  readonly quickHook: boolean;
  /** Does the head coach name his starters this week? */
  readonly deciding: boolean;
  readonly grades: PlayerMemory["grades"];
  readonly gameThisWeek: ReadonlyMap<string, number>;
  /** The working players: morale moves replace entries. */
  readonly players: Map<string, PlayerState>;
  readonly events: FranchiseEvent[];
  readonly battles: PositionBattle[];
  readonly injuredStarters: InjuredStarter[];
  readonly weeksInJob: Record<string, number>;
  /** Positions where last week's starters are on record (`memory.weeksInJob`), even if they have since gone. */
  readonly recorded: ReadonlySet<string>;
  /** The roster by `bio.position`, in roster order (prospects left out). */
  readonly byPosition: ReadonlyMap<Position, readonly string[]>;
  /** How each player looks to the coordinators (`read`) and to the head coach (`view`), in rating points. */
  readonly look: (id: string) => { read: number; view: number };
  /** ADR-094 §9: a younger close challenger gets the spot this week. */
  readonly youthLook: boolean;
  /** ADR-110: the user's orders for this team (empty: none), and the men they take from a position. */
  readonly orders: OrderList;
  readonly away: Away;
  /** ADR-094 §9: the starter this week's shake-up benches, if any (one a team). */
  shake?: { position: Position; starter: string } | undefined;
}

/**
 * How one man looks (ADR-087 §3.1): his position overall plus the coordinator's blur, blended with how
 * he has looked lately (practice grades, the blurred ratings counting as `FORM.priorWeeks` weeks of
 * them, shifted by game grades). `read` is the coordinators' weight on recent looks (`FORM.readWeight`);
 * `view` the head coach's (`coachWeight`) plus the veteran bonus. Shared with the snap plan, so both read alike.
 */
export function lookOf(
  p: PlayerState, blurPoints: number, g: { readonly game: readonly number[]; readonly practice: readonly number[] } | undefined,
  coachWeight: number, veteranPoints: number,
): { read: number; view: number } {
  const rating = positionOverall(p.bio.position, p.attributes.values) + blurPoints;
  const seenPractice = g ? g.practice : [];
  const practice = (seenPractice.reduce((sum, x) => sum + x, 0) + FORM.priorWeeks * rating) / (seenPractice.length + FORM.priorWeeks);
  const game = g && g.game.length > 0 ? FORM.gamePoints * (mean(g.game) - GRADES.even) / (GRADES.max - GRADES.even) : 0;
  const looks = practice + game;
  return {
    read: (1 - FORM.readWeight) * rating + FORM.readWeight * looks,
    view: (1 - coachWeight) * rating + coachWeight * looks + (isVeteran(p) ? veteranPoints : 0),
  };
}

function makeTeamWeek(
  input: DepthWeekInput, team: Team, seats: ReadonlyMap<string, StaffState>,
  shared: Omit<TeamWeek, "input" | "team" | "lineup" | "formCoach" | "quickHook" | "deciding" | "recorded" | "byPosition" | "look" | "youthLook" | "orders" | "away" | "shake">,
  played: ReadonlySet<string>,
): TeamWeek {
  const { at, seed, ownerTeam } = input;
  const owner = ownerTeam !== undefined && team.id === ownerTeam;
  // ADR-094 §9: in the regular season a coach's read of his hopes moves two of his leanings for the week.
  const hope = at.phase === "REGULAR_SEASON" && !owner ? input.hopes?.get(String(team.id)) : undefined;
  const base = teamLineup(team.id, input.staff, seed, ownerTeam);
  const lineup: Lineup = hope ? {
    ...base,
    veteran: Math.max(0, base.veteran - hope.veteranDrop),
    incumbent: hope.shakeUp ? base.incumbent * LINEUP_HOPES.shakeIncumbent : base.incumbent,
  } : base;
  const coachWeight = FORM.coachMin + FORM.coachSpan * lineup.form / 100;
  const veteranPoints = COACH.veteranPoints * lineup.veteran / 100;

  const blur = (p: PlayerState) => {
    const seat = SIDE_SEAT[sideOf(p.bio.position)];
    return readBlur({ seed, at, team: team.id, seat, coordinator: seats.get(`${String(team.id)}/${seat}`), player: p.bio.id });
  };
  const seen = new Map<string, { read: number; view: number }>();
  const look = (id: string) => {
    const known = seen.get(id);
    if (known) return known;
    const p = shared.players.get(id)!;
    const base = lookOf(p, blur(p), shared.grades[id], coachWeight, veteranPoints);
    // ADR-105 §5: a head coach's promise of playing time moves his own view of the man, not his coordinators' read.
    const promise = input.promised?.get(id);
    const v = promise === undefined ? base : { read: base.read, view: base.view + promise };
    seen.set(id, v);
    return v;
  };

  const byPosition = new Map<Position, string[]>();
  for (const pid of team.roster) {
    const p = shared.players.get(String(pid));
    if (!p || p.bio.draft === "PROSPECT") continue;
    const list = byPosition.get(p.bio.position);
    if (list) list.push(String(pid));
    else byPosition.set(p.bio.position, [String(pid)]);
  }
  const prefix = `${String(team.id)}/`;
  const recorded = new Set(Object.keys(input.memory.weeksInJob).filter((k) => k.startsWith(prefix)).map((k) => k.slice(prefix.length).split("/")[0]!));

  // ADR-110: men who have left the roster go from the orders, and this week's fit men get their jobs.
  const onRoster = new Set(team.roster.map(String));
  const orders = cleanOrders(input.memory.orders?.[String(team.id)]?.set ?? [], (id) => onRoster.has(id));
  const fit = (id: string) => isAvailable(shared.players.get(id)!) && input.out?.has(id) !== true;
  const away = orders.length === 0 ? nobodyAway : awayBy(handOutJobs(orders, fit, (id) => shared.players.get(id)?.bio.position));

  return {
    ...shared, input, team, lineup, look, recorded, byPosition, orders, away,
    youthLook: hope?.youthLook === true,
    formCoach: lineup.form >= COACH.formCoachFrom,
    quickHook: !owner && hasQuickHook(headCoachOf(team.id, input.staff)),
    deciding: DECIDING_PHASES.has(at.phase) && (at.phase !== "PLAYOFFS" || played.has(String(team.id))),
  };
}

/** What a labelled change writes to: the team, the working players and the events. */
export type Labeled = Pick<TeamWeek, "players" | "events"> & { readonly team: Pick<Team, "id"> };

/** Move a player's morale by a situation's amount, scaled by his true volatility, and say so. */
function moveMorale(t: Labeled, id: string, amount: number, reason: DepthChartSituation): void {
  if (amount === 0) return;
  const p = t.players.get(id)!;
  const volatility = getAttr(p.attributes.values, attrId("volatility"), MORALE.typicalVolatility);
  const delta = roundTo(amount * (MORALE.volatilityBase + volatility / 100), MORALE.decimals);
  if (delta === 0) return;
  const morale = roundTo(clamp(p.condition.morale + delta, MORALE.min, MORALE.max), MORALE.decimals);
  t.players.set(id, { ...p, condition: { ...p.condition, morale } });
  t.events.push({ type: "MORALE_CHANGED", payload: { player: p.bio.id, delta, reason } });
}

/** A labelled chart change (E5), then its morale: the hit for the one who lost the spot, the lift for the one who gained it. */
export function change(
  t: Labeled, position: Position, situation: DepthChartSituation, up: string | undefined, down: string | undefined,
  decidedBy: "NPC" | "HUMAN" = "NPC",
): void {
  const pid = (id: string): PlayerId => t.players.get(id)!.bio.id;
  t.events.push({
    type: "DEPTH_CHART_CHANGED",
    payload: {
      team: t.team.id, position,
      ...(up !== undefined ? { up: pid(up) } : {}),
      ...(down !== undefined ? { down: pid(down) } : {}),
      situation, authority: "COACH", decidedBy,
    },
  });
  if (down !== undefined) moveMorale(t, down, MORALE_HIT[situation], situation);
  if (up !== undefined) moveMorale(t, up, MORALE.lift, situation);
}

/** Can he play this week: not out hurt, and not kept off the chart by a camp stance (ADR-105 §4, `DepthWeekInput.out`). */
function fitThisWeek(t: TeamWeek, id: string): boolean {
  return isAvailable(t.players.get(id)!) && t.input.out?.has(id) !== true;
}

/** One position's week: who starts, the order below, and every labelled change. Returns the new chart. */
function positionWeek(t: TeamWeek, position: Position): PlayerId[] {
  const { team, input } = t;
  const { at, rules, memory } = input;
  const n = STARTERS[position];
  const here = t.byPosition.get(position) ?? [];
  const onRoster = new Set(here);
  // ADR-110: a man an order has taken elsewhere is not available here, though he is neither hurt nor benched.
  const away = t.away(position);
  const available = here.filter((id) => fitThisWeek(t, id) && !away.has(id));
  const isFit = new Set(available);
  const byRead = (ids: readonly string[]) => sortByRead(ids, (id) => t.look(id).read);
  const chartOf = (slots: readonly (string | undefined)[]) => {
    const starters = slots.filter((id): id is string => id !== undefined);
    const rest = byRead(available.filter((id) => !starters.includes(id)));
    return [...starters, ...rest].map((id) => t.players.get(id)!.bio.id);
  };
  if (n === 0) return chartOf([]);

  const jobKey = (id: string) => `${String(team.id)}/${position}/${id}`;
  const oldChart = (team.depthChart[position] ?? []).map(String).filter((id) => onRoster.has(id));
  const chartIndex = (id: string) => { const i = oldChart.indexOf(id); return i < 0 ? Number.MAX_SAFE_INTEGER : i; };
  const held = here.filter((id) => memory.weeksInJob[jobKey(id)] !== undefined).sort((a, b) => chartIndex(a) - chartIndex(b) || byId(a, b));
  const incumbents = (t.recorded.has(position) ? held : oldChart).slice(0, n);

  // Slots: each incumbent keeps his slot while fit; an injured one leaves a hole for his cover.
  const slots: (string | undefined)[] = incumbents.map((id) => (isFit.has(id) ? id : undefined));
  const placed = new Set<string>();
  const benched = new Set<string>();
  const battle = memory.battles.find((b) => b.team === team.id && b.position === position);
  const inBattle = (b: PositionBattle | undefined, ...ids: string[]) => b !== undefined && ids.every((id) => b.players.map(String).includes(id));
  const challengers = () => available.filter((id) => !slots.includes(id));
  const free = () => { const i = slots.indexOf(undefined); return i >= 0 ? i : slots.length < n ? slots.length : -1; };

  // 1. Starters back from injury: their job back (STARTER_RETURNS) or the cover keeps it (KEPT_AFTER_INJURY).
  for (const entry of memory.injuredStarters) {
    if (entry.team !== team.id || entry.position !== position) continue;
    const back = String(entry.player);
    if (!onRoster.has(back)) continue;
    const { moved, ...injured } = entry;
    if (away.has(back)) { t.injuredStarters.push({ ...injured, moved: true }); continue; }
    if (!isFit.has(back)) { t.injuredStarters.push(injured); continue; }
    if (slots.includes(back)) continue;
    const cover = String(entry.cover);
    if (moved) {
      // Given back by the orders: his place from his cover (else a free one, else the weakest), and nothing to tell.
      const unsettled = slots.filter((id): id is string => id !== undefined && !placed.has(id));
      let i = unsettled.includes(cover) ? slots.indexOf(cover) : free();
      const target = i >= 0 ? undefined : bestOf(unsettled, (id) => -t.look(id).view);
      if (target !== undefined) i = slots.indexOf(target);
      if (i < 0) { t.injuredStarters.push(entry); continue; }
      const out = slots[i];
      if (out !== undefined) benched.add(out);
      slots[i] = back; placed.add(back);
      continue;
    }
    // A free place first (the place of a starter hurt this week, or one never filled): nobody loses it.
    const hole = slots.indexOf(undefined);
    if (hole >= 0 || slots.length < n) {
      if (hole >= 0) slots[hole] = back;
      else slots.push(back);
      placed.add(back);
      change(t, position, "STARTER_RETURNS", back, undefined);
      continue;
    }
    // Else his cover, or (cover gone) the weakest starter; never one already settled this week.
    const unsettled = slots.filter((id): id is string => id !== undefined && !placed.has(id));
    const target = unsettled.includes(cover) ? cover : bestOf(unsettled, (id) => -t.look(id).view);
    // Every place was settled this week (another starter came back to it): his return is decided next week.
    if (target === undefined) { t.injuredStarters.push(entry); continue; }
    const margin = t.formCoach || inBattle(battle, back, target) ? COACH.openMargin : incumbentMargin(t);
    if (t.look(target).view > t.look(back).view + margin) {
      // The cover keeps the job: it is settled for the week.
      placed.add(target); benched.add(back);
      change(t, position, "KEPT_AFTER_INJURY", target, back);
    } else {
      slots[slots.indexOf(target)] = back; placed.add(back); benched.add(target);
      change(t, position, "STARTER_RETURNS", back, target);
    }
  }

  // 2. Starters hurt: the best of the rest moves up (INJURY_COVER), and the starter is remembered for his return.
  //    Where a starter back from injury has already taken the place (1.), he is the cover; his return said so.
  //    A starter who is away (ADR-110) is filled in for the same way, but without a label.
  incumbents.forEach((id, i) => {
    if (isFit.has(id)) return;
    const moved = away.has(id);
    const remember = (cover: string) => t.injuredStarters.push({
      team: team.id, position, player: t.players.get(id)!.bio.id, cover: t.players.get(cover)!.bio.id, since: at, ...(moved ? { moved } : {}),
    });
    const filler = slots[i];
    if (filler !== undefined) { remember(filler); return; }
    const cover = bestOf(challengers(), (c) => t.look(c).view);
    if (cover === undefined) return;
    slots[i] = cover; placed.add(cover);
    remember(cover);
    if (!moved) change(t, position, "INJURY_COVER", cover, id);
  });

  // 3. A spot left by a player who has gone, or never filled: the best of the rest, unlabelled.
  for (let i = free(); i >= 0; i = free()) {
    const next = bestOf(challengers(), (c) => t.look(c).view);
    if (next === undefined) break;
    slots[i] = next; placed.add(next);
  }

  // A starter hurt with nobody to cover him keeps his place on record (his weeks not counted), so
  // whoever can fill it later (an emergency signing) moves up as his cover and his return is labelled.
  incumbents.forEach((id, i) => {
    if (!isFit.has(id) && slots[i] === undefined) t.weeksInJob[jobKey(id)] = memory.weeksInJob[jobKey(id)] ?? 0;
  });

  // 4. Camp opens: declare the spot open where the coordinator rates two close (every spot, for a form coach).
  let open = battle;
  if (t.deciding && open === undefined && at.phase === "TRAINING_CAMP" && at.week === 1) {
    open = declareBattle(t, position, slots, byRead(challengers()));
  }

  // 5. The head coach's call on each healthy starter.
  if (t.deciding) decide(t, position, available, slots, placed, benched, open);

  // 6. A battle ends when he names a starter.
  if (open !== undefined) {
    const ends = !DECIDING_PHASES.has(at.phase)
      || (!t.formCoach && (SEASON_PHASES.has(at.phase) || (at.phase === "PRESEASON" && at.week >= phaseWeeks("PRESEASON", rules))));
    if (!ends) t.battles.push(open);
    else {
      const filled = slots.filter((id): id is string => id !== undefined);
      const starter = battleWinner(filled, open);
      if (starter !== undefined) {
        t.events.push({ type: "POSITION_BATTLE_ENDED", payload: { team: team.id, position, starter: t.players.get(starter)!.bio.id, authority: "COACH", decidedBy: "NPC" } });
      }
    }
  }

  for (const id of slots) if (id !== undefined) t.weeksInJob[jobKey(id)] = (memory.weeksInJob[jobKey(id)] ?? 0) + 1;
  return chartOf(slots);
}

/** Points a challenger must beat this coach's incumbent by. */
const incumbentMargin = (t: TeamWeek) => COACH.incumbentMin + COACH.incumbentSpan * t.lineup.incumbent / 100;

/**
 * At camp: a form coach opens every spot with more fit players than starters, the whole room in the
 * battle; any other coach opens a spot when his coordinator reads the weakest starter and the best of
 * the rest within his closeness, which shrinks as he leans to incumbents.
 */
function declareBattle(t: TeamWeek, position: Position, slots: readonly (string | undefined)[], rest: readonly string[]): PositionBattle | undefined {
  const starters = slots.filter((id): id is string => id !== undefined);
  if (starters.length === 0 || rest.length === 0) return undefined;
  let players: string[];
  if (t.formCoach) players = [...starters, ...rest];
  else {
    const weakest = bestOf(starters, (id) => -t.look(id).read)!;
    const challenger = rest[0]!;
    const close = COACH.closeMax * (1 - t.lineup.incumbent / 100);
    if (Math.abs(t.look(challenger).read - t.look(weakest).read) > close) return undefined;
    players = [weakest, challenger];
  }
  const ids = players.map((id) => t.players.get(id)!.bio.id);
  t.events.push({ type: "POSITION_BATTLE_DECLARED", payload: { team: t.team.id, position, players: ids, authority: "COACH", decidedBy: "NPC" } });
  return { team: t.team.id, position, players: ids, declared: t.input.at };
}

/**
 * The head coach's call: while the best challenger (by his view) beats the starter he would most
 * readily drop, by that starter's margin, they swap. The margin: small in a declared battle or on a
 * form coach's team, else his incumbent margin; after a bad game a fiery coach's hook turns it
 * against the starter. Players moved or kept this week stay where they are until next week.
 */
function decide(
  t: TeamWeek, position: Position, available: readonly string[], slots: (string | undefined)[], placed: Set<string>, benched: Set<string>,
  battle: PositionBattle | undefined,
): void {
  const { at } = t.input;
  const inBattle = (...ids: string[]) => battle !== undefined && ids.every((id) => battle.players.map(String).includes(id));
  for (let round = 0; round < slots.length; round++) {
    const challenger = bestOf(available.filter((id) => !slots.includes(id) && !benched.has(id)), (id) => t.look(id).view);
    if (challenger === undefined) return;
    const contestable = slots.filter((id): id is string => id !== undefined && !placed.has(id));
    // ADR-094 §9: in a lost season the spot is opened to a younger challenger.
    const youth = (id: string) => t.youthLook && younger(t, challenger, id);
    const keep = (id: string) => {
      const hooked = t.quickHook && (t.gameThisWeek.get(id) ?? Infinity) <= FORM.badGame;
      const margin = hooked ? -COACH.quickHookPoints
        : t.formCoach || inBattle(id, challenger) || youth(id) ? COACH.openMargin
        : incumbentMargin(t);
      return t.look(id).view + margin;
    };
    const starter = bestOf(contestable, (id) => -keep(id));
    if (starter === undefined || t.look(challenger).view <= keep(starter)) break;
    slots[slots.indexOf(starter)] = challenger;
    placed.add(challenger); benched.add(starter);
    // The label is what the benched player can see: a spot declared open (on a form coach's team every
    // spot, all season, whoever the challenger is), else a lost season's look at a younger man, else his own form.
    const situation: DepthChartSituation = OPEN_PHASES.has(at.phase) || battle !== undefined ? "OPEN_COMPETITION"
      : youth(starter) ? "YOUTH_LOOK"
      : formDropped(t.grades[starter]) ? "FORM"
      : "SUDDEN";
    change(t, position, situation, challenger, starter);
  }
  // ADR-094 §9: the shake-up's starter, if he is still in place, goes for the closest challenger.
  const shake = t.shake;
  if (shake === undefined || shake.position !== position || !slots.includes(shake.starter) || placed.has(shake.starter)) return;
  const challenger = bestOf(available.filter((id) => !slots.includes(id) && !benched.has(id)), (id) => t.look(id).view);
  if (challenger === undefined || t.look(challenger).view < t.look(shake.starter).view - LINEUP_HOPES.shakeClose) return;
  slots[slots.indexOf(shake.starter)] = challenger;
  placed.add(challenger); benched.add(shake.starter);
  change(t, position, "SHAKE_UP", challenger, shake.starter);
  t.shake = undefined;
}

/** Is `a` younger than `b` (by age, then by credited seasons)? */
function younger(t: TeamWeek, a: string, b: string): boolean {
  const pa = t.players.get(a)!.bio, pb = t.players.get(b)!.bio;
  return pa.age < pb.age;
}

/**
 * ADR-094 §9: a shake-up's starter. Of this week's fit starters with a game grade, the one whose
 * recent games graded worst, among those with a fit challenger at his spot whose view is close.
 */
function shakeTarget(t: TeamWeek): TeamWeek["shake"] {
  let worst: { position: Position; starter: string; grade: number } | undefined;
  for (const position of POSITIONS) {
    const n = STARTERS[position];
    if (n === 0 || orderOf(t.orders, position) !== undefined) continue;
    const here = (t.byPosition.get(position) ?? []).filter((id) => fitThisWeek(t, id) && !t.away(position).has(id));
    const chart = (t.team.depthChart[position] ?? []).map(String).filter((id) => here.includes(id));
    const starters = chart.slice(0, n);
    const rest = here.filter((id) => !starters.includes(id));
    if (rest.length === 0) continue;
    const best = Math.max(...rest.map((id) => t.look(id).view));
    for (const id of starters) {
      const games = t.grades[id]?.game ?? [];
      if (games.length === 0 || best < t.look(id).view - LINEUP_HOPES.shakeClose) continue;
      const grade = mean(games);
      if (worst === undefined || grade < worst.grade || (grade === worst.grade && byId(id, worst.starter) < 0)) worst = { position, starter: id, grade };
    }
  }
  return worst ? { position: worst.position, starter: worst.starter } : undefined;
}

/** The sitting coordinators and head coaches, by `team/seat`. */
export function seatMap(staff: readonly StaffState[] | undefined): Map<string, StaffState> {
  const seats = new Map<string, StaffState>();
  for (const s of staff ?? []) {
    const seat = seatOf(s);
    const team = currentJob(s)?.team;
    if (seat === undefined || team === undefined) continue;
    const key = `${String(team)}/${seat}`;
    if (!seats.has(key)) seats.set(key, s);
  }
  return seats;
}

/** The new chart, keeping the old one's key order; the same team object when nothing moved. */
function withChart(team: Team, listed: ReadonlyMap<Position, PlayerId[]>): Team {
  const keys = [...Object.keys(team.depthChart) as Position[], ...POSITIONS.filter((p) => !(p in team.depthChart) && (listed.get(p)?.length ?? 0) > 0)];
  const chart: Team["depthChart"] = {};
  let same = keys.length === Object.keys(team.depthChart).length;
  for (const pos of keys) {
    const ids = listed.get(pos) ?? [];
    chart[pos] = ids;
    const was = team.depthChart[pos];
    if (!was || was.length !== ids.length || was.some((id, i) => id !== ids[i])) same = false;
  }
  return same ? team : { ...team, depthChart: chart };
}

// ─── A position of yours (ADR-110) ────────────────────────────────────────────────────────────

/** The line of a position the user holds, by this week's fitness. */
function yourPositionLine(t: TeamWeek, position: Position): string[] {
  const roster = new Set(t.team.roster.map(String));
  const chart = (t.team.depthChart[position] ?? []).map(String).filter((id) => roster.has(id));
  const claim = new Set([
    ...onRecord(t.input.memory.weeksInJob, t.team.id, position, chart),
    ...t.input.memory.injuredStarters.filter((e) => e.team === t.team.id && e.position === position).map((e) => String(e.player)),
  ]);
  return yourLine({
    order: orderOf(t.orders, position) ?? [],
    home: t.byPosition.get(position) ?? [],
    ready: (id) => fitThisWeek(t, id) && !t.away(position).has(id),
    claim,
    read: (id) => t.look(id).read,
  });
}

/** A position of yours after the week: who is told what, the record of weeks in the job, and any open battle's end. */
function settleYours(t: TeamWeek, position: Position, listed: ReadonlyMap<Position, PlayerId[]>): void {
  const n = STARTERS[position];
  if (n === 0) return;
  const { team, input } = t;
  const { at, memory } = input;
  const roster = new Set(team.roster.map(String));
  const starters = (p: Position) => (listed.get(p) ?? []).slice(0, STARTERS[p]).map(String);
  const oldChart = (team.depthChart[position] ?? []).map(String).filter((id) => roster.has(id));
  const battle = memory.battles.find((b) => b.team === team.id && b.position === position);
  const now = starters(position);
  const settled = settle({
    team: team.id, position, at, now,
    was: onRecord(memory.weeksInJob, team.id, position, oldChart),
    weekly: true,
    open: OPEN_PHASES.has(at.phase) || battle !== undefined,
    remembered: memory.injuredStarters.filter((e) => e.team === team.id && e.position === position),
    onRoster: (id) => roster.has(id),
    fit: (id) => fitThisWeek(t, id),
    away: t.away(position),
    startsElsewhere: (id) => POSITIONS.some((p) => p !== position && unitOf(p) === unitOf(position) && starters(p).includes(id)),
    justReturned: () => false,
    formDropped: (id) => formDropped(t.grades[id]),
    change: (situation, up, down) => change(t, position, situation, up, down, "HUMAN"),
  });
  t.injuredStarters.push(...settled.remembered);
  const jobKey = (id: string) => `${String(team.id)}/${position}/${id}`;
  for (const id of settled.held) t.weeksInJob[jobKey(id)] = memory.weeksInJob[jobKey(id)] ?? 0;
  for (const id of now) t.weeksInJob[jobKey(id)] = (memory.weeksInJob[jobKey(id)] ?? 0) + 1;
  const winner = battle === undefined ? undefined : battleWinner(now, battle);
  if (winner !== undefined) {
    t.events.push({ type: "POSITION_BATTLE_ENDED", payload: { team: team.id, position, starter: t.players.get(winner)!.bio.id, authority: "COACH", decidedBy: "HUMAN" } });
  }
}

/** The orders after the week's cleaning: a team with no order and nothing untold has no entry, and with no entry there are no orders. */
function withCleanOrders(memory: PlayerMemory, teams: readonly Team[]): PlayerMemory {
  if (memory.orders === undefined) return memory;
  const rosters = new Map(teams.map((t) => [String(t.id), new Set(t.roster.map(String))]));
  const orders: Record<string, TeamOrders> = {};
  for (const [team, held] of Object.entries(memory.orders)) {
    const set = cleanOrders(held.set, (id) => rosters.get(team)?.has(id) !== false);
    if (set.length > 0 || held.before !== undefined) orders[team] = { ...held, set };
  }
  const { orders: _was, ...rest } = memory;
  return Object.keys(orders).length === 0 ? rest : { ...memory, orders };
}

// ─── The week ─────────────────────────────────────────────────────────────────────────────────

/** One week's depth charts for every team (§3.1). */
export function depthChartWeek(input: DepthWeekInput): DepthWeekResult {
  const players = new Map(input.players.map((p) => [String(p.bio.id), p]));
  const lines = gameLines(input.reports);
  const played = new Set(input.reports.map((r) => String(r.team)));
  const { grades, gameThisWeek } = weekGrades(input, players, lines, played);
  const seats = seatMap(input.staff);
  const events: FranchiseEvent[] = [];
  const battles: PositionBattle[] = [];
  const injuredStarters: InjuredStarter[] = [];
  const weeksInJob: Record<string, number> = {};
  const shared = { grades, gameThisWeek, players, events, battles, injuredStarters, weeksInJob };

  const teams = input.teams.map((team) => {
    const t = makeTeamWeek(input, team, seats, shared, played);
    if (t.deciding && input.at.phase === "REGULAR_SEASON" && input.hopes?.get(String(team.id))?.shakeUp === true
      && !(input.ownerTeam !== undefined && team.id === input.ownerTeam)) t.shake = shakeTarget(t);
    const listed = new Map<Position, PlayerId[]>();
    const yours = POSITIONS.filter((position) => orderOf(t.orders, position) !== undefined);
    for (const position of yours) listed.set(position, yourPositionLine(t, position).map((id) => t.players.get(id)!.bio.id));
    for (const position of POSITIONS) if (!yours.includes(position)) listed.set(position, positionWeek(t, position));
    // Settled once every line is known, since a man may start elsewhere in his unit.
    for (const position of yours) settleYours(t, position, listed);
    return withChart(team, listed);
  });

  return {
    teams,
    players: input.players.map((p) => players.get(String(p.bio.id))!),
    events,
    memory: withCleanOrders({ ...input.memory, grades, battles, injuredStarters, weeksInJob }, input.teams),
  };
}
