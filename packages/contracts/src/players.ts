/** Player, staff, team, and contract shapes. Cap math lives in franchise. */
import type { PlayerId, TeamId, StaffId, Position, AttrId, CoachAttrId } from "./ids.js";
import type { TeamDirection, TeamStance } from "./meeting.js";
import type { MoodReading } from "./mood.js";
import type { AttributeMap, TraitSet } from "./registry.js";
import type { CalendarStamp } from "./calendar.js";
import type { DefensiveDisguiseTendency, StaffJob } from "./staff.js";

/**
 * Ground truth. Only engine, attributes pipeline, and calibration consume this, plus five franchise
 * steps until perception exists (ADR-087 §7): the development week, the injury draws (true
 * `durability`), the coordinators' read for the weekly depth chart (through their own blur), the
 * morale step (true `volatility`) and the retirement review's rating-fall term (true overall,
 * ADR-087 §12.4.3, NEW-1).
 *
 * ADR-110 H13, H17: that read reaches the screen for your own team, in words, in order and as a range, never as it is. Away
 * from the position a man is listed at, what is said of him has a draw of its own, which the depth chart does not use.
 */
export interface TrueAttributes {
  readonly kind: "true";
  values: AttributeMap;
  traits: TraitSet;
  /** ADR-087 P1: how he grows and ages. Absent = he never changes (the behaviour before it). */
  development?: PlayerDevelopment;
}

/** ADR-087 P7: the 12 ability groups (names only; the curves live in franchise). */
export const ABILITY_GROUPS = [
  "SPEED", "QUICKNESS", "SPRING", "STRENGTH", "ARM", "LEG",
  "STAMINA", "DURABILITY", "TECHNIQUE", "PASSING", "KICKING", "SMARTS",
] as const;
export type AbilityGroup = (typeof ABILITY_GROUPS)[number];

/**
 * ADR-087 P1: a player's hidden development record. `growth`: his own rate, fixed for life (1 = typical).
 * `snaps`: career snaps, which feed his football smarts. `carry`: the fraction of a point each rating
 * has earned but not yet shown, by registry id (ratings move in whole points). `body`: his 40 and
 * 3-cone (seconds), vertical (inches) and bench (reps) as they are now; his weight is the bio's.
 */
export interface PlayerDevelopment {
  growth: number;
  snaps: number;
  carry: Partial<Record<string, number>>;
  body: { forty: number; cone: number; vertical: number; bench: number };
  /**
   * ADR-087 P7: years earlier (minus) or later (plus) than usual each ability starts to fade, fixed
   * for life. Missing, or a group missing, reads 0 (typical), so old saves and files load.
   */
  fadeShift?: Partial<Record<AbilityGroup, number>>;
  /**
   * ADR-087 G1 (§12.13): when in his career he learns most, a hidden draw in [0, 1), fixed for life;
   * franchise's growth curve reads it as early, steady or late (the timetables live in franchise).
   * Read only under that curve; missing, franchise reads one from his id, so old saves and files load.
   */
  timing?: number;
}

/** One observer's belief about one player. All the UI and AI teams ever see. */
export interface PerceivedAttribute {
  estimate: number;
  low: number;
  high: number;
  confidence: number; // 0..1
  lastUpdated: CalendarStamp;
}

export interface PerceivedAttributes {
  readonly kind: "perceived";
  observer: TeamId | "PUBLIC";
  subject: PlayerId | StaffId;
  values: Partial<Record<string, PerceivedAttribute>>;
  knownTraits: TraitSet;
}

/**
 * Rapport between a passer and a receiver (ADR-008). Franchise-owned, engine reads only.
 *
 * NOT an attribute: it belongs to a pair rather than a player, it is not symmetric with
 * performance (a 95-rated receiver has no chemistry with a QB he met in August), and it
 * moves on the franchise clock rather than the game clock. Same shape and owner as
 * perception, deliberately a separate table — perception is *belief*, chemistry is
 * *capability*, and a scout's opinion must never change how a pass is thrown.
 */
export interface ChemistryPair {
  quarterback: PlayerId;
  receiver: PlayerId;
  /** 0-100; 50 = neutral, a competent pairing with no particular history. */
  level: number;
}

/**
 * Resolved chemistry for the players on the field, keyed passer -> receiver.
 * A snapshot computed by franchise, not a system the engine calls into.
 * Absent table => every pair reads 50 => neutral modifier => unchanged behaviour.
 */
export type ChemistryTable = Readonly<Record<string, Readonly<Record<string, number>>>>;

/** Generated appearance — deterministic from PlayerId + world seed (Portrait System §2). */
export interface Appearance {
  skinTone: number;      // 1..10
  faceShape: "round" | "square" | "long" | "oval" | "heart" | "diamond";
  featureWeight: "fine" | "average" | "heavy";
  build: "lean" | "athletic" | "thick" | "massive";
  hair: { style: string; length: string; color: string; recession: number };
  facialHair: "none" | "stubble" | "mustache" | "goatee" | "full" | "chinstrap";
  eyeColor: string;
  distinguishing: string[];
  era: number;
}

export interface PlayerBio {
  id: PlayerId;
  displayName: string;
  position: Position;
  age: number;
  heightIn: number;
  weightLb: number;
  birthRegion?: string;
  /** ADR-086 C2: "PROSPECT" while he is in a draft class and not yet picked. */
  draft: { year: number; round: number; pick: number } | "UDFA" | "PROSPECT";
  appearance?: Appearance;
  /**
   * ADR-085 K5: credited seasons under the CBA (a season with 3+ games on full pay status). Public.
   * Sets minimum salary, RFA/ERFA status and the veteran benefit; development reads it too (ADR-087).
   * Raised at the year turn. Absent reads as 0.
   */
  creditedSeasons?: number;
  /**
   * ADR-087 P2: his combine numbers, public (40 and 3-cone in seconds, vertical in inches, bench in
   * reps). Frozen on draft day: aging moves the hidden `TrueAttributes.development.body`, never this.
   * A drill he did not run is absent.
   */
  combine?: { forty?: number; cone?: number; vertical?: number; bench?: number };
  /**
   * ADR-109 H10: the number on his shirt, his for good: he takes it with him to another team, unless somebody there
   * wears it. Absent until he is handed one.
   */
  number?: number;
}

/** ADR-087 P3: where an injury happened. */
export type InjurySetting = "GAME" | "PRACTICE" | "AWAY";
/** ADR-087 P3: how long, in weeks lost: 0, 1-3, 4-8, 9 or more. */
export type InjuryBand = "DAY_TO_DAY" | "SHORT" | "LONG" | "MAJOR";

/** Public, as on an NFL injury report. What it will cost him for good is hidden (ADR-087 §7). */
export interface Injury {
  kind: string;
  weeksRemaining: number;
  playable: boolean;
  inGamePenalty?: AttributeMap;
  /** ADR-087 P3. */
  setting: InjurySetting;
  /** ADR-087 P3. */
  band: InjuryBand;
  /** ADR-087 P3: when it happened. */
  since: CalendarStamp;
}

/** ADR-087 P8: one past injury, public like an injury report. */
export interface InjuryRecord {
  kind: string;          // the importer's kind, e.g. "real:knee" (franchise maps it)
  weeks: number;         // game weeks missed
  since: CalendarStamp;  // when it started
  healed: CalendarStamp; // when he was back
}

export interface PlayerCondition {
  stamina: number;  // 0..100 current
  morale: number;   // -100..100
  injury?: Injury;
  /** ADR-087 P8: injuries before the league's first day, oldest first. Absent = none known. */
  injuryHistory?: InjuryRecord[];
}

/** Weighted need dimensions (Spec #14 §2). Hidden information. */
export type NeedId =
  | "winning" | "playingTime" | "production" | "schemeFit" | "money" | "market"
  | "loyalty" | "coachingStyle" | "roleClarity" | "lockerRoom" | "geography"
  | "championshipWindow" | "coStars" | "orgCompetence" | "influence"
  | "businessMarket" | "reunion" | "facilities" | "contractStructure"
  | "positionalCompetition" | "spite";

export type PersonalityType = "demanding" | "playersCoach" | "cerebral" | "fiery" | "quiet";

/**
 * ADR-105 B1: something a player does about a grievance, at a moment, that his team must answer
 * (ADR-105 §3): he stays away from camp until he is paid, and into the season if it comes to that
 * (`HOLDOUT`); reports to camp but does not practice (`HOLD_IN`); asks his team to trade him
 * (`TRADE_REQUEST`); rehabs an injury his own way (`OWN_REHAB`); or thinks about retiring, and people
 * hear it (`RETIREMENT_WATCH`).
 */
export type PlayerStance = "HOLDOUT" | "HOLD_IN" | "TRADE_REQUEST" | "OWN_REHAB" | "RETIREMENT_WATCH";

/**
 * ADR-105 B5: what kind of trouble off the field a man is in (§11), as vague in words as this wherever it is told (the
 * owner's Q4 b): trouble with the law; the league's drug policies; betting; or conduct his own team suspends him for.
 */
export type OffFieldKind = "LEGAL_TROUBLE" | "DRUG_POLICY" | "GAMBLING" | "TEAM_CONDUCT";

export interface PersonalitySheet {
  needs: Partial<Record<NeedId, number>>; // weights
  type: PersonalityType;
  /**
   * ADR-087 P6: how many seasons (0..2) he waits for a team after becoming unsigned before he
   * retires. A placeholder drawn when he is made, until Spec #14's needs set it. Hidden.
   */
  patience?: number;
}

export interface PlayerState {
  bio: PlayerBio;
  attributes: TrueAttributes;
  condition: PlayerCondition;
  personality: PersonalitySheet;
  teamId?: TeamId;
}

export type StaffRole =
  | "HEAD_COACH" | "OC" | "DC" | "STC" | "POSITION_COACH"
  | "SCOUTING_DIRECTOR" | "SCOUT" | "PLAYER_ENGAGEMENT" | "STRENGTH"
  | "CAP_MANAGER" | "PRESIDENT"
  /** ADR-081 G1: the general manager. Advises when the user holds the GM's decisions, makes them when not. */
  | "GM";

export interface StaffState {
  id: StaffId;
  displayName: string;
  role: StaffRole;
  age: number;
  attributes: Partial<Record<string, number>>; // CoachAttrId-keyed
  schemeFamily?: string;
  lineage: StaffId[];
  personalityType: PersonalityType;
  /** Set only for a seat holder or a president, matching `Team.staff` (ADR-080 P2). */
  teamId?: TeamId;
  /** ADR-080 P2: his résumé, oldest job first. */
  career: StaffJob[];
  /** ADR-080 P2: the last season he coached, once he has retired; absent while he is in the game. */
  retiredAfter?: number;
  /** ADR-080 P4: read only in the DC seat. Absent = the league default. */
  disguise?: DefensiveDisguiseTendency;
  /**
   * ADR-087 C1: a head coach's depth-chart leanings, 0..100 each: sticks with the incumbent, leans to
   * veterans, plays who looks best this week. Drawn from his personality type. Absent = even leanings.
   */
  lineup?: { incumbent: number; veteran: number; form: number };
  /**
   * ADR-094 W4: the player he was, when he played in this league before coaching or scouting. His
   * playing career is read from that player's record. Absent = he never played here.
   */
  formerPlayer?: PlayerId;
}

/**
 * A rated league — the output of the attributes pipeline and the input to a calibration
 * batch (ADR-015).
 *
 * It lives here, rather than in `attributes`, because two domains both need it and a type
 * two domains both need is by definition shared vocabulary. The dependency cycle pnpm
 * reported (attributes → calibration for ingestion, calibration → attributes for this type)
 * was not a packaging inconvenience to work around — it was the tooling correctly reporting
 * an architecture error. Same reasoning that put the event schema in the constitution.
 *
 * It passes `contracts.md` §10's test cleanly: this is a data shape, not logic. The harness
 * needs the *shape* of a rated league, not the pipeline that produced one.
 *
 * `provenance` and `coverage` are deliberate `unknown` slots, claimed by `attributes.md` via
 * a later petition — the same treatment `SaveFile`'s open slots get (§9), and for the same
 * reason: it keeps v0 shippable without guessing another domain's internals.
 */
export interface RatedLeague {
  teams: Team[];
  players: PlayerState[];
  provenance: unknown;
  coverage: unknown;
}

export interface CapState {
  capLimit: number;
  committed: number;
  /** The sum of this season's `DeadMoneyCharge`s for the team (ADR-085 K3). */
  deadMoney: number;
}

/** ADR-085 K3: why money stays on a team's cap for a player who is gone. */
export type DeadMoneyReason = "RELEASED" | "TRADED" | "VOIDED" | "RETIRED";

/** ADR-085 K3: one season's dead money for one player on one team. Dollars. */
export interface DeadMoneyCharge {
  team: TeamId;
  player: PlayerId;
  season: number;
  amount: number;
  reason: DeadMoneyReason;
}

/** ADR-085 R2: one reserve placement this season (`Team.reserveLog`): injured reserve's, unless `kind` names another list. */
export interface ReserveEntry {
  player: PlayerId;
  /** The day he went on. */
  placed: CalendarStamp;
  /** The day he came back to the 53; absent while he is still on it. */
  returned?: CalendarStamp;
  /**
   * ADR-105 B6: the list, when it is not injured reserve. "DID_NOT_REPORT": a holdout still away at the
   * first game (§4.1), off the 53 and unpaid; its `returned` is the day he came back or left the team.
   * ADR-105 B5: "SUSPENDED", by the league or his own team (§11), off the 53 and unpaid until his games are served.
   * Absent = injured reserve, as in every older save.
   */
  kind?: "DID_NOT_REPORT" | "SUSPENDED";
}

/** ADR-099 I1: a team's two colors, as "#rrggbb" hex (the owner's approved pair, `assets/teams/manifest.json`). */
export interface TeamColors {
  primary: string;
  secondary: string;
}

export interface Team {
  id: TeamId;
  displayName: string;
  city: string;
  /** ADR-099 I1: the team's two colors. Absent = none yet (older saves, the calibration leagues). */
  colors?: TeamColors;
  /** ADR-099 I1: the team's mark (logo), its file name in `assets/teams/logos/` ("baltimore-phantoms.png"). Absent = none. */
  mark?: string;
  roster: PlayerId[];
  /**
   * ADR-088 S3: players on a reserve list (injured reserve, PUP, non-football injury and the
   * rest). They belong to the team but are not in `roster` and do not count toward its 53.
   */
  reserve?: PlayerId[];
  /**
   * ADR-085 R2, ADR-105 B6: this season's reserve placements, in the order they were made, cleared
   * before the next season. Injured reserve's rules read only the entries without a `kind`: the four
   * games a man must miss count from `placed`, and the season's returns are the entries with
   * `returned`. `reserve` stays the list of who is on it now, for whatever reason. Saved with the
   * team. Absent = none.
   */
  reserveLog?: ReserveEntry[];
  staff: StaffId[];
  depthChart: Partial<Record<Position, PlayerId[]>>;
  /** ADR-086 C4: the practice squad, filled on cut-down day. Absent = none. */
  practiceSquad?: PlayerId[];
  capState: CapState;
  staffBudget: { limit: number; committed: number };
  /** ADR-081 G3: the course set after the end-of-season meeting. Absent until one is set. */
  direction?: TeamDirection;
  /** ADR-094 W1: the GM's stance after the latest regular-season week's games. Absent until one is set. */
  stance?: TeamStance;
  /**
   * ADR-096 M2: fans' and media's latest moods about the team, its seats and its watch list (the
   * PLAYER readings). Absent, or a subject missing, reads as 0.
   */
  mood?: MoodReading[];
}

export interface ContractYear {
  season: number;
  baseSalary: number;
  signingBonusProration: number;
  springBonus?: { amount: number; dueAt: CalendarStamp; clawbackOnRetirement: boolean };
  guarantees: { fullyGuaranteed: boolean; injuryOnly?: boolean };
  capHit: number;
  /** ADR-085 K1: paid if on the roster on a set day early in the league year. */
  rosterBonus?: number;
  /** ADR-085 K1: paid for attending the offseason programme. */
  workoutBonus?: number;
  /** ADR-085 K1: this year's share of an option bonus, spread like a signing bonus. */
  optionBonusProration?: number;
  /** ADR-085 K1: the season's total if active for every game; earned per game on the 53. */
  perGameRosterBonus?: number;
  /** ADR-085 K1: likely-to-be-earned incentives count on this year's cap; unlikely ones the next, if earned. */
  incentives?: { likely: number; unlikely: number };
  /** ADR-085 K1: the guaranteed part of this year's base salary, in dollars. */
  guaranteedSalary?: number;
  /** ADR-085 K1: a year that exists only to spread a bonus; it voids before it is played. */
  voidYear?: boolean;
}

/** ADR-085 K2: what kind of deal a contract is. */
export type ContractKind =
  | "ROOKIE" | "VETERAN" | "EXTENSION" | "MINIMUM" | "FRANCHISE_TAG" | "TRANSITION_TAG"
  | "RFA_TENDER" | "ERFA_TENDER" | "PRACTICE_SQUAD";

/** ADR-085 K2: how a contract ended before it ran out, or that it ran out. */
export type ContractEndReason = "RELEASED" | "TRADED" | "EXPIRED" | "VOIDED" | "RETIRED";

export interface PlayerContract {
  player: PlayerId;
  team: TeamId;
  years: ContractYear[];
  signedAt: CalendarStamp;
  /** ADR-085 K2. Absent in contracts written before it. */
  kind?: ContractKind;
  /** ADR-085 K2: the whole signing bonus, paid at signing, spread on the cap over at most five years. */
  signingBonus?: number;
  /** ADR-085 K2: a first-round rookie's fifth-year team option. */
  fifthYearOption?: { season: number; price: number; exercised?: boolean };
  /** ADR-085 K2: set once the contract is over. A post-June-1 release splits its dead money over two seasons. */
  ended?: { at: CalendarStamp; reason: ContractEndReason; postJune1?: boolean };
  /** ADR-095 X3: he cannot be traded unless he waives it. Absent = no clause. */
  noTradeClause?: boolean;
}

export type { AttrId, CoachAttrId };
