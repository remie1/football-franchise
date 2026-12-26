# SPEC #1 — CONTRACTS (`@ff/contracts`)

**Status:** Ratified for v0 implementation
**Owner:** Orchestrator (writes); contracts-guardian (review)
**Governed by:** ARCHITECTURE_CHARTER.md §3-D1, §4

This package is the constitution: every type that crosses a domain boundary lives here, and nothing else does. It contains **zero game logic** — the only executable code is the seeded PRNG, registry lookup helpers, and type guards. If a function makes a game decision, it does not belong here.

---

## 1. IDENTIFIERS

All entity IDs are branded strings, so the compiler rejects passing a `TeamId` where a `PlayerId` is expected:

```ts
type Brand<T, B extends string> = T & { readonly __brand: B };

export type PlayerId   = Brand<string, "PlayerId">;
export type TeamId     = Brand<string, "TeamId">;
export type GameId     = Brand<string, "GameId">;
export type PlayId     = Brand<string, "PlayId">;
export type SeasonId   = Brand<string, "SeasonId">;
export type StorylineId = Brand<string, "StorylineId">;
export type AttrId     = Brand<string, "AttrId">;
export type TraitId    = Brand<string, "TraitId">;
export type SceneId    = Brand<string, "SceneId">;
export type AssetId    = Brand<string, "AssetId">;
```

IDs are opaque. **No domain may parse meaning out of an ID string.** Real-player identity mapping (ID → real name) exists only inside the attributes importer (Charter anonymization rule).

---

## 2. THE ATTRIBUTE REGISTRY

Attributes are **data, not fields**. This is what makes the calibration agent's kill/merge/split recommendations a data migration instead of a cross-package refactor.

```ts
export interface AttributeDefinition {
  id: AttrId;
  name: string;                    // "Pass Block"
  description: string;
  positionGroups: PositionGroup[]; // which positions carry this attribute
  scale: { min: 0; max: 99 };      // fixed scale, absolute and position-agnostic (ADR-079; design doc Appendix A)
  category: "physical" | "skill" | "mental" | "knowledge";
  status: "active" | "deprecated"; // deprecated = kept for save migration, unused by engine
  introducedIn: number;            // registry schema version
  deprecatedIn?: number;
}

export interface AttributeRegistry {
  schemaVersion: number;           // bumps on ANY kill/merge/split
  attributes: Record<AttrId, AttributeDefinition>;
}
```

**Player attribute storage** is a keyed map, never named fields:

```ts
export type AttributeMap = Partial<Record<AttrId, number>>;

// The ONLY sanctioned read path (helper lives in contracts):
export function getAttr(map: AttributeMap, id: AttrId, fallback?: number): number;
```

The registry's v0 population is the attribute sheet from `match-engine.md` §4 (QB: awareness, footballIQ, decisionMaking, accuracy, armStrength, touch, pocketPatience, poise, improvisation, release, mobility; OL/DL/LB/DB/WR/RB/TE sheets likewise), plus `stamina`. The engine spec's tables refer to these by name; the engine implementation refers to them by `AttrId`.

**Registry migration rule:** a merge ("short/int/deep route running → routeRunning") ships as: new attribute definition + deprecation of the old three + a `RegistryMigration` record (below) + an engine tunables update. Saves migrate on load.

```ts
export interface RegistryMigration {
  fromVersion: number;
  toVersion: number;
  ops: Array<
    | { op: "add";    attr: AttributeDefinition; defaultFrom?: { sources: AttrId[]; method: "mean" | "max" } }
    | { op: "deprecate"; id: AttrId }
    | { op: "rename"; from: AttrId; to: AttrId }
  >;
}
```

**Schema history.** The chain of migrations lives in `registry.ts` (`MIGRATION_V1_TO_V2` onward); an `add` with no `defaultFrom` changes no map, so a player who lacks the rating reads `getAttr`'s 50. A version bump moves `SaveFile.registrySchemaVersion` (§9), never `SAVE_FORMAT_VERSION` (ADR-072). Version 6 (ADR-102 P1, `MIGRATION_V5_TO_V6`) adds three parts of a player's personality sheet, every position, `mental`, fixed for life: `footballIdentity` (how much football is his whole life), `bodyControl` (whose plan he trusts for his body: the team's doctors or his own people) and `leadership` (how far his mood carries to others; his standing on the team sets the reach). Version 7 (ADR-105 B5, `MIGRATION_V6_TO_V7`) adds `offFieldRisk` (how likely he is to find trouble away from the field), every position, `mental`, fixed for life, rolled by franchise's off-field step for every man alike. ADR-101's G4 (`learning`) takes the next free version, with its own migration.

### Measurement scales and position profiles (ADR-087 P5)

ADR-079 pins body ratings to measurements on one scale and gives each position the ratings it is built around. The generator, the draft's class maker, the stand-in importer and franchise (aging, the weekly depth chart, draft boards, cut-down day) all need the same numbers, so they live in `measures.ts`, as data with small readers beside `getAttr` (the §10 amendment below says why):

- `MEASUREMENT_SCALES`: `forty` (5.60 s reads 0, 4.22 s reads 99), `cone` (8.10 / 6.50 s), `vertical` (22 / 44 in), `strength` (`20 + 1.6 × bench + 0.12 × (weightLb − 200)`).
- `speedFromForty`, `agilityFromCone`, `jumpingFromVertical`, `strengthFrom` (rounded and clamped by `clampRating`); `onScale` and `strengthOnScale`, unrounded, for what a change in a measurement is worth.
- `POSITION_PROFILES: Record<Position, { core; secondary; keyPhysical }>` (registry ids) and `positionOverall(position, ratings)`: the core mean, or 0.7 × core + 0.3 × key physical where the position leans on its body. For depth charts, boards and cut-down day; the sim never reads it.

### Traits

Same registry pattern, boolean possession + situational bonus payload (design doc Appendix B):

```ts
export interface TraitDefinition {
  id: TraitId;
  name: string;              // "Ball Hawk"
  description: string;
  positionGroups: PositionGroup[];
}
export type TraitSet = ReadonlySet<TraitId>;
```

---

## 3. THE DUAL-LAYER ATTRIBUTE MODEL

The hidden-information pillar, as a type-level guarantee.

```ts
/**
 * Ground truth. ONLY the engine, attributes pipeline, and calibration may consume this, plus five
 * franchise steps until perception exists (ADR-087 §7): the development week, the injury draws,
 * the coordinators' (blurred) read for the depth chart, the morale step, and the retirement
 * review's rating-fall term (ADR-087 §12.4.3, NEW-1).
 */
export interface TrueAttributes {
  readonly kind: "true";
  values: AttributeMap;
  traits: TraitSet;
  development?: PlayerDevelopment;  // ADR-087 P1, P7, G1: { growth, snaps, carry, body: { forty, cone, vertical, bench }, fadeShift?, timing? }; absent = never changes
}

/**
 * One observer's belief about one player. This is all the UI and AI teams ever see. Until it exists the UI has one thing
 * more: your own coordinators' read of your own men, in words, in order and as a range (ADR-110 H13, H17), never the
 * rating itself.
 */
export interface PerceivedAttribute {
  estimate: number;        // center of belief
  low: number;             // confidence band
  high: number;
  confidence: number;      // 0..1, drives band width and reveal pacing
  lastUpdated: CalendarStamp;
}

export interface PerceivedAttributes {
  readonly kind: "perceived";
  observer: TeamId;        // whose belief this is (the human's team is just another observer)
  subject: PlayerId;
  values: Partial<Record<AttrId, PerceivedAttribute>>;
  knownTraits: TraitSet;   // traits reveal discretely, via events
}
```

**Truth-layer events (ADR-087 §7).** Some franchise events carry true values: `RATINGS_CHANGED` and `INJURY_HEALED`, listed in `TRUTH_LAYER_EVENT_TYPES` (`isTruthLayerEvent`). They are kept for calibration, saves and franchise's own checks, are filtered out before the news desk, are never shown in the UI and are never read by computer teams' decisions. Everyone else learns of a change only through perception (`PERCEPTION_UPDATED`).

The `kind` discriminant means a function typed to accept `PerceivedAttributes` cannot be handed truth by accident. The franchise domain owns *how* perception updates (scouting, game exposure, reveal curves — Spec #6); contracts only owns the shape.

---

## 4. PLAYER, TEAM, ROSTER, CONTRACT

```ts
export type PositionGroup = "QB" | "RB" | "FB" | "WR" | "TE" | "OL" | "DL" | "LB" | "DB" | "K" | "P";
export type Position = "QB" | "RB" | "FB" | "WR" | "TE" | "LT" | "LG" | "C" | "RG" | "RT"
  | "DE" | "DT" | "NT" | "OLB" | "MLB" | "ILB" | "CB" | "FS" | "SS" | "K" | "P";

export interface PlayerBio {
  id: PlayerId;
  displayName: string;      // real name in dev, generated name post-anonymization — same field
  position: Position;
  age: number;
  heightIn: number;
  weightLb: number;
  birthRegion?: string;     // supports "home game for player from X" modifiers later
  draft?: { year: number; round: number; pick: number } | "UDFA" | "PROSPECT";  // ADR-086 C2: "PROSPECT" = in a class, not yet picked
}

export interface PlayerState {
  bio: PlayerBio;
  attributes: TrueAttributes;      // carried at the world level; perception filters access
  condition: PlayerCondition;      // franchise-owned, engine-consumed (pre-approved channel)
}

export interface PlayerCondition {
  stamina: number;                 // 0..100 current, vs. stamina attribute = recovery rate
  morale: number;                  // -100..100; narrative writes via NarrativeEffect only
  injury?: Injury;                 // ADR-087 P3: { kind, weeksRemaining, playable, inGamePenalty?, setting, band, since }
  injuryHistory?: InjuryRecord[];  // ADR-087 P8: injuries before the league's first day, oldest first
}

export interface Team {
  id: TeamId;
  displayName: string;
  city: string;
  roster: PlayerId[];
  reserve?: PlayerId[];            // ADR-088 S3: reserve lists (IR, PUP, NFI...); not in roster, not in the 53
  reserveLog?: ReserveEntry[];     // ADR-085 R2, ADR-105 B6: this season's reserve placements, cleared before the next season
  depthChart: Partial<Record<Position, PlayerId[]>>;
  capState: CapState;
}

export interface ReserveEntry {    // ADR-085 R2: one placement; the four games count from `placed`,
  player: PlayerId;                // the season's returns are the entries with `returned`
  placed: CalendarStamp;
  returned?: CalendarStamp;
  kind?: "DID_NOT_REPORT"          // ADR-105 B6: a holdout still away at the first game; absent = injured reserve,
    | "SUSPENDED";                 // whose rules read only the entries without a kind. B5: a man serving a suspension
}

export interface CapState {
  capLimit: number;
  committed: number;
  deadMoney: number;
}

export interface PlayerContract {
  player: PlayerId;
  team: TeamId;
  years: ContractYear[];
  signedAt: CalendarStamp;
}

export interface ContractYear {
  season: number;
  baseSalary: number;
  signingBonusProration: number;
  springBonus?: { amount: number; dueAt: CalendarStamp; clawbackOnRetirement: boolean }; // design-notes mechanic
  guarantees: { fullyGuaranteed: boolean; injuryOnly?: boolean };
  capHit: number;                  // derived; franchise computes, stores for display
}
```

Cap *math* lives in franchise; contracts only defines shapes.

**ADR-085 K1-K5 (salary cap and player contracts), all optional so older data still loads:**

- `ContractYear` gains `rosterBonus`, `workoutBonus`, `optionBonusProration`, `perGameRosterBonus`,
  `incentives { likely, unlikely }`, `guaranteedSalary` (dollars) and `voidYear`.
- `PlayerContract` gains `kind: ContractKind` (`ROOKIE | VETERAN | EXTENSION | MINIMUM | FRANCHISE_TAG |
  TRANSITION_TAG | RFA_TENDER | ERFA_TENDER | PRACTICE_SQUAD`), `signingBonus`, `fifthYearOption
  { season, price, exercised? }` and `ended { at, reason: ContractEndReason, postJune1? }`.
- `DeadMoneyCharge { team, player, season, amount, reason: "RELEASED" | "TRADED" | "VOIDED" | "RETIRED" }`;
  `CapState.deadMoney` is the sum of a team's charges for the season.
- `CapSeason { season, cap, projectedLow?, projectedHigh? }` (in `save.ts`).
- `PlayerBio.creditedSeasons` (CBA credited seasons; public; shared with ADR-087).

**ADR-087 (players age, grow and get hurt):**

- P1 `TrueAttributes.development?: PlayerDevelopment` = `{ growth, snaps, carry: Partial<Record<attr, number>>, body: { forty, cone, vertical, bench } }`, hidden: his growth rate, career snaps, the unshown fraction of each rating, and his body now. Absent = the player never changes.
- P2 `PlayerBio.combine?: { forty?, cone?, vertical?, bench? }`, public, frozen on draft day.
- P3 `Injury` gains `setting: "GAME" | "PRACTICE" | "AWAY"` (`InjurySetting`), `band: "DAY_TO_DAY" | "SHORT" | "LONG" | "MAJOR"` (`InjuryBand`; 0, 1-3, 4-8, 9+ weeks) and `since: CalendarStamp`. Injuries are public; their lasting cost is not.
- P4 `GameParticipation { player, team, snaps: { offense, defense, special }, contests: { attr, won, lost }[] }` (in `league.ts`): who played a game and how, handed back beside its result by whoever played it.
- P6 `PersonalitySheet.patience?: number` (0..2 seasons an unsigned player waits before he retires; a placeholder until Spec #14).
- C1 `StaffState.lineup?: { incumbent, veteran, form }` (0..100 each): a head coach's depth-chart leanings.
- P7 `ABILITY_GROUPS` / `AbilityGroup` (the 12 ability groups, names only) and `PlayerDevelopment.fadeShift?: Partial<Record<AbilityGroup, number>>` (in `players.ts`): for each ability, how many years earlier (minus) or later (plus) than usual it starts to fade, fixed for life; missing, or a group missing, reads 0. Drawn by the generator, written by the importer for real veterans, read by franchise's development step; the curves stay in franchise.
- P8 `InjuryRecord { kind, weeks, since, healed }` and `PlayerCondition.injuryHistory?: InjuryRecord[]` (in `players.ts`): injuries before the league's first day, oldest first, public like an injury report; absent = none known. Written by the importer only; franchise seeds its own injury memory from it once.
- G1 `PlayerDevelopment.timing?: number` (in `players.ts`, ADR-087 §12.13): when in his career he learns most, a hidden draw in [0, 1), fixed for life. Franchise's growth curve reads it as early, steady or late; the timetables stay in franchise. Read only under that curve; missing, franchise reads one from his id.
- G2 `GameParticipation.uses?: { attr, n }[]` (in `league.ts`, ADR-087 §12.13): every rating his rolls named in the game, opposed or not, each counted once a roll. Filled by the season runner only when asked (the growth curve reads it); absent, nothing reads it.

The rookie scale, minimum salaries and tag formulas are CBA data and live in franchise.

### The draft (ADR-086)

`DraftPick { draft, round, originalTeam, owner, kind: DraftPickKind, overall?, condition?: { text, rule: PickCondition, settled? } }` (C1): who each pick belonged to and who holds it. `DraftPickKind` is `REGULAR | COMPENSATORY | SPECIAL_COMPENSATORY`; `PickCondition` is `PLAYING_TIME | PLAYOFF_FINISH | PICK_SWAP | OTHER`, settled from the game's own seasons. `DraftClass { draft, prospects }` (C2). `Team.practiceSquad?` (C4), filled on cut-down day. `LeagueRules` gains optional `offseasonRosterLimit` (90), `draft: { rounds, compensatoryLimit, compensatoryPerTeam }` (7, 32, 4) and `cutdown` (C3). All in `league.ts`, `players.ts`, `save.ts`.

### Coaching staff (ADR-080)

`StaffState` (in `players.ts`) is a coach or a president. The staff shapes it uses live in `staff.ts`.

```ts
export type StaffRole =
  | "HEAD_COACH" | "OC" | "DC" | "STC" | "POSITION_COACH"
  | "SCOUTING_DIRECTOR" | "SCOUT" | "PLAYER_ENGAGEMENT" | "STRENGTH"
  | "CAP_MANAGER" | "PRESIDENT"
  | "GM";                          // ADR-081 G1: advises when the user holds the GM's decisions, makes them when not

export interface StaffState {
  id: StaffId;
  displayName: string;
  role: StaffRole;                 // current or most recent role
  age: number;
  attributes: Partial<Record<string, number>>; // CoachAttrId-keyed, one 1-99 ruler (ADR-080 §4)
  schemeFamily?: string;           // sets the coach's side of the ball; absent for a president
  lineage: StaffId[];              // head coaches he worked under (the coaching tree)
  personalityType: PersonalityType;
  teamId?: TeamId;                 // a seat holder or a president only, matching Team.staff
  career: StaffJob[];              // ADR-080 P2: his résumé, oldest job first
  retiredAfter?: number;           // ADR-080 P2: the last season he coached, once retired
  disguise?: DefensiveDisguiseTendency; // ADR-080 P4 (ADR-075 §3.2): read only in the DC seat
  formerPlayer?: PlayerId;         // ADR-094 W4: the player he was, if he played in this league
}

export type StaffDepartureReason = "FIRED" | "HIRED_AWAY" | "RETIRED" | "CONTRACT_EXPIRED"; // P3

export interface StaffContract {   // P1; money is dollars per season
  staff: StaffId;
  team: TeamId;
  role: StaffRole;
  firstSeason: number;
  lastSeason: number;
  salary: number;
  signedAt: CalendarStamp;
  terminated?: { at: CalendarStamp; reason: StaffDepartureReason }; // a FIRED salary still counts (dead money)
}

export type CoachingLevel = "NFL" | "COLLEGE";

export interface StaffJob {        // P2: one job on a résumé
  level: CoachingLevel;
  role: StaffRole;
  team?: TeamId;                   // a job in this league; absent for college
  employer: string;                // the team's or the college programme's name
  firstSeason: number;
  lastSeason?: number;             // absent while he holds it
  seasons: StaffJobSeason[];
  ended?: StaffDepartureReason | "PROMOTED";
}

export interface StaffJobSeason {
  season: number;
  record: WinLossTie;              // the team's regular season
  rosterRank?: number;             // 1 = best roster; absent when not known
  unitRank?: number;               // a coordinator's unit, 1 = best
  playoffs?: { wins: number; champion: boolean };
}

export interface DefensiveDisguiseTendency { // P4, ADR-075 §3.2; absent fields = league defaults
  readonly passSnapMaskShare: number;        // share of passing snaps disguised
  readonly lookWeights?: Readonly<Record<string, number>>;
  readonly lateShare?: number;
  readonly frontLookShare?: number;
}
```

Hiring, firing and contract *rules* live in franchise; contracts only defines shapes.

### Relationships (ADR-084)

How one person on a staff gets on with another, or with the human who runs the team (`relationships.ts`).
A view runs one way: the DC's view of the GM is not the GM's view of the DC.

```ts
export type RelationshipParty = { staff: StaffId } | { user: TeamId }; // V1: the human has no staff record
export type RelationshipWord = "close" | "good" | "professional" | "strained" | "broken"; // how a view is shown

export interface RelationshipView {  // V1: one person's view of another
  from: StaffId;                     // whose view; the human holds none
  of: RelationshipParty;
  score: number;                     // -100..+100
  rift?: { since: CalendarStamp; cause: string }; // a grudge the view's holder has
}
```

Rest points, drift, moves and rifts are franchise's rules (the ledger); nothing in the sim reads a view.

### The end-of-season staff meeting (ADR-081)

The GM is a staff seat (G1, `StaffRole` gains `"GM"`). A team carries the course set after the meeting
(G3, `Team.direction?: TeamDirection`). The meeting's record lives in `meeting.ts` (G2):

```ts
export type TeamDirection = "CONTEND" | "RETOOL" | "REBUILD";                       // G3
export type MeetingPoint = "LUCK" | "GOOD_AND_BAD" | "HOLES" | "DECLINE" | "LOSSES" | "NEXT_WINS"
                         | "GROWTH" | "MONEY_CLIFF" | "WINDOW";                        // the nine points
export type AccuracyGrade = "SHARP" | "CLOSE" | "OFF" | "MISS";                       // hidden until the report card

export interface MeetingClaim { point: MeetingPoint; verdict?: string; groups?: string[]; players?: PlayerId[]; wins?: number; direction?: TeamDirection }
export interface MeetingTake { speaker: StaffId; claim: MeetingClaim; grade: AccuracyGrade; certainty: number /* 0-100, fixed */; volunteered: boolean }
export interface MeetingClash { point: MeetingPoint; between: [StaffId, StaffId]; heat: "POLITE" | "OPEN_ARGUMENT" | "RIFT" }
export interface StaffMeeting { team: TeamId; season: number; at: CalendarStamp; takes: MeetingTake[]; clashes: MeetingClash[] }
```

The coach skill registry gains the meeting's five skills (G5): `performanceAnalysis`, `forecasting`,
`capManagement`, `marketSense` (season) and `nuance` (career), on the same 1-99 ruler. Who says what,
how it is graded and how sure he is are franchise's rules.

ADR-102 P2 appends four personality traits after them, all career: `edge` (every coach: how demanding
and abrasive he is) and three read only on the president, `patience`, `handsOn` and `playersVoice`.
Franchise draws them when personality is built; until then a coach reads 50 on them.

---

## 5. AUTHORITY TAGS

```ts
export type Authority = "COACH" | "GM" | "PRESIDENT";

/** Every player-facing decision crossing a boundary is wrapped: */
export interface Decision<T extends string, P> {
  type: T;                  // e.g. "SIGN_FREE_AGENT", "CALL_PLAY", "SET_TICKET_PRICES"
  authority: Authority;
  payload: P;
  decidedBy: "HUMAN" | "NPC";
  at: CalendarStamp;
}
```

v1: the human holds `COACH` + `GM`; every `PRESIDENT` decision resolves `decidedBy: "NPC"`. Future separated modes and same-franchise multiplayer are permission masks over these tags — no new machinery. The **owner** is not an Authority: the owner exists only as a narrative pressure source (Charter §3-D5/D6) and never appears in this enum.

---

## 6. THE EVENT SCHEMA

The single source of truth. Two families share an envelope:

```ts
export interface EventEnvelope<TType extends string, TPayload> {
  seq: number;              // monotonic within its stream
  type: TType;
  payload: TPayload;
  at: CalendarStamp;        // franchise events: calendar time
}

/** Family 1: MATCH events — emitted by the engine, per play. */
export interface MatchEventBase {
  gameId: GameId;
  playId: PlayId;
  tick?: number;            // 0.5s increments where applicable (design doc §2)
}
```

### 6.1 Match event types (v0 set)

Derived directly from `match-engine.md`; every roll and resolution the debug printout (§17) displays is one of these, because the printout **is** a renderer over this stream:

| Type | Payload sketch |
|---|---|
| `PLAY_START` | offense/defense play calls, personnel, situation (down, distance, LOS, clock, score); last, `snap`: where every man stands at the snap (`SnapPicture`, ADR-090 S1 and S2; absent when the play-caller drew none), carried in on the calls (`PlayCalls.snap`, S5) |
| `PRESNAP_READ` | actor, check kind (coverageShell / blitz / audible), roll detail, result tier |
| `SIDELINE_ADJUSTMENT` | what moved one defense's read of one offense's snap count between snaps (ADR-092 R3, `stem.ts`): the film read at the offense's first snap (ceiling, share, read), the halftime step, or the offensive coordinator's change of count (his notice, the new word and whether the defensive coordinator read it, the hard counts, the habit), each with the read before and after; play-scoped, right after `PLAY_START` of the snap where it first counts |
| `STEM` | the stem at the line (ADR-091 M4, ADR-092 R2, `stem.ts`): the Mike who called it, the linemen it moves, the quarterback's count, the count read at that snap, the Mike's timing, where the moved men are at the snap, snapped on movement and re-called when they were asked, who was caught moving, and the timing roll's `rollRef`; one per snap whose defense's call carries `stem` (M2), after the play's sideline adjustments |
| `TICK` | tick number (marks time advancing) |
| `CHECK` | **the workhorse**: `{ checkKind, actors, roll: RollDetail, target, opposedRoll?, resultTier, marginOfSuccess }`. ADR-091 M3 adds `stem_timing`, `stem_shift` and `snap_on_movement` and gives `communication` its first producer (the center's re-call); ADR-092 R4 adds `adjustment_notice`, `adjustment_read` and `habit_drop`; ADR-093 F4 adds the officials' `official_sees` and `phantom_flag`, which always carry `rollRef` (the `penalty_check` they judge, or, from `pocket-1.s7`, ADR-089 P23, the `pocket_movement` CHECK of a foul a decision commits) and `target`, never `opposedRoll`, and are never a `PRESNAP_READ`, nor is any `penalty_check`; ADR-089 P6 adds `arrival_contest`, a rusher reaching the quarterback with the ball in his hand (under `pocket-1` from `pocket-1.s4` only): a rated `:contest` (the rusher's die and the quarterback's, each on its own label) or an unrated `:contest2` (one die against a target), banded RUSHER_SACKS or QB_SHEDS, and, from `pocket-1.s7` (ADR-089 P15), a SIDESTEP's `:dodge` (the rusher's die against the quarterback's), banded RUSHER_CONNECTS or QB_DODGES, never a `PRESNAP_READ`; ADR-089 P12 adds `scramble_drill`, the scramble drill's fresh rep for each covered receiver at an escape he wins (under `pocket-1` from `pocket-1.s6` only): the receiver's d100 against the defender's side with no die, banded TRAILING, EVEN or IN_FRONT, its `rollRef` the escape's `scramble` CHECK, and, from `pocket-1.s7` (ADR-089 P24), the same rep at the hemmed-in pick's DRILL, its `rollRef` that pick's `pocket_movement` CHECK, and that pick's `pocket_movement` CHECK names that tick's `box_feel` CHECK as its `rollRef` when one was drawn, never a `PRESNAP_READ`; ADR-089 P13 adds `pocket_sense`, one look of the quarterback's for one rusher (under `pocket-1` from `pocket-1.s7` only): his d100 and its terms against the league's one sight target, keyed by tick and rusher (`:sense`, or `:return` for a man who came round behind him), banded EARLY, LATE or MISSED, with no `rollRef` (P13r: on a play whose rules carry the one roll in place of looks, each is that roll instead, one at the snap or at a threat's creation for a man not registered then, none for a threat the clock retires as it is created, a record that replaces his live one or a bull rusher's, and one at a return, which may share a tick with the first; it has its own target and no term for the time left, is EARLY at a margin of 0 or more whatever time is left, and when LATE registers him only once he is half a second or less from arriving), never a `PRESNAP_READ`; ADR-089 P22 adds two kinds (under `pocket-1` from `pocket-1.s7` only, and `pocket_feel` never while his guess is set at the truth, `box_feel` never while his feel for the box is set at the truth): `pocket_feel`, his guess of a registered rusher's time (`:feel`, one d100 with no modifier, banded LONG, SHORT or EXACT, its `rollRef` the look that registered him), and `box_feel`, his feel for the tackle box at the hemmed-in pick (`:box`, one d100 against his wrong-feel chance, banded OUTSIDE or INSIDE), each never a `PRESNAP_READ` |
| `POCKET_STATUS` | clean / pressure / collapsing / immediate / sack |
| `ROUTE_STATUS` | receiver, route, phase (jammed / developing / open / decaying), opennessBase |
| `QB_READ` | target read, perceivedOpenness, effectiveOpenness, varianceRoll |
| `QB_DECISION` | target selected / hold / scramble / throwaway, decisionQualityTier; ADR-089 P11 adds `direction` (`RunSide`), the side he went, on the SCRAMBLE of an escape he won and the HOLD of one he was contained on (under `pocket-1` from `pocket-1.s6`), and on a slide's decision from ADR-089 step 7; ADR-089 P14 adds the choice SLIDE_POCKET, his slide of the pocket, once a play (under `pocket-1` from `pocket-1.s7` only; not SLIDE, the play cards' slide protection), and P15 SIDESTEP, his try to make a registered rusher miss, once a play, decided by the `arrival_contest` CHECK on `:dodge` that follows it |
| `QB_HIT` | a rusher reached the quarterback while the ball was in his hand or leaving it (ADR-089 P7, under `pocket-1` from `pocket-1.s4` only): `qb`, `rusher`, `phase` (`QbHitPhase`: ARRIVAL, THROWING, SHED or SACK), `contactSeconds`, and optionally `rollRef` (the `arrival_contest` CHECK behind a SHED or a SACK), `approach` (`RushApproach`), `from` (`ContactFrom`: FRONT, SIDE or BEHIND) and `seen` (from `pocket-1.s7`, ADR-089 P21, on a play whose rules (named by `PLAY_START`) carry sight by looks or the one roll, true when he had registered the man before the contact, by a look or the one roll (`pocket_sense`, P13 and P13r; a LATE one roll registers him only once he is half a second or less from arriving) or, for a bull rusher, at the push window's first report with no look (under the one roll, also at the snap or at his threat's creation with no roll, if that comes first), and the man had not since come round behind the quarterback unregistered; on a play whose rules carry the unseen-if-unregistered caught-escape rule, on a caught escape by a man still in his block, who gets no look, true when the band of the `pocket_movement` CHECK behind the escape has him checking such men (SOUND every one, RUSHED the men in front of him, PANICKED none; ADR-089 §4.8 as AM-4 restates it); false otherwise; on any other play it is true, as before ADR-089 step 7); an ARRIVAL or THROWING hit comes before its THROW, a SHED or SACK right after its CHECK |
| `THROW` | throwType, velocity, laneChecks[], accuracyTier; ADR-089 P8 adds `releaseSeconds`, the seconds from the snap the ball left his hand in whole milliseconds, on every aimed THROW from the pocket of a play whose rules carry the throwing motion (`pocket-1` from `pocket-1.s4`); absent on a throw after an escape (no motion on the run, ADR-089 AM-7 item 6), under `legacy` and `pocket-1.s1` to `.s3` (P8a) |
| `THROWAWAY` | the ball thrown away, the act after `QB_DECISION` THROWAWAY (ADR-056): `cause` (`ThrowawayCause`), POCKET_DURESS with the `pocket_movement` CHECK behind it as `rollRef` (from `pocket-1.s7` also at the hemmed-in pick, ADR-089 P24), or CLOCK_EXPIRED with no roll; ADR-089 P9 adds OUT_OF_POCKET, the throwaway after an escape, with the deadline pick's `pocket_movement` CHECK as `rollRef` (under `pocket-1` from `pocket-1.s6` only); ADR-089 P10 adds `outsideTackleBox`, whether he was outside the tackle box (his true place, not his feel: false in the pocket, the hemmed-in pick included, true after an escape), on every throwaway of a play whose rules carry step 6's throwaway rule or its deadline pick (ADR-089 P10r) |
| `CATCH_RESOLUTION` | catchType, roll detail, outcome |
| `TIPPED_BALL` | roll1 (deflection quality, finalTN), eligiblePlayers, roll2 attempts[], recoveredBy? |
| `YAC_ZONE` | zone, encounters (blocks, tackle attempts), yardsInZone |
| `RUN_RESOLUTION` | gap battles[], rbVisionCheck, secondLevel[], tackleAttempts[] |
| `ENV_APPLIED` | which weather/stamina/noise modifiers actually fired this play |
| `STAMINA_DELTA` | per-player drain/recovery |
| `FOUL` | a foul a player committed, flagged or not (ADR-093 F2): kind, player, team, when (`FoulTiming`: before the snap, at it, during the play, after it), yard line (`yardLine`, yards from the snapping team's own goal line), its roll (`rollRef`: its `penalty_check`, or, for a foul a decision commits, that decision's CHECK: from `pocket-1.s7`, ADR-089 P23, intentional grounding at the hemmed-in pick names that pick's `pocket_movement` CHECK), flagged or not. Written inside its play, before `PLAY_RESULT` |
| `PENALTY` | a flag (ADR-093 F3): the foul called (`FoulKind`), the man flagged and his team, the roll of the moment flagged (`rollRef`: its `penalty_check`, or, ADR-089 P23, the `pocket_movement` CHECK of a foul a decision commits), free play or not; what became of it (enforced, declined, offset, superseded) and, when enforced, how (`PenaltyEnforcement`: spot, yards, half the distance, and what it did to the down, `PenaltyDown`: an automatic first down, a loss of down, or yards only; or a safety, with its spot and yards only). Written inside its play, before `PLAY_RESULT`, whose yards it never changes |
| `PLAY_RESULT` | yards, clock runoff, turnover?, score?, newDown/Distance |
| `GAME_END` | final score, per-player statlines (aggregated by engine from its own events) |

```ts
export interface RollDetail {
  die: "d100" | "d20";
  raw: number;
  modifiers: Array<{ source: string; attr?: AttrId; trait?: TraitId; value: number }>;
  total: number;
  rngLabel: string;          // PRNG fork label — makes every roll auditable & replayable
}
```

`CHECK.checkKind` is a closed string union (`"release_vs_press" | "man_coverage" | "run_block" | "pass_rush_tick" | ...`) enumerated in v0 from the design doc's tables. Adding a mechanic = adding a kind (contract petition, but a lightweight pre-approved category since it extends rather than reshapes).

**Consumer contract:** streams are append-only and consumed read-only. Debug text, calibration statistics, UI replay, and narrative triggers subscribe; none may require the engine to know they exist.

### 6.2 Franchise event types (v0 set)

`CALENDAR_PHASE_ENTERED`, `DEADLINE_REACHED`, `CONTRACT_SIGNED / RESTRUCTURED / EXPIRED` (`CONTRACT_SIGNED` may carry `kind`, `years`, `value`, `guaranteed`; `CONTRACT_EXPIRED` is `{ player, team }`, ADR-085 K6), `CAP_SET` (`{ season, cap }`) and `OPTION_EXERCISED` (`{ player, team, season }`) (ADR-085 K6), `PLAYER_RELEASED / RETIRED (immediate|slow|late|season end; ADR-087 E4/E6)`, `TAG_APPLIED`, `TRADE_PROPOSED / EXECUTED / REJECTED`, `DRAFT_PICK_MADE`, `SCOUT_REPORT_FILED` (perception delta), `INJURY_OCCURRED / RECOVERED`, `MORALE_CHANGED`, `PRESSURE_EVENT` (owner mandate / hot seat), `PRESS_STORY_PUBLISHED`, `AWARD_GIVEN`, `GAME_SCHEDULED / COMPLETED`, `STAFF_HIRED` (`{ staff, team, role: StaffRole }`) and `STAFF_DEPARTED` (`{ staff, team, reason: StaffDepartureReason }`), typed by ADR-080 P3.

The draft (ADR-086 C5): `DRAFT_PICK_MADE` may carry `overall` and `kind`; `COMPENSATORY_PICKS_AWARDED` (`{ draft, picks: { team, round, kind }[] }`), `DRAFT_PICK_CONDITION_SETTLED` (`{ draft, originalTeam, owner, round, text }`) and `WAIVER_CLAIMED` (`{ player, from, to }`).

Injured reserve (ADR-085 R1): `RESERVE_PLACED` (`{ player, team, list: "INJURED", weeks }`, `weeks` his injury's weeks remaining when he went on) and `RESERVE_ACTIVATED` (`{ player, team }`), one for every move onto and off the list (public, like the transaction wire). Who is on it now is `Team.reserve`; this season's placements are `Team.reserveLog` (R2). A holdout on the list as `DID_NOT_REPORT` (ADR-105 B6) sends neither event: his stance's events tell it; nor does a suspended man, on it as `SUSPENDED` (B5): his suspension's events do.

Players age, grow and get hurt (ADR-087): `RATINGS_CHANGED` (E1, truth layer: `{ team?, changes: { player, attr, from, to }[], body?: { player, measure, from, to }[] }`, one per team per week plus one for free agents), `INJURY_OCCURRED` gains `setting`, `band` and `game?` (E2, public), `INJURY_HEALED` (E3, truth layer: `{ player, lasting: { attr, from, to }[], body? }`), and the COACH decisions `DEPTH_CHART_CHANGED` (`{ team, position, up?, down?, situation: OPEN_COMPETITION | INJURY_COVER | STARTER_RETURNS | KEPT_AFTER_INJURY | FORM | SUDDEN | YOUTH_LOOK | SHAKE_UP (the last two ADR-094 W3), authority, decidedBy }`), `POSITION_BATTLE_DECLARED` (`{ team, position, players, ... }`) and `POSITION_BATTLE_ENDED` (`{ team, position, starter, ... }`) (E5, public).

- E4/E6 `PLAYER_RETIRED { player, timing, reason?, team? }`: `reason` "UNSIGNED" = nobody signed him in time (ADR-087 §6.1), "OWN_CHOICE" = he chose to (§12.4), absent = his own choice (saves before E6); `team` = the team he left, absent for a free agent; `timing` IMMEDIATE (the review), SLOW (free agency opens), LATE (camp opens) or SEASON_END.

The end-of-season meeting (ADR-081 G2, G3): `STAFF_MEETING_HELD` (`{ meeting: StaffMeeting }`, every take with its hidden grade), `MEETING_CERTAINTY_ASKED` (`{ team, season, speaker, point, certainty }`, the user asked "how sure are you?") and `TEAM_DIRECTION_SET` (`{ team, season, direction, authority }`). ADR-094 W1 and W2: `Team.stance?: TeamStance` (`"BUY" | "HOLD" | "SELL"`), set by the GM after a regular-season week's games with `TEAM_STANCE_SET` (`{ team, season, week, stance, authority: "GM" }`), apart from the yearly direction; `COURSE_ARGUED` (`{ team, season, week, gm, coach, gmStance, coachStance, heat, winner?, outcome }`) when the GM and the head coach argued it.

The locker room (ADR-102 P3, ADR-101 G3 by name and shape): `LOCKER_ROOM_READ` (`{ team, room, groups }`,
`groups` a partial record by position group), once a team a week in the season, each reading -100 (lost)
to 100 (united), 0 neutral; no event, or a group left out, reads 0.

The draft buzz (ADR-095 X5): `DRAFT_BUZZ` (`{ draft, prospects: { player, position, from, to, reason? }[],
needs: { team, positions }[] }`), the public's read of a coming draft: the prospects seen as early picks
with the range of picks each is projected to go in, and the teams seen to need a position. A prospect's
`reason` (ADR-102 P4) is "CHARACTER" when a red flag on him leaked; absent, none is given.

The GM's cap briefing (ADR-103 C3): `GM_CAP_BRIEFING` (`CapBriefing`: `{ team, gm, moment, at, books,
warnings, restructures }`), sent to the coach's own team only, a week before each money window
(`CapMoment`: `SEASON_END`, `RESIGNING`, `FREE_AGENCY`, `DRAFT`, `CUTDOWN`, `TRADE_DEADLINE`). `books` are
five league years of `CapSeasonBooks` (cap with carryover, pay, dead, men, fill, draft class, room, room
after a full roster and the class, what routine restructures could free), exact dollars; `warnings` are
`CapWarning`s (`kind` franchise's own name, `level` `NOTE | CAUTION | CONFIRM`, the last what a move would
need the coach's second confirm for); `restructures` the first season's routine restructures with what each
frees. The same books and warnings are meant for a move's confirm screen (C1).

`RELATIONSHIP_CHANGED` (ADR-084 V2) is a view that moved: `{ from, of, delta, cause, before, after, rift?: "OPENED" | "REPAIRED" }`, once per move and once whenever the weekly drift changes a view's word.

`PRESS_STORY_PUBLISHED` (ADR-082 N1) is narrative's news: `{ kind, headline, importance: 1..5, teams, games, subjects }`, where `kind` names the story rule that wrote it. `GameResult` may carry `periods` (ADR-082 N2), the points per period as in `GAME_END.payload.periods`, which is what stories like "rallied from 17 down" read.

Narrative consumes both families; its write-backs are **not** events but a constrained effect type:

```ts
export type NarrativeEffect =
  | { kind: "MORALE_DELTA"; player: PlayerId; delta: number; reason: StorylineId }
  | { kind: "AVAILABILITY"; player: PlayerId; status: "suspended" | "excused" | "returned"; weeks?: number; reason: StorylineId }
  | { kind: "REPUTATION_DELTA"; scope: "coach" | "franchise"; axis: string; delta: number; reason: StorylineId }
  | { kind: "PRESSURE_DELTA"; delta: number; reason: StorylineId }
  | { kind: "RELATIONSHIP_DELTA"; from: StaffId; of: RelationshipParty; delta: number; rift?: "OPEN" | "REPAIR"; reason: StorylineId }; // ADR-084 V3
```

This closed union is the entire surface through which stories touch the game (Charter §3-D6). Expanding it = contract petition.

---

## 7. CALENDAR

```ts
export interface CalendarStamp {
  season: number;            // e.g. 2026
  phase: CalendarPhase;
  week: number;              // phase-relative
  day: number;               // 1..7
}

export type CalendarPhase =
  | "TRAINING_CAMP" | "PRESEASON" | "REGULAR_SEASON" | "PLAYOFFS"
  | "OFF_EVAL"          // Feb — evaluations, immediate retirements, tag window
  | "OFF_RESET_FA"      // Mar — combine, tampering, cap compliance, FA phases
  | "OFF_DRAFT"         // Apr — spring workouts I, draft
  | "OFF_ROOKIES_OTAS"  // May — rookie camp, spring II, OTAs
  | "OFF_SUMMER";       // Jun–Jul — June 1 cuts, minicamp, tag deadline, dead period
```

Phase semantics, deadlines, and transitions are franchise logic (Spec #5); contracts fixes only the vocabulary so events and saves are stable.

---

## 8. THE PRNG

```ts
export interface Rng {
  /** [0,1) */ next(): number;
  int(minIncl: number, maxIncl: number): number;
  d100(): number;
  d20(): number;
  /** Deterministic child stream. Label appears in RollDetail.rngLabel. */
  fork(label: string): Rng;
  readonly seed: string;
  readonly label: string;
}
export function createRng(seed: string): Rng;
```

Requirements: pure TS implementation (splitmix/xoshiro-class; no Node crypto so it runs identically in browser workers); **forking is mandatory design practice** — the engine forks per play (`game:{id}/play:{n}`) and per subsystem, so parallel calibration batches and partial replays stay deterministic; `Math.random` is banned repo-wide (guardian audits).

---

## 9. SAVE FORMAT

```ts
export interface SaveFile {
  formatVersion: number;
  createdBy: string;                 // app version
  registrySchemaVersion: number;     // gate: migrations run if behind current
  worldSeed: string;
  calendar: CalendarStamp;
  world: {
    teams: Team[];
    players: PlayerState[];
    staff: StaffState[];                   // coaches and presidents, retired coaches included (their résumés feed trees)
    staffContracts?: StaffContract[];      // ADR-080 P1; optional, so saves written before it still load
    relationships?: RelationshipView[];    // ADR-084 V1: every view, one entry per direction; optional, as above
    meetings?: StaffMeeting[];             // ADR-081 G2: each team's last end-of-season meeting; optional, as above
    draft?: { picks: DraftPick[]; classes: DraftClass[]; freeAgentMoves: {...}[] };  // ADR-086 C6; optional, as above
    contracts: PlayerContract[];
    deadMoney?: DeadMoneyCharge[];         // ADR-085 K3; optional, as above
    capHistory?: CapSeason[];              // ADR-085 K4: the cap each season; optional, as above
    development?: { events: FranchiseEventEnvelope[]; depthMemory: unknown };  // ADR-087 S1: the development, injury, depth-chart and retirement steps' events and memory; optional, as above
    perceptions: PerceivedAttributes[];   // per observer×subject
    league: LeagueStructure;               // ADR-078 C7
    season: SeasonState | null;            // ADR-078 C7 (was `standings: unknown`)
    officiating?: { crews: OfficiatingCrew[]; assignments: { game: GameId; crew: OfficiatingCrewId }[] };  // ADR-093 F7: the league's crews this season, and the crew given each game so far, played or not; optional, as above
    narrativeState: unknown;               // typed in narrative spec v0
  };
  history: {                          // summaries, not raw event streams
    seasons: unknown[];
    transactions: unknown[];
  };
  playedWith?: { caller: string };   // save and load E1: what played the saved games (free text)
}
```

Raw match event streams are **not** saved (regenerate any game from `worldSeed` + inputs — determinism makes replays free); only box-score summaries persist. `unknown` slots are claimed by later specs via petition, keeping v0 shippable now.

---

## 10. WHAT IS DELIBERATELY ABSENT

- Any modifier table, target number, or formula (engine tunables). **Amendment 1 (ADR-087 P5, owner's yes 2026-10-24):** one narrow exception, the measurement scales and position profiles of §2 (`measures.ts`). They are ADR-079's ruled anchors, which rarely change, and every domain that rates a player needs the same copy; any change to them is a contracts edit that goes back to the owner. The tunable curves that use them (aging, injuries, growth) stay in franchise.
- Cap math, market pricing, reveal-curve logic (franchise)
- Storyline templates (narrative)
- Scene/asset manifest types (claimed by art-style + ui specs via petition once drafted)
- Anything referencing real players, nflverse schemas, or data sources (attributes package internals)

## 11. v0 IMPLEMENTATION CHECKLIST (Orchestrator)

1. Branded IDs, position types, calendar types
2. Attribute + trait registries populated from `match-engine.md` §4 / Appendix B; `getAttr`
3. True/Perceived types with discriminants
4. Player/Team/Contract shapes
5. `Decision`, `Authority`
6. Event envelopes, match + franchise unions, `RollDetail`, `NarrativeEffect`
7. `createRng` with fork semantics + determinism tests (same seed → same sequence; forks independent)
8. `SaveFile` v0 + registry migration runner skeleton
9. Export barrel; publish types to workspace

Exit criterion (Charter Phase 0): compiles under strict mode; PRNG determinism tests green; contracts-guardian review passes.
