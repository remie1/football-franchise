/**
 * Injuries, at any time (ADR-087 §5, D3).
 *
 * Three settings (§5.1): games, drawn at the final whistle from who played and how much until the
 * engine can take a player off mid-game (§5.2); practice, every week a team practises, heaviest in
 * camp; and away from football, any of the 52 weeks, for everyone, free agents too.
 *
 * An injury is public (`PlayerCondition.injury`, INJURY_OCCURRED): its kind, how many calendar weeks
 * it costs and its band (§5.3). `weeksRemaining` counts calendar weeks lost: a game injury on week
 * 4's day 7 that costs 2 weeks misses weeks 5 and 6 and is back for week 7, and offseason weeks
 * count too, so an ACL torn in February can keep him out in November. A day-to-day injury costs no
 * week: he plays hurt (`playable`) with the ratings that body part uses lowered (`inGamePenalty`),
 * and is healed at the next week's end.
 *
 * What it costs him for good (§5.4) is hidden, applied when he is healthy again and recorded only
 * in INJURY_HEALED (truth layer): each kind's lasting mark, larger for an older body, through his
 * body (`changeBody`) so his ratings and his 40 agree; and a repeat of the same kind lowers his
 * durability.
 *
 * Risk reads true `durability` and age (§7: the injury draws are one of franchise's four readers of
 * truth) and his history: a player back within the last few weeks is at higher risk. A player who is
 * out cannot be hurt again; one playing hurt can, and the new injury takes the old one's place (the
 * old one, at most day to day, stays open in his history until he is healthy).
 *
 * Where the risk comes from (ADR-087 §12.1, `injuryRisk`): by default (`"group"`) his listed
 * position's group, as always; with `"spot"` (§12.3.1-12.3.2, step AB5; `injurySpot.ts`) the chart
 * key his team lists him at this week, with the measured age factor. Only the default reads his
 * listed position (`groupRisk`); the spot path reads his own team's chart (`spotRiskReader`).
 * On the spot path only (§12.3.3-12.3.4, step AB6), how long and what it leaves also follow the
 * measured rules: a concussion's length by how many he has had (the repeat rule) and its durability
 * mark, and slower healing for back and ribs at 31 and over (`injurySpot.ts` `spotWeeks`,
 * `spotLasting`). The group path draws and marks from `INJURY_KINDS` as it stands.
 * On either path, `durabilityPerPoint` (ADR-087's AB9 refit, step S3) plays a steeper durability slope
 * with the league's level held (`riskFactor`, `DURABILITY_SLOPE`); absent, today's slope.
 * With `expected` (the AB9 refit's injury record, `injuryRecord.ts`) the game and practice draws also
 * hand back what each would give a typical man in injuries that cost a week or more (`timeLossShare`);
 * it only counts, so the draws are the same with it or without it.
 *
 * Every draw is forked from the season seed by the day and the player (and the game), so a resumed
 * run draws exactly what a straight run draws and adding one player never reshuffles another.
 * Pure: inputs in, new objects out; players keep their order and unchanged players come back as the
 * same objects. Prospects are skipped by every step. Every number lives in `injuryTables.ts`.
 */
import {
  CALENDAR_PHASE_ORDER, DEFAULT_LEAGUE_RULES, POSITION_GROUP, attrId, compareStamps, createRng, getAttr, stampToString,
  type AttrId, type BodyMeasure, type AttributeMap, type CalendarStamp, type FranchiseEvent, type GameId,
  type GameParticipation, type Injury, type InjuryBand, type InjurySetting, type LeagueRules, type PlayerState,
  type PositionGroup, type Rng, type Team,
} from "@ff/contracts";
import { phaseWeeks, seasonStart } from "../calendar/clock.js";
import { addPoints, changeBody, type BodyChange, type Follows, type RatingMove } from "./body.js";
import {
  BAND_MIN_WEEKS, BAND_ORDER, BODY_REPORT_STEPS, DURABILITY_SLOPE, INJURY_KINDS, INJURY_RATES, MARK_AGE, REAL_OTHER_KIND, REPEAT_DURABILITY,
  type WeeksBucket,
} from "./injuryTables.js";
import {
  injuryRiskRule, priorOfKind, realKindOf, spotAgeFactor, spotLasting, spotRiskReader, spotWeeks, type InjuryRisk, type InjuryRiskProfile,
} from "./injurySpot.js";
import { emptyMemory, type PastInjury, type PlayerMemory, type PlayerWeek } from "./types.js";

export { spotOf, type InjuryRisk, type InjuryRiskProfile } from "./injurySpot.js";

/**
 * ADR-087 §12.1 (AB5): where game and practice risk come from. Absent or `"group"`, today's rule;
 * `"spot"` reads each man's key on his own team's chart (`teams`, required there).
 */
export interface InjuryRiskInput {
  readonly injuryRisk?: InjuryRisk;
  /** The spot path's charts: each man's spot is his key on his own team's (`teamId`) chart. Read only with `injuryRisk: "spot"`. */
  readonly teams?: readonly Pick<Team, "id" | "depthChart">[];
  /**
   * ADR-087 §12.3.3 (AB6; tuning arm AB9-T6): slower healing for back and ribs at 31 and over
   * (`HEALING_BY_AGE`) on the spot path. Default true there; false turns it off. Read only with
   * `injuryRisk: "spot"`.
   */
  readonly healingByAge?: boolean;
  /**
   * ADR-087's AB9 refit (step S3): the durability slope, log-risk per point, in place of
   * `INJURY_RATES.durability.perPoint`, with the league's level held (`DURABILITY_SLOPE`). Absent =
   * today's factor. Read on either path (`durabilityPerPointRule` checks it).
   */
  readonly durabilityPerPoint?: number;
}

/**
 * ADR-087's AB9 refit (each man's injury record, `PlayerMemory.injuryRecord`): with `expected` true the
 * result also carries `expected`. Absent or false, nothing more is worked out and the result is as it
 * always was. It only counts: the draws are the same with it or without it.
 */
export interface ExpectedInput {
  readonly expected?: boolean;
}

export interface InjuryResult {
  /** The same order as the input; unchanged players are the same objects. */
  readonly players: PlayerState[];
  readonly events: FranchiseEvent[];
  /** The full updated history: a copy of the input plus this step's changes. */
  readonly history: Record<string, PastInjury[]>;
  /**
   * Only with `expected` (ADR-087's AB9 refit): by player id, the injuries that cost a week or more
   * this step's game draws (`gameInjuries`) or practice draws (`weekInjuries`; never the away draws)
   * would give a typical man: each draw's rate with the risk factor at 1 (durability 65, no age factor,
   * no recent return), × `timeLossShare` for its setting, kind mix and path. A man the step drew for in
   * neither (no snap, no practice, out hurt) has no entry. Absent without `expected`.
   */
  readonly expected?: Record<string, number>;
}

export interface GameInjuryInput extends InjuryRiskInput, ExpectedInput {
  readonly game: GameId;
  /** The game day: the injury's `since`. */
  readonly at: CalendarStamp;
  /** Who played, from the who-played report (P4). Only these players can be hurt in this game. */
  readonly reports: readonly GameParticipation[];
  readonly players: readonly PlayerState[];
  readonly history: Readonly<Record<string, readonly PastInjury[]>>;
  readonly seed: string;
  /**
   * The calendar's lengths, to count the weeks since a player came back (the recent-return
   * factor). Absent = the default rules; only a return in the regular season read from a playoff
   * game depends on them.
   */
  readonly rules?: LeagueRules;
}

export interface WeekInjuryInput extends InjuryRiskInput, ExpectedInput {
  /** The week's last day. */
  readonly at: CalendarStamp;
  readonly rules: LeagueRules;
  readonly players: readonly PlayerState[];
  /** Practice exposure comes from `practiced` (with `withTeam`); missing = a free agent: away-from-football only. */
  readonly weeks: ReadonlyMap<string, PlayerWeek>;
  readonly history: Readonly<Record<string, readonly PastInjury[]>>;
  readonly seed: string;
}

export interface HealInput {
  readonly at: CalendarStamp;
  readonly players: readonly PlayerState[];
  readonly history: Readonly<Record<string, readonly PastInjury[]>>;
  /**
   * What follows the body when a lasting mark moves it (`lastingMark`); body.ts `FOLLOWS` when absent.
   * ADR-087 §12.2.1: the players' steps pass `ABILITY_FOLLOWS` on the ability path, so a mark that
   * slows his 40 or 3-cone moves elusiveness and yac as aging does there.
   */
  readonly follows?: Follows;
  /** ADR-087 §12.3.4 (AB6): on the spot path a concussion leaves `CONCUSSION_MARK`. Absent or `"group"`, the table's marks alone. */
  readonly injuryRisk?: InjuryRisk;
}

/** The root of every injury draw. */
const STREAM = "franchise:injuries";

// ─── Records and bands ─────────────────────────────────────────────────────────────────────────

/** §5.3: the band a length falls in: DAY_TO_DAY 0 weeks, SHORT 1-3, LONG 4-8, MAJOR 9+. */
export function bandFor(weeks: number): InjuryBand {
  if (weeks >= BAND_MIN_WEEKS.MAJOR) return "MAJOR";
  if (weeks >= BAND_MIN_WEEKS.LONG) return "LONG";
  if (weeks >= BAND_MIN_WEEKS.SHORT) return "SHORT";
  return "DAY_TO_DAY";
}

/** Can he play this week: no injury, or one he plays through (`playable`). */
export function isAvailable(player: PlayerState): boolean {
  const injury = player.condition.injury;
  return injury === undefined || injury.playable;
}

/** Does he carry this rating? Read through the registry reader: an absent rating reads as the NaN fallback. */
const carries = (values: AttributeMap, attr: string) => !Number.isNaN(getAttr(values, attrId(attr), Number.NaN));

/** What playing hurt costs him: the kind's penalty, for the ratings he carries. Undefined when nothing. */
function playingHurt(player: PlayerState, kind: string): AttributeMap | undefined {
  const out: AttributeMap = {};
  for (const [attr, points] of Object.entries(INJURY_KINDS[kind]?.playingHurt ?? {})) {
    if (carries(player.attributes.values, attr)) out[attr] = points;
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

/**
 * The public injury record for a kind and a length (§5.3). Only a day-to-day injury is playable, and
 * only it carries the playing-hurt penalty.
 */
export function makeInjury(player: PlayerState, kind: string, weeks: number, setting: InjurySetting, since: CalendarStamp): Injury {
  const band = bandFor(weeks);
  const playable = band === "DAY_TO_DAY";
  const penalty = playable ? playingHurt(player, kind) : undefined;
  return { kind, weeksRemaining: weeks, playable, ...(penalty ? { inGamePenalty: penalty } : {}), setting, band, since };
}

// ─── Risk ──────────────────────────────────────────────────────────────────────────────────────

/** Calendar weeks since a fixed origin under these rules, so the distance between two days can be read in weeks. */
export function weekNumber(s: CalendarStamp, rules: LeagueRules): number {
  const at = CALENDAR_PHASE_ORDER.indexOf(s.phase);
  let year = 0;
  let before = 0;
  CALENDAR_PHASE_ORDER.forEach((phase, i) => {
    const n = phaseWeeks(phase, rules);
    year += n;
    if (i < at) before += n;
  });
  return s.season * year + before + s.week - 1;
}

/** Back from an injury within the last `recentReturn.weeks` calendar weeks. */
function recentlyBack(history: readonly PastInjury[] | undefined, at: CalendarStamp, rules: LeagueRules): boolean {
  const now = weekNumber(at, rules);
  return (history ?? []).some((h) => {
    if (h.healed === undefined) return false;
    const since = now - weekNumber(h.healed, rules);
    return since >= 0 && since <= INJURY_RATES.recentReturn.weeks;
  });
}

/**
 * The game and practice risk factors beyond his position and exposure: true durability (65 is
 * typical), age, and a recent return from injury. The age factor is the rule's: on the group path
 * (the default) 1 + `age.perYear` a year past `age.from`; on the spot path §12.3.2's knots
 * (`spotAgeFactor`). The durability factor is exp(-`durability.perPoint` × (durability - 65)); with
 * `durabilityPerPoint` x (ADR-087's AB9 refit, step S3; checked by `durabilityPerPointRule`), on
 * either path, exp(-x × (durability - 65) - (x² - perPoint²) × 72), the league's level held over the
 * generator's mix (`DURABILITY_SLOPE`: spread 12, 12² / 2 = 72), today's factor to the bit at
 * x = perPoint. Absent, today's factor alone is computed, so nothing moves.
 */
export function riskFactor(
  player: PlayerState, history: readonly PastInjury[] | undefined, at: CalendarStamp, rules: LeagueRules, injuryRisk: InjuryRisk = "group",
  durabilityPerPoint?: number,
): number {
  const r = INJURY_RATES;
  const durability = getAttr(player.attributes.values, attrId("durability"), r.durability.typical);
  const body = durabilityPerPoint === undefined
    ? Math.exp(-r.durability.perPoint * (durability - r.durability.typical))
    : Math.exp(
      -durabilityPerPoint * (durability - r.durability.typical)
      - (durabilityPerPoint * durabilityPerPoint - r.durability.perPoint * r.durability.perPoint) * (DURABILITY_SLOPE.spread * DURABILITY_SLOPE.spread / 2),
    );
  const age = injuryRisk === "spot" ? spotAgeFactor(player.bio.age) : 1 + r.age.perYear * Math.max(0, player.bio.age - r.age.from);
  const recent = recentlyBack(history, at, rules) ? r.recentReturn.factor : 1;
  return body * age * recent;
}

/**
 * A `durabilityPerPoint` checked (ADR-087's AB9 refit, step S3): a finite number above 0 and at most
 * `DURABILITY_SLOPE.max` (absent is the default, today's `INJURY_RATES.durability.perPoint`, and stays
 * absent). Throws on anything else.
 */
export function durabilityPerPointRule(value: number | undefined): number | undefined {
  if (value === undefined) return undefined;
  if (!(typeof value === "number" && Number.isFinite(value) && value > 0 && value <= DURABILITY_SLOPE.max)) {
    throw new RangeError(`durabilityPerPoint is log-risk per durability point, a number above 0 and at most ${DURABILITY_SLOPE.max}, not ${JSON.stringify(value)}`);
  }
  return value;
}

/** A game's exposure in snaps: offence and defence, and special teams weighted. */
export function gameExposure(snaps: GameParticipation["snaps"]): number {
  return snaps.offense + snaps.defense + INJURY_RATES.game.specialSnapWeight * snaps.special;
}

// ─── Draws ─────────────────────────────────────────────────────────────────────────────────────

export interface Drawn {
  readonly kind: string;
  readonly weeks: number;
}

/** Each (setting, group)'s kind weights, worked out once: the table is fixed. */
const KIND_WEIGHTS = new Map<string, readonly (readonly [string, number])[]>();

/**
 * The kinds that can be drawn in this setting for this group, with their weights (`share` ×
 * `byGroup`); also read by `availability.ts`. No group (the spot path's man on no chart key,
 * §12.3.1): the league's mix, each kind's `share` alone.
 */
export function kindWeights(setting: InjurySetting, group: PositionGroup | undefined): readonly (readonly [string, number])[] {
  const key = `${setting}/${group ?? "league"}`;
  let weights = KIND_WEIGHTS.get(key);
  if (!weights) {
    weights = Object.entries(INJURY_KINDS)
      .map(([id, k]) => [id, (k.share[setting] ?? 0) * (group === undefined ? 1 : k.byGroup?.[group] ?? 1)] as const)
      .filter(([, w]) => w > 0);
    KIND_WEIGHTS.set(key, weights);
  }
  return weights;
}

/** A weighted pick: walk the items in order until the draw is spent. */
function pickWeighted<T>(rng: Rng, items: readonly T[], weight: (item: T) => number): T | undefined {
  const total = items.reduce((n, item) => n + weight(item), 0);
  if (!(total > 0)) return undefined;
  let u = rng.next() * total;
  for (const item of items) {
    u -= weight(item);
    if (u < 0) return item;
  }
  return items[items.length - 1];
}

function drawWeeks(rng: Rng, buckets: readonly WeeksBucket[]): number {
  const bucket = pickWeighted(rng, buckets, (b) => b[2]);
  return bucket ? rng.int(bucket[0], bucket[1]) : 0;
}

/**
 * What the spot path's lengths read (ADR-087 §12.3.3-12.3.4, AB6): his age, his own injury history
 * (for the repeat rule's `priorOfKind`) and whether back and ribs heal slower at 31 and over.
 */
export interface SpotLengths {
  readonly age: number;
  readonly history: readonly PastInjury[] | undefined;
  readonly healingByAge: boolean;
}

/**
 * One draw: hurt with chance 1 - exp(-rate); then which kind, for this setting and group (none: the
 * league's mix); then how long: the kind's weeks from the table, or with `lengths` (the spot path
 * only) `spotWeeks`, the repeat rule and the healing by age. Either way the same draws in the same
 * order, so only the weights move. Exported for the tests (§12.3.5 test 7's 50,000 draws); the steps
 * call it through `gameInjuries` and `weekInjuries`.
 */
export function drawInjury(rng: Rng, rate: number, setting: InjurySetting, group: PositionGroup | undefined, lengths?: SpotLengths): Drawn | undefined {
  if (!(rate > 0) || rng.next() >= 1 - Math.exp(-rate)) return undefined;
  const pick = pickWeighted(rng, kindWeights(setting, group), (w) => w[1]);
  if (!pick) return undefined;
  const kind = pick[0];
  const weeks = lengths === undefined
    ? INJURY_KINDS[kind]!.weeks
    : spotWeeks(kind, lengths.age, priorOfKind(lengths.history, kind), lengths.healingByAge);
  return { kind, weeks: drawWeeks(rng, weeks) };
}

/** Each (setting, kind mix, path)'s time-loss share, worked out once: the tables are fixed. */
const TIME_LOSS_SHARE = new Map<string, number>();

/** Of a bucket's whole weeks `min`..`max`, drawn alike (`rng.int`), the share that cost a week or more (`BAND_MIN_WEEKS.SHORT`). */
function bucketTimeLoss([min, max]: WeeksBucket): number {
  const from = Math.max(min, BAND_MIN_WEEKS.SHORT);
  return from > max ? 0 : (max - from + 1) / (max - min + 1);
}

/**
 * ADR-087's AB9 refit (each man's injury record): of one draw's injuries in this setting, with this kind
 * mix (`kindWeights`; none, the league's), the share that cost a week or more (band SHORT, LONG or MAJOR;
 * a draw of 0 weeks is DAY_TO_DAY), as `drawInjury` draws them: each kind by its weight, each of its week
 * buckets by its weight, and in a bucket every whole week alike. The weeks are a typical man's: on the
 * group path the table's (`INJURY_KINDS[kind].weeks`); on the spot path `spotWeeks` for a man of 26
 * (`INJURY_RATES.age.from`, so under `HEALING_BY_AGE.from`) with no injury of the kind before
 * (`priorOfKind` 0, so a concussion's LONG and MAJOR weeks are × `CONCUSSION_REPEAT.first`). Pure: no draw.
 */
export function timeLossShare(setting: InjurySetting, group: PositionGroup | undefined, rule: InjuryRisk = "group"): number {
  const key = `${setting}/${group ?? "league"}/${rule}`;
  let share = TIME_LOSS_SHARE.get(key);
  if (share === undefined) {
    const weights = kindWeights(setting, group);
    const total = weights.reduce((n, [, w]) => n + w, 0);
    let timeLoss = 0;
    for (const [kind, w] of weights) {
      const buckets = rule === "spot" ? spotWeeks(kind, INJURY_RATES.age.from, 0) : INJURY_KINDS[kind]!.weeks;
      const bucketTotal = buckets.reduce((n, b) => n + b[2], 0);
      if (bucketTotal > 0) timeLoss += w * buckets.reduce((n, b) => n + b[2] * bucketTimeLoss(b), 0) / bucketTotal;
    }
    share = total > 0 ? timeLoss / total : 0;
    TIME_LOSS_SHARE.set(key, share);
  }
  return share;
}

/** A prospect is skipped; a player who is out cannot be hurt again. */
const canBeHurt = (p: PlayerState) => p.bio.draft !== "PROSPECT" && isAvailable(p);

/** The group path's profile for each group, worked out once. */
const GROUP_RISK = new Map<PositionGroup, InjuryRiskProfile>();

/**
 * His risk on the group path (`injuryRisk: "group"`, the default, today's rule): his listed
 * position's group's game and practice factors and kind mix, at `INJURY_RATES.game.perSnap`.
 */
export function groupRisk(p: Pick<PlayerState, "bio">): InjuryRiskProfile {
  const group = POSITION_GROUP[p.bio.position];
  let risk = GROUP_RISK.get(group);
  if (risk === undefined) {
    risk = { level: INJURY_RATES.game.perSnap, game: INJURY_RATES.game.byGroup[group], practice: INJURY_RATES.practice.byGroup[group], kinds: group };
    GROUP_RISK.set(group, risk);
  }
  return risk;
}

/**
 * The input's rule, checked, the reader of each man's profile under it, and (the spot path only) what
 * his lengths read, by his history: none on the group path, which draws the table's lengths. Also the
 * durability slope `riskFactor` reads (AB9 refit, S3), checked: absent, undefined (today's).
 */
function riskReader(input: InjuryRiskInput): {
  rule: InjuryRisk; riskOf: (p: PlayerState) => InjuryRiskProfile; lengthsOf: (p: PlayerState, history: readonly PastInjury[] | undefined) => SpotLengths | undefined;
  durabilityPerPoint: number | undefined;
} {
  const rule = injuryRiskRule(input.injuryRisk);
  if (input.healingByAge !== undefined && typeof input.healingByAge !== "boolean") {
    throw new RangeError(`healingByAge is true or false, not ${JSON.stringify(input.healingByAge)}`);
  }
  const healingByAge = input.healingByAge !== false;
  // AB9 refit (S3): checked here (a value it does not take throws); read on either path.
  const durabilityPerPoint = durabilityPerPointRule(input.durabilityPerPoint);
  return rule === "spot"
    ? { rule, riskOf: spotRiskReader(input.teams), lengthsOf: (p, history) => ({ age: p.bio.age, history, healingByAge }), durabilityPerPoint }
    : { rule, riskOf: groupRisk, lengthsOf: () => undefined, durabilityPerPoint };
}

function copyHistory(history: Readonly<Record<string, readonly PastInjury[]>>): Record<string, PastInjury[]> {
  const out: Record<string, PastInjury[]> = {};
  for (const [id, list] of Object.entries(history)) out[id] = [...list];
  return out;
}

/** Give him the injury: his condition, his history and the public event. */
function hurt(
  p: PlayerState, drawn: Drawn, setting: InjurySetting, at: CalendarStamp,
  history: Record<string, PastInjury[]>, events: FranchiseEvent[], game?: GameId,
): PlayerState {
  const injury = makeInjury(p, drawn.kind, drawn.weeks, setting, at);
  const id = String(p.bio.id);
  history[id] = [...(history[id] ?? []), { kind: drawn.kind, band: injury.band, at }];
  events.push({
    type: "INJURY_OCCURRED",
    payload: { player: p.bio.id, kind: drawn.kind, weeks: drawn.weeks, setting, band: injury.band, ...(game !== undefined ? { game } : {}) },
  });
  return { ...p, condition: { ...p.condition, injury } };
}

/**
 * One game's injuries, at the final whistle (§5.2): for every player in the who-played report, a
 * chance per snap by his position group (or, with `injuryRisk: "spot"`, his chart key), × his
 * durability, age and recent-return factors. With `expected` (AB9 refit), each man drawn for also
 * gets the same rate at a risk factor of 1, × `timeLossShare` for GAME (`InjuryResult.expected`).
 */
export function gameInjuries(input: GameInjuryInput): InjuryResult {
  const rules = input.rules ?? DEFAULT_LEAGUE_RULES;
  const { rule, riskOf, lengthsOf, durabilityPerPoint } = riskReader(input);
  const exposure = new Map<string, number>();
  for (const r of input.reports) exposure.set(String(r.player), (exposure.get(String(r.player)) ?? 0) + gameExposure(r.snaps));
  const root = createRng(input.seed, STREAM).fork(`game/${stampToString(input.at)}/${String(input.game)}`);
  const history = copyHistory(input.history);
  const events: FranchiseEvent[] = [];
  const expected: Record<string, number> | undefined = input.expected === true ? {} : undefined;
  const players = input.players.map((p) => {
    const id = String(p.bio.id);
    const snaps = exposure.get(id) ?? 0;
    if (snaps <= 0 || !canBeHurt(p)) return p;
    const risk = riskOf(p);
    const rate = risk.level * snaps * risk.game * riskFactor(p, history[id], input.at, rules, rule, durabilityPerPoint);
    // AB9 refit: the same rate for a typical man, in injuries that cost a week or more (no draw).
    if (expected !== undefined) expected[id] = risk.level * snaps * risk.game * timeLossShare("GAME", risk.kinds, rule);
    const drawn = drawInjury(root.fork(id), rate, "GAME", risk.kinds, lengthsOf(p, history[id]));
    return drawn ? hurt(p, drawn, "GAME", input.at, history, events, input.game) : p;
  });
  return { players, events, history, ...(expected === undefined ? {} : { expected }) };
}

/**
 * One week's practice and away-from-football injuries, for every player (prospects skipped).
 * Practice: the phase's load × how much of the week he practised with his team, × his position's
 * (with `injuryRisk: "spot"`, his chart key's group's, or 1 on no key), durability, age and
 * recent-return factors. Away: the same small chance for everyone, every week. With `expected` (AB9
 * refit), each man drawn for in practice also gets the practice rate at a risk factor of 1, ×
 * `timeLossShare` for PRACTICE (`InjuryResult.expected`); the away draws are not counted.
 */
export function weekInjuries(input: WeekInjuryInput): InjuryResult {
  const { at, rules } = input;
  const { rule, riskOf, lengthsOf, durabilityPerPoint } = riskReader(input);
  const root = createRng(input.seed, STREAM).fork(stampToString(at));
  const pr = INJURY_RATES.practice;
  const load = pr.phaseLoad[at.phase];
  const history = copyHistory(input.history);
  const events: FranchiseEvent[] = [];
  const expected: Record<string, number> | undefined = input.expected === true ? {} : undefined;
  const players = input.players.map((player) => {
    if (!canBeHurt(player)) return player;
    const id = String(player.bio.id);
    const risk = riskOf(player);
    const week = input.weeks.get(id);
    const practised = week?.withTeam ? load * Math.max(0, Math.min(1, week.practiced)) : 0;
    let p = player;
    if (practised > 0) {
      const rate = pr.perWeek * practised * risk.practice * riskFactor(p, history[id], at, rules, rule, durabilityPerPoint);
      // AB9 refit: the same rate for a typical man, in injuries that cost a week or more (no draw).
      if (expected !== undefined) expected[id] = pr.perWeek * practised * risk.practice * timeLossShare("PRACTICE", risk.kinds, rule);
      const drawn = drawInjury(root.fork(`${id}/practice`), rate, "PRACTICE", risk.kinds, lengthsOf(p, history[id]));
      if (drawn) p = hurt(p, drawn, "PRACTICE", at, history, events);
    }
    if (isAvailable(p)) {
      const drawn = drawInjury(root.fork(`${id}/away`), INJURY_RATES.away.perWeek, "AWAY", risk.kinds, lengthsOf(p, history[id]));
      if (drawn) p = hurt(p, drawn, "AWAY", at, history, events);
    }
    return p;
  });
  return { players, events, history, ...(expected === undefined ? {} : { expected }) };
}

// ─── Healing and lasting marks ─────────────────────────────────────────────────────────────────

/** The same calendar week (the day aside); also read by `availability.ts`. */
export const sameWeek = (a: CalendarStamp, b: CalendarStamp) => a.season === b.season && a.phase === b.phase && a.week === b.week;
const atLeast = (band: InjuryBand, min: InjuryBand) => BAND_ORDER.indexOf(band) >= BAND_ORDER.indexOf(min);

/** §5.4: how much more a lasting mark costs at this age (written for a 25-year-old). */
export function markScale(age: number): number {
  return Math.max(MARK_AGE.min, Math.min(MARK_AGE.max, 1 + MARK_AGE.perYear * (age - MARK_AGE.refAge)));
}

/** A measure at the precision INJURY_HEALED reports it. */
function reported(measure: keyof typeof BODY_REPORT_STEPS, value: number): number {
  const steps = BODY_REPORT_STEPS[measure];
  return Math.round(value * steps) / steps;
}

export interface LastingResult {
  readonly player: PlayerState;
  /** Each rating the mark moved, before and after (whole points), in the order they first moved. */
  readonly lasting: { attr: AttrId; from: number; to: number }[];
  /** Each body measure whose reported value moved (empty for a player with no development record). */
  readonly body: { measure: BodyMeasure; from: number; to: number }[];
}

/**
 * What an injury costs him for good, applied as he comes back (§5.4): the kind's mark when the injury
 * was bad enough, scaled by his age, through his body and then any ratings beyond it; and, when he
 * has had this kind before, durability lower (not for illness and accidents: `InjuryKind.repeats`).
 * With no development record his ratings move by the same amounts, rounded, and no body is touched.
 * `follows`: what moves with his body (body.ts `FOLLOWS` when absent; `ABILITY_FOLLOWS` on ADR-087's
 * ability path, §12.2.1). `injuryRisk` (ADR-087 §12.3.4, AB6): on the spot path a concussion's mark is
 * `CONCUSSION_MARK` (`injurySpot.ts` `spotLasting`), on top of the repeat's durability; absent or
 * `"group"`, the table's marks alone, as today.
 */
export function lastingMark(player: PlayerState, injury: Pick<Injury, "kind" | "band">, priorOfKind: number, follows?: Follows, injuryRisk?: InjuryRisk): LastingResult {
  const kind = INJURY_KINDS[injury.kind];
  const left = injuryRiskRule(injuryRisk) === "spot" ? spotLasting(injury.kind) : kind?.lasting;
  const mark = left && atLeast(injury.band, left.minBand) ? left : undefined;
  const scale = markScale(player.bio.age);
  const moved = new Map<string, { from: number; to: number }>();
  const note = (m: RatingMove) => moved.set(m.attr, { from: moved.get(m.attr)?.from ?? m.from, to: m.to });

  let next = player;
  let bodyMoves: readonly { measure: BodyMeasure | "weightLb"; from: number; to: number }[] = [];
  if (mark?.body) {
    const delta: BodyChange = {};
    for (const [m, d] of Object.entries(mark.body) as [keyof BodyChange, number][]) delta[m] = d * scale;
    const r = changeBody(next, delta, follows);
    next = r.player;
    bodyMoves = r.body;
    r.changes.forEach(note);
  }

  const points: [string, number][] = Object.entries(mark?.ratings ?? {}).map(([attr, d]) => [attr, d * scale]);
  const repeat = priorOfKind > 0 && kind?.repeats !== false ? REPEAT_DURABILITY[injury.band] : 0;
  if (repeat > 0) points.push(["durability", -repeat]);
  if (points.length > 0) {
    const dev = next.attributes.development;
    const values: AttributeMap = { ...next.attributes.values };
    const carry: Record<string, number> = dev ? { ...(dev.carry as Record<string, number>) } : {};
    for (const [attr, d] of points) {
      const m = dev ? addPoints(values, carry, attr, d) : addPoints(values, {}, attr, Math.round(d));
      if (m) note(m);
    }
    next = { ...next, attributes: { ...next.attributes, values, ...(dev ? { development: { ...dev, carry } } : {}) } };
  }

  const lasting = [...moved].filter(([, m]) => m.from !== m.to).map(([attr, m]) => ({ attr: attrId(attr), from: m.from, to: m.to }));
  const body = bodyMoves
    .filter((m): m is { measure: BodyMeasure; from: number; to: number } => m.measure !== "weightLb")
    .map((m) => ({ measure: m.measure, from: reported(m.measure, m.from), to: reported(m.measure, m.to) }))
    .filter((m) => m.from !== m.to);
  return { player: next, lasting, body };
}

/**
 * He is healthy: the lasting mark, his history closed, and the truth-layer record. On the spot path
 * (ADR-087 §12.3.7, AB7) a stand-in's copied injury (a `real:` kind) is read, counted and recorded under
 * the franchise kind it maps to (`realKindOf`), so a seeded concussion and a copied one are one kind; an
 * unknown part ("other") and a kind that never repeats count no prior. The lasting mark still reads the
 * injury as copied, so it leaves no kind's own mark, only the repeat's durability when there is a prior.
 * The group path records the kind as it is, as before.
 */
function heal(
  p: PlayerState, injury: Injury, at: CalendarStamp, history: Record<string, PastInjury[]>, events: FranchiseEvent[], follows?: Follows, injuryRisk?: InjuryRisk,
): PlayerState {
  const id = String(p.bio.id);
  const past = history[id] ?? [];
  const kind = injuryRisk === "spot" ? realKindOf(injury.kind) : injury.kind;
  const counts = kind === injury.kind || (kind !== REAL_OTHER_KIND && INJURY_KINDS[kind]?.repeats !== false);
  const isThis = (h: PastInjury) => h.kind === kind && compareStamps(h.at, injury.since) === 0;
  const prior = counts ? past.filter((h) => h.kind === kind && !isThis(h)).length : 0;
  const mark = lastingMark(p, injury, prior, follows, injuryRisk);
  // Every entry still open closes now: this injury, and a day-to-day knock it took the place of.
  const closed = past.map((h) => (h.healed === undefined ? { ...h, healed: at } : h));
  // An injury he came with (a stand-in's, set without a history) is recorded as he comes back.
  history[id] = past.some(isThis) ? closed : [...closed, { kind, band: injury.band, at: injury.since, healed: at }];
  events.push({
    type: "INJURY_HEALED",
    payload: { player: p.bio.id, lasting: mark.lasting, ...(mark.body.length > 0 ? { body: mark.body } : {}) },
  });
  const { injury: _healed, ...condition } = mark.player.condition;
  return { ...mark.player, condition };
}

/**
 * The stand-ins' real injuries before the league's first day (ADR-087 §12.3.7, AB7; contracts P8), put
 * into the players' injury memory once, before the season's first day step: each man's
 * `condition.injuryHistory`, oldest first, each record `{ kind: realKindOf(kind), band: bandFor(weeks),
 * at: since, healed }`. Only on the spot path with injuries on, only when there is no memory yet (a
 * save, a checkpoint or a walk's later season carries the memory, so nothing is seeded twice), and only
 * when some man has a history; otherwise the people come back as they are. No event: these happened
 * before the league. Franchise never writes `condition.injuryHistory`.
 */
export function seedPastInjuries<P extends { readonly players: readonly PlayerState[]; readonly playerMemory?: PlayerMemory }>(
  people: P, config: { readonly injuries?: boolean; readonly injuryRisk?: InjuryRisk }, season: number,
): P {
  if (config.injuries !== true || injuryRiskRule(config.injuryRisk) !== "spot" || people.playerMemory !== undefined) return people;
  const first = seasonStart(season);
  const injuries: Record<string, PastInjury[]> = {};
  for (const p of people.players) {
    const records = p.condition.injuryHistory;
    if (records === undefined || records.length === 0) continue;
    injuries[String(p.bio.id)] = records.map((r) => {
      if (compareStamps(r.healed, first) >= 0) throw new Error(`seedPastInjuries: ${String(p.bio.id)} has a past injury healed on or after the season's first day`);
      return { kind: realKindOf(r.kind), band: bandFor(r.weeks), at: r.since, healed: r.healed };
    });
  }
  if (Object.keys(injuries).length === 0) return people;
  return { ...people, playerMemory: { ...emptyMemory(), injuries } };
}

/**
 * A week of healing: each injury not drawn this week counts down one calendar week; at 0 he is
 * healthy, his lasting marks are applied (INJURY_HEALED, truth layer) and his history entry gets
 * `healed`. A day-to-day injury (0 weeks) heals at the first week's end after the one it was drawn in.
 * The marks are the table's, and with `injuryRisk: "spot"` (AB6) a concussion's `CONCUSSION_MARK` too.
 */
export function healWeek(input: HealInput): InjuryResult {
  const injuryRisk = injuryRiskRule(input.injuryRisk);
  const history = copyHistory(input.history);
  const events: FranchiseEvent[] = [];
  const players = input.players.map((p) => {
    const injury = p.condition.injury;
    if (!injury || p.bio.draft === "PROSPECT" || sameWeek(injury.since, input.at)) return p;
    const left = injury.weeksRemaining - 1;
    if (left > 0) return { ...p, condition: { ...p.condition, injury: { ...injury, weeksRemaining: left } } };
    return heal(p, injury, input.at, history, events, input.follows, injuryRisk);
  });
  return { players, events, history };
}
