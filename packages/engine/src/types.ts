/**
 * Engine-local input/output shapes for a simulated play.
 *
 * These are NOT redefinitions of shared contract types — every player, id,
 * event, calendar stamp, attribute and PLAY CALL here comes from @ff/contracts.
 * What lives in this file is the engine's own STATE vocabulary: the state a play
 * simulation runs against, the payloads it puts on PLAY_START, and the result it
 * hands back.
 */
import type {
  AnyPlayCalls,
  BlitzDisguise,
  BlockType,
  CalendarStamp,
  ChemistryTable,
  CoverageAssignment,
  CoverageDisguise,
  CoverageTechnique,
  DefensivePlayCall,
  DefensiveTag,
  FieldZone,
  GameId,
  HorizontalZone,
  HotRouteSpec,
  ManAssignment,
  MatchEvent,
  MatchEventEnvelope,
  OffensiveCall,
  OffensivePlayCall,
  PlayCalls,
  PlayStartSnap,
  PlayerId,
  PlayerState,
  PocketStatus,
  ProtectionAssignment,
  ProtectionCall,
  ReadSystem,
  RouteAssignment,
  RouteDepthClass,
  RunBlockAssignment,
  RunGap,
  RunPlayCall,
  RunPlayCalls,
  RunScheme,
  RunSide,
  RushAlignment,
  RushAssignment,
  RushMove,
  ShownRusher,
  SidelineAdjustmentPayload,
  SpaceBlockAssignment,
  StemPayload,
  StuntCall,
  StuntComplexity,
  TeamId,
  ThrowType,
  VerticalZone,
  ZoneAssignment,
} from "@ff/contracts";
import type { OfficiatingGame, OfficialsSituation } from "./officials/officials.js";

/**
 * ADR-013 — `PocketStatus`, `ThrowType` and `RushAlignment` are NOT declared
 * here any more. They are members of match-event payloads, contracts names them,
 * and a local copy silently becomes a subset the moment contracts widens one.
 * They are re-exported so that every existing `from "../types.js"` import keeps
 * working and the ADR-012 barrel surface is unchanged — the DEFINITION moved,
 * the spelling did not.
 */
export type { PocketStatus, RushAlignment, ThrowType };

/**
 * A total map from `PocketStatus` to `T` — every rung, no optionals, no index
 * signature. Engine-owned (ADR-053 §6 ruling 2, `match-engine`'s half of the
 * petition contracts' `ByTier<T>` raised): `PocketStatus` is a contracts type,
 * but the tables this constrains — `pocket.severity`, `pocket.accuracyModifier`,
 * `pocket.readCapacityDelta` in `tunables.ts` — are engine machinery, the same
 * place `ContestPosition` above lives for the analogous reason.
 *
 * WHY THIS ONE HAS A LIVE SUBJECT WHEN `ByTier<T>` DOES NOT. `ResultTier`
 * appears repo-wide only as a payload field type; nothing is keyed by it.
 * `PocketStatus` is different — three tables in `tunables.ts` ARE keyed by it
 * today, and ADR-033/ADR-034 record the exact failure this guards against
 * already having happened there: a status-keyed lookup with `?? 0`, where `0`
 * is the BEST rung, so an unranked status silently read as the cleanest
 * possible pocket. The fix at the time was to narrow `PocketStatus` itself and
 * to make the engine-side reader (`pocketSeverityOfEmitted`) throw rather than
 * default. This type moves the SAME guarantee two steps earlier — from "throws
 * at the package boundary when the value arrives from outside the type system"
 * and "asserted at runtime by a test that reads `Object.keys`" to "the object
 * literal in `tunables.ts` fails to compile" — without replacing either of the
 * existing guards, which cover callers this type cannot (a status arriving
 * from JSON, from an older `@ff/contracts`, or from any other side of a
 * package boundary the compiler cannot see across).
 *
 * A MAPPED TYPE OVER THE UNION, never a hand-written record of status names —
 * so it is derived from `PocketStatus` rather than restating it, and a future
 * contracts petition that widens or narrows the union moves every `satisfies`
 * site that uses this to a compile error instead of a silent gap.
 *
 * ⚠ NOT EVERY PocketStatus-ADJACENT TABLE IS KEYED BY IT. `pocket
 * .minimumStatusByBand` is keyed by `PassRushBandLabel` (§7.1's band, not the
 * pocket's own status) and its VALUES — not its keys — are `PocketStatus`.
 * That table does not fit this shape and is constrained separately, by value,
 * where it is declared.
 */
export type ByPocketStatus<T> = { readonly [K in PocketStatus]: T };

/**
 * ADR-017 — THE PLAY-CALL VOCABULARY IS NOT DECLARED HERE ANY MORE EITHER, AND
 * THE ENGINE'S STATE VOCABULARY BELOW STILL IS.
 *
 * Three parties must now agree on what a play card IS: `playbook` authors them,
 * this package resolves them, `calibration` constructs them for batches. Under
 * Charter §4's Amendment 6 corollary a type two or more domains both need is by
 * definition shared vocabulary, and a play call passes `contracts.md` §10's test
 * cleanly — it is inert data with no target number, no modifier and no formula.
 * Two declarations of the same shape are structurally identical right up until
 * one side widens, and then the drift is invisible because each side's tests
 * still pass; so there is now exactly one, in `@ff/contracts/playcalls`.
 *
 * This NARROWS ADR-013's refusal rather than reversing it. What ADR-013 actually
 * refused to move — `MatchGameState`, `SimulationResult`, the PLAY_START payload
 * shapes, `ContestPosition`, the tunables — is engine machinery and is still
 * declared below.
 *
 * Re-exported for the same reason as the ADR-013 block above: every existing
 * `from "../types.js"` import keeps working and the ADR-012 barrel surface is
 * unchanged. The DEFINITION moved; the spelling did not.
 */
export type {
  AnyPlayCalls,
  BlitzDisguise,
  BlockType,
  CoverageAssignment,
  CoverageDisguise,
  CoverageTechnique,
  DefensivePlayCall,
  DefensiveTag,
  FieldZone,
  HorizontalZone,
  HotRouteSpec,
  ManAssignment,
  OffensiveCall,
  OffensivePlayCall,
  PlayCalls,
  ProtectionAssignment,
  ProtectionCall,
  ReadSystem,
  RouteAssignment,
  RouteDepthClass,
  RunBlockAssignment,
  RunGap,
  RunPlayCall,
  RunPlayCalls,
  RunScheme,
  RunSide,
  RushAssignment,
  RushMove,
  SpaceBlockAssignment,
  StuntCall,
  StuntComplexity,
  VerticalZone,
  ZoneAssignment,
};

/**
 * `isRunCall` is a VALUE — a type guard, not a type — so it needs a value
 * re-export rather than an `export type`. It stays off the ADR-012 barrel, which
 * `test/tunablePatch.test.ts` asserts; this line only preserves the module path
 * its call sites already use.
 */
export { isRunCall } from "@ff/contracts";

/**
 * §12.3 — where a defender is relative to the receiver at the catch point. This
 * is a CHECK INPUT the engine derives during a play, not something a card states,
 * so ADR-013's refusal still covers it and it stays here.
 */
export type ContestPosition = "TRAILING" | "EVEN" | "IN_FRONT";

/**
 * §5.3 — a route that broke off hot, and what it was before. A RESOLUTION
 * PRODUCT, not vocabulary: the card states a `HotRouteSpec`, and whether it was
 * used is decided by a die (ADR-018's "same shape, different fact" test).
 */
export interface HotConversion {
  readonly receiver: PlayerId;
  /** The route the card drew. */
  readonly from: string;
  /** The route he actually ran. */
  readonly to: string;
  readonly airYards: number;
}

/**
 * ADR-018 — RESOLUTION PRODUCTS, DECLARED HERE BECAUSE THEY ARE NOT VOCABULARY.
 *
 * `CoverageShell` and `ResolvedRushAssignment` spent one dispatch in
 * `@ff/contracts/playcalls` and came back. The test that settled it is worth
 * keeping, because it is not "who uses it" — the playbook agent used all three
 * and still argued none was shared — it is **same shape, different fact**:
 *
 *   `ResolvedRushAssignment` means *the alignment the engine SIMULATED with*,
 *   after `rushAlignmentFor` defaulted an omitted one from a tunable. What a
 *   card corpus needed was *the alignment the card DECLARED*. The two structures
 *   are identical and the two claims are not, so one name for both would have
 *   coupled a play card to an engine tunable permanently and invisibly: change
 *   `tunables.arrival.defaultAlignment` and a corpus's meaning moves.
 *
 * The same test disposes of the other two. A `CoverageShell` is COMPUTED by
 * walking assignments — no card has a coverage field, and `MIXED` is precisely
 * the answer no card can state. `GapId` (now in `resolve/runGame.ts`, next to
 * every operation on it) appears on no card at all: cards carry `designedGap`
 * and `designedSide` as two fields, and the pair is an engine handle.
 *
 * `contracts.md` §10's rule for that file is "what a play card IS". The ATOMS —
 * `RunGap`, `RunSide`, `RushAlignment`, `FieldZone` — are shared vocabulary and
 * are still imported from contracts above. Their resolution products are
 * machinery and live with the machine.
 */

/**
 * What the defence PLAYED, derived from the assignments rather than declared.
 * Emitted on PLAY_START so a consumer can split man from zone without walking
 * every assignment — and so `MIXED` is sayable at all.
 */
export type CoverageShell = "MAN" | "ZONE" | "MIXED" | "NONE";

/**
 * A rush assignment after the engine has resolved the optional alignment. This
 * is what goes into PLAY_START, so the stream carries the alignment the play was
 * actually simulated with rather than the one the caller happened to type.
 *
 * `side` (ADR-018 petition 2) is inherited from `RushAssignment` and stays
 * OPTIONAL, which is the honest shape: unlike `alignment` there is no tunable
 * default to resolve it from, and inventing one would be exactly the fabricated
 * geometry the petition exists to remove. Omitted here means the card did not
 * say, which is what it means on the card.
 *
 * `gap` (ADR-065 §P1) is inherited and optional the same way. Since ADR-073 step
 * 3.1 it is carried to PLAY_START as an echo, for renderers and for comparing the
 * shown rush with the played one; the engine's physics still reads no gap.
 */
export interface ResolvedRushAssignment extends RushAssignment {
  readonly alignment: RushAlignment;
}

/**
 * A shown rusher as PLAY_START states it (ADR-073): the call's `ShownRusher` with
 * the alignment RESOLVED exactly as `ResolvedRushAssignment`'s is, and `side` and
 * `gap` carried, absent when the card did not say. No `move`: a move is played,
 * never shown.
 */
export interface ResolvedShownRusher extends ShownRusher {
  readonly alignment: RushAlignment;
}

/**
 * What the pressure read's band makes of the front he is shown (ADR-073 §2.2). The band table's
 * `picture` column (`presnap.blitzRecognition.bands`) is held to exactly these four.
 */
export type PressurePictureKind = "TRUE" | "COUNT" | "CALL" | "LOOK";

/**
 * A rusher at the spot the pressure read PERCEIVES him (ADR-073 §2.2), with the alignment resolved
 * as `ResolvedRushAssignment`'s is. The side: a man placed where he plays takes his played side; a
 * man placed where he is shown takes the side the shown list states, or his played side where it
 * states none; a ghost takes the shown side. Absent when the lists it is read from state none.
 * Same shape as a resolved rusher, different fact: this is where the quarterback thinks the man
 * is, which on a front look is not where he plays.
 */
export interface PlacedRusher {
  readonly rusher: PlayerId;
  readonly side?: RunSide;
  readonly alignment: RushAlignment;
}

/**
 * The pressure read's picture of the front (ADR-073 §2.2, §2.8). `answers` is who he treats as
 * coming with no blocker named on him: it decides the hot routes and how many backs the line
 * wants kept in. `placed` is the men he counts for the slide, at the spots he perceives them.
 */
export interface PressurePicture {
  readonly picture: PressurePictureKind;
  readonly answers: readonly PlayerId[];
  readonly placed: readonly PlacedRusher[];
}

/**
 * What the line wanted done to the protection before the snap, and whether it was done (ADR-073
 * §2.3, §2.8): the slide checked to `slideSide`, the check-release men in `keptIn` kept in to
 * block. Both are what he WANTED; they were done iff `made` (the leash let him). A leash that held
 * the adjustment back leaves `keptIn` listed and those men on `routes`.
 */
export interface ProtectionAdjustment {
  readonly slideSide?: RunSide;
  readonly keptIn: readonly PlayerId[];
  readonly made: boolean;
}

/**
 * The engine's view of game state. Franchise owns the real one; this is the
 * subset a play needs. `at` rides along because EventEnvelope requires it.
 */
export interface MatchGameState {
  readonly gameId: GameId;
  readonly at: CalendarStamp;
  /** 1-based play counter; part of the PRNG fork label. */
  readonly playNumber: number;
  /** Sequence number the next emitted event will carry. */
  readonly nextEventSeq: number;
  /** PlayerId-keyed. Engine reads attributes from these through the registry. */
  readonly players: Readonly<Record<string, PlayerState>>;
  readonly offenseTeam: TeamId;
  readonly defenseTeam: TeamId;
  readonly quarterback: PlayerId;
  readonly down: number;
  readonly distance: number;
  /** Yards from the offense's own goal line (0-100). */
  readonly ballOn: number;
  readonly clockSeconds: number;
  /**
   * ADR-089 §4.9, step 8a: the period, the two scores and the two-minute flag of this snap, from the game
   * loop's own decision situation. Set by the loop before every snap, and only when the tunables carry
   * `game.situationFixes`; never carried into the next play's state (`applyPlayOutcome`), since a turnover
   * swaps the sides. Step 8b's situation term (`pocket.situation`) reads the period and the scores;
   * the flag is read only to publish it on `PLAY_START.situation`.
   */
  readonly period?: number;
  readonly offenseScore?: number;
  readonly defenseScore?: number;
  readonly twoMinute?: boolean;
  /**
   * ADR-008 — resolved QB↔receiver rapport, keyed passer → receiver, 0-100 with
   * 50 neutral. Franchise-owned pair state, delivered as a snapshot; the engine
   * reads it and never writes it. Absent table, absent passer, or absent pair
   * all read 50, which is the neutral modifier and today's behaviour exactly.
   */
  readonly chemistry?: ChemistryTable;
  /**
   * ADR-091 step S-a and ADR-092: what happened at the line before this snap, in the order it
   * happened (the sideline's adjustments, then the stem), each roll a `CHECK` before the record that
   * names it. Both simulations write it into the play's stream right after `PLAY_START`, and nothing
   * after the snap reads it. Set only by the game loop, and only under `legacy` rules: the pocket
   * fix's `pocket-1` rules play none of it (agreed with ADR-089's step 3). Never carried into the
   * next play's state (`applyPlayOutcome`).
   */
  readonly atTheLine?: readonly AtTheLineRecord[];
  /**
   * ADR-089 step 7, 2.15 (plan §2.15; D-o (a)): the officials' context for the grounding call, set by the game loop
   * only when the rules carry the feel block's grounding answer CALL, and built only when called, at the play's
   * first wrong throwaway (`sim/grounding.ts`), so neither `officiatingGameOf` nor `judgeCommittedFoul` runs on any
   * other play or rules set (`crewOnRecord` still writes the crew on GAME_START, when the game is handed one).
   * Absent (every other rules set, the bench, a harness): D-o (a)'s defaults (`defaultGroundingOfficials`).
   */
  readonly officials?: () => GroundingOfficials;
}

/** ADR-089 step 7, 2.15: what the officials know of the game they work and of the moment (`officials/officials.ts`). */
export interface GroundingOfficials {
  readonly game: OfficiatingGame;
  readonly situation: OfficialsSituation;
}

/**
 * One record of what happened at the line before a snap (ADR-091 step S-a, ADR-092), ready for the
 * stream: a roll (the `CHECK` payload, built by `checkPayload`), a sideline adjustment, or the stem.
 */
export type AtTheLineRecord =
  | { readonly type: "CHECK"; readonly payload: Extract<MatchEvent, { type: "CHECK" }>["payload"] }
  | { readonly type: "SIDELINE_ADJUSTMENT"; readonly payload: SidelineAdjustmentPayload }
  | { readonly type: "STEM"; readonly payload: StemPayload };

/** `PLAY_START.offense.window` (ADR-089 M.25 R74): the block's three switches as this play ran them. */
export interface ThrowingWindowPayload {
  readonly readTerm: boolean;
  /** Present iff part 2 is on. */
  readonly contestTightLine?: number;
  /** Present iff part 3 is on. */
  readonly sticks?: { readonly lineToGain: number; readonly perYard: number; readonly cap: number };
}

/** `PLAY_START.offense.timing` (ADR-089 M.34): the timing block's parts as this play ran them. */
export interface TimingPayload {
  readonly pace: boolean;
  readonly hurry: boolean;
  /** ADR-089 M.37: present iff `pocket.timing.hurry.closing` is; `FREE`, only a registered threat's closing set the hurry off. */
  readonly hurryClosing?: "FREE";
  /** These three are present iff `pace`: the count as set at the snap, a clean look's seconds, the routes' ready times. */
  readonly countEndSeconds?: number;
  readonly lookSeconds?: number;
  readonly readySeconds?: Readonly<Record<RouteDepthClass, number>>;
}

/**
 * PLAY_START payload. `MatchEvent["PLAY_START"].payload` is typed `unknown` in
 * contracts — a deliberately open slot. This is the engine's shape for it, and
 * a candidate for a future petition to type it in contracts.
 *
 * All but one field: `snap`, where every man stands at the snap, is contracts'
 * (`PlayStartSnap`, ADR-090 S2). The engine copies it from the calls
 * (`PlayCalls.snap`, S5) as the LAST key, after `rules` (and after ADR-089
 * step 6's `scoring`), so a payload without it keeps today's keys in today's
 * order. Nothing in the engine reads it at ADR-090 step 1.
 */
export interface PassPlayStartPayload extends PlayStartSnap {
  readonly kind: "PASS_PLAY_V1";
  readonly offense: {
    readonly team: TeamId;
    readonly call: string;
    readonly formation: string;
    readonly quarterback: PlayerId;
    readonly readSystem: ReadSystem;
    /**
     * The routes he RAN at the snap: hot conversions included (`hotConversions` states them),
     * and a check-release man the line kept in left out (ADR-073 §2.8; `protectionAdjustment`
     * names him when `made`). So it is not every route the card called.
     */
    readonly routes: readonly RouteAssignment[];
    /**
     * The progression the quarterback actually worked, filtered to receivers who
     * have a route. §8.1's reading systems are only auditable from the stream if
     * the ORDER is in it — a consumer counting "did he get to his third read?"
     * cannot reconstruct it from `routes`, which is a set, not a sequence.
     */
    readonly readOrder: readonly PlayerId[];
    /**
     * The coach's leash on this call (ADR-072), 0–100: 100 when the call states none, which is
     * what an omitted leash means. Resolved, not echoed, as `coverageDisguise` is: the stream
     * states the leash the play ran under, so a reconstructed play can say what the quarterback
     * was allowed as well as what he did (`readOrder`) and whether he broke it (a
     * `leash_discipline` PRESNAP_READ).
     */
    readonly leash: number;
    readonly protection: readonly ProtectionAssignment[];
    /**
     * §7.4 step 1 — men with nobody to block at the snap: the back who stayed to
     * scan, the uncommitted lineman on a slide, a check-release man the line kept
     * in (ADR-073), and (ADR-026) a protector whose named rusher is not in `rush`.
     * Without this the stream cannot say whether a blitz went unblocked because
     * the offence had nobody left or because the body it had lost the contest.
     *
     * IN PICKUP PRIORITY, which is the order the engine actually offered them
     * in: the card's own list first, then the men kept in, then
     * `unblockedProtectors` at the back. This is the pool as OFFERED at the snap
     * — a man in it may have been used, beaten, or never needed at all, and only
     * the `blitz_pickup` CHECKs say which.
     */
    readonly availableBlockers: readonly PlayerId[];
    /**
     * ADR-026 — the tail of `availableBlockers`: men the card paired with a
     * rusher who is not in `rush`, so their protection entry named nobody who
     * came. They are also in `protection`, which is why they are named here
     * rather than left for a consumer to intersect two lists: a reader counting
     * bodies must not add `protection` and `availableBlockers` together, and a
     * reader asking "was he kept in to scan, or did his man simply not come?"
     * can now answer it from the stream instead of inferring it.
     */
    readonly unblockedProtectors: readonly PlayerId[];
    /**
     * §5.3 — routes that broke off hot, and what they were before.
     *
     * THIS IS WHERE A CONVERSION IS STATED, and ADR-022 ratified that it stays
     * here: `RoutePhase` gets no `HOT` member, because a phase is a position on
     * a route's timeline (`JAMMED`, `DEVELOPING`, `OPEN`…) and "hot" is a fact
     * about WHICH ROUTE HE IS RUNNING. A consumer that needs the change per-tick
     * wants a `ROUTE_CONVERTED` event, not an overloaded phase (ADR-010).
     */
    readonly hotConversions: readonly HotConversion[];
    /**
     * ADR-073 §2.8 — the call's protection scheme AS CALLED, echoed: kind, slide side, centre,
     * declared `available`, and the line's options (`checkRelease`, `slideCheck`). What the line
     * did with the options is `protectionAdjustment`, and the pool as run is `availableBlockers`.
     * Absent when the call states no scheme.
     */
    readonly protectionScheme?: ProtectionCall;
    /**
     * ADR-073 §2.8 — the pressure read's picture of the front: the picture its band made, who
     * he treated as coming free (`answers`) and the men he counted for the slide, where he
     * perceived them (`placed`). PRESENT IFF THE READ ROLLED, beside the `blitz_recognition`
     * PRESNAP_READ that rolled it; absent, nothing was read. A stream stored before ADR-073 step
     * 3.2b has none, and there the PRESNAP_READ is the record of whether the read rolled.
     */
    readonly pressurePicture?: PressurePicture;
    /**
     * ADR-073 §2.8 — what the line wanted done to the protection, and whether the leash let it be
     * done. PRESENT IFF SOMETHING WAS WANTED; absent, the protection was run as called with
     * nothing to decide.
     */
    readonly protectionAdjustment?: ProtectionAdjustment;
    /**
     * ADR-089 step 9: the spare blockers' help, one entry a helped rusher, in the card's rush order.
     * PRESENT IFF THE RULES CARRY THE PROTECTION BLOCK (`pocket.protection`); empty when the block is
     * there and nobody helps. A helped rusher's positive `pass_rush_tick` margins are divided (the
     * rules `PLAY_START` names state by how much); a margin of 0 or less is not.
     */
    readonly help?: readonly { readonly helper: PlayerId; readonly rusher: PlayerId }[];
    /**
     * ADR-089 M.25 R74: what a reader needs of the throwing-window block to take a QB_READ apart.
     * PRESENT IFF THE RULES CARRY `pocket.window`, always the last key. `lineToGain` is the yards this
     * snap needs (the goal line's on goal-to-go), which the sticks' discount is measured from.
     */
    readonly window?: ThrowingWindowPayload;
    /** ADR-089 M.34, the last key: present exactly under the timing block with a part on. */
    readonly timing?: TimingPayload;
    /** ADR-089 M.41, the last key: present exactly under the chase block with a part on; which parts are. */
    readonly chase?: { readonly run: boolean; readonly room: boolean; readonly takeoff: boolean };
  };
  readonly defense: {
    readonly team: TeamId;
    /**
     * The call's CONCEPT (ADR-071) — "Cover 3 Sky". The key stays `call`
     * because untyped readers (the §17 renderer above all) read it by that
     * name, and a renamed key would print "?" on every play and fail nothing.
     */
    readonly call: string;
    /** ADR-071 — who is on the field, as said: "Nickel". */
    readonly personnel: string;
    /** The front alone, without the personnel (ADR-071): "Over". */
    readonly front: string;
    /** Derived from `assignments`, not echoed from the call: `MIXED` is sayable. */
    readonly coverage: CoverageShell;
    readonly assignments: readonly CoverageAssignment[];
    /**
     * ADR-067 §B — what the offence SAW before the snap, beside `assignments`,
     * which is what was played. The call's `shownAssignments`, echoed.
     *
     * BOTH STATES, NO VERDICT. There is no `wasDisguised` flag and none may be
     * added: a flag is a declaration, and a consumer computes divergence by
     * diffing the two lists, so nothing can declare itself honest. Per
     * assignment rather than per play, because the question E has to answer is
     * "was THIS throw made against a look that lied?", and a per-play bit
     * cannot attribute a throw to one receiver's coverage.
     *
     * ON `PLAY_START`, NOT A NEW EVENT AND NOT `PRESNAP_READ` (backlog entry
     * 168): `PLAY_START` fires on every play, so the diff is computable on every
     * play; `PRESNAP_READ` fires only when a read is rolled, and is a roll,
     * which a state must not ride inside.
     *
     * ⚠ IDENTICAL TO `assignments` UNLESS THE CALL WORE A COVERAGE LOOK (ADR-069,
     * ADR-071) — and then different in exactly the men the look moved. A front
     * look (Stem, Mug; ADR-073 step 3.5) lies about the rush, not the coverage:
     * it leaves this list as it was and shows its lie in `shownRush` below.
     * Calibration's `shownAssignmentsStream` test runs the corpus to show it,
     * not to assume it.
     */
    readonly shownAssignments: readonly CoverageAssignment[];
    /**
     * ADR-071 — the call's TAGS, echoed in the order said: front tags, the
     * pressure, the looks. `[]` for a vanilla call. With `personnel`, `front`
     * and `call` (the concept) they say the call: "Nickel Over Tex, Fire,
     * Cover 3, Show 2".
     *
     * NAMES, NOT A VERDICT, so a LOOK here is not the `wasDisguised` flag the
     * comment above forbids. Nothing reads them to decide a divergence: the
     * coverage read diffs the two lists, and so does calibration's
     * `disguise_rate`; the pressure read compares `shownRush` with `rush` by
     * value (ADR-073 §2.2). What they are for is printing the call and splitting
     * a rate by tag — and `shownAssignmentsStream` checks every coverage LOOK
     * against the diff on every play, so a coverage look that showed nothing, or
     * a divergence nobody named, fails. A front LOOK (Stem, Mug; ADR-073 step
     * 3.5) shows nothing in that diff: its lie is in `shownRush`.
     */
    readonly tags: readonly DefensiveTag[];
    /**
     * Alignment resolved: §7.2's time-of-arrival model depends on it. `side` and
     * `gap` carried as the card stated them (`gap` since ADR-073 step 3.1, an echo
     * the physics never reads).
     */
    readonly rush: readonly ResolvedRushAssignment[];
    /**
     * ADR-073 — what the offence SAW of the rush, beside `rush`, which was played:
     * the call's `shownRush` with alignment resolved as `rush`'s is, side and gap
     * carried, no move. Both states and no verdict, as `shownAssignments`. Unless the
     * call wore a front look (Stem, Mug; ADR-073 step 3.5), the same men in the same
     * order as `rush`, agreeing field for field, `move` aside. A front look shows a
     * second list: a Stem shows the rushing down linemen one spot over, and a Mug
     * shows its walked-up backers in the A gaps and lists, after the played men, the
     * men shown rushing who drop. The pressure read judges the offence's picture
     * against it (ADR-073 §2.2, from step 3.2b); physics never reads it.
     */
    readonly shownRush: readonly ResolvedShownRusher[];
    /**
     * §7.4 step 1 — rushers no `ProtectionAssignment` named. A fact about the
     * CALL, not about the resolution: whether each was picked up, ran through a
     * back, or came clean is in the `blitz_pickup` CHECKs and the RUSH_THREATs.
     */
    readonly unaccountedRushers: readonly PlayerId[];
    /** §5.3's disguise row this pressure was rolled against. */
    readonly blitzDisguise: BlitzDisguise;
    /**
     * §5.1's complexity row for the coverage read (ADR-068 step 1), resolved: `BASIC`
     * where the card said nothing. Stated on every play, like `blitzDisguise`, whether or
     * not a coverage read was rolled — the `PRESNAP_READ` says whether one was.
     */
    readonly coverageDisguise: CoverageDisguise;
    /** §7.3's twists, as the card stated them. */
    readonly stunts: readonly StuntCall[];
  };
  readonly situation: {
    readonly down: number;
    readonly distance: number;
    readonly ballOn: number;
    readonly clockSeconds: number;
    /**
     * ADR-089 step 8a: the two-minute flag the play callers were given for this snap. Written only when
     * the tunables carry `game.situationFixes` and the state carries the flag; the last key, and absent
     * otherwise.
     */
    readonly twoMinute?: boolean;
  };
  /**
   * ADR-089 §9 — the rules this play ran under, and the digest of their overlay: a copy of the
   * tunables' `engineRules` stamp, present only when the rules are not `legacy`, and the last key
   * before `scoring` and `snap`, so a legacy payload keeps today's keys in today's order. Pass plays
   * only at step 1 (reading O20: the overlay acts only on pass plays until step 8a). Every dial of
   * the play is pinned by it, so a margin can be rebuilt from the stream and this.
   */
  readonly rules?: { readonly name: string; readonly overlayDigest: string };
  /**
   * ADR-089 step 6 (step-6 plan §1.3, §2.12): how this play scores a failed scramble, written only
   * when the rules carry `pocket.outs.failedScrambleSack` (`pocket-1` from `pocket-1.s6`), after
   * `rules` and before `snap`, and absent on every other play, so every earlier play keeps its keys
   * in their order. On a play that carries it, a `RUN_RESOLUTION` of carry type SCRAMBLE with yards
   * at or below 0 is a sack in every reader (the statline here, calibration's readers, the game's
   * play log): its yards are sack yards, it is not a rush, and it is credited to the run's tackler
   * as a sack with no tackle and no tackle for loss. A rule over facts already on the stream, keyed
   * on this marker and never on the rules name, so it needs no contracts edit: the contracts'
   * `PLAY_START` payload is `unknown` (`petitions.md` §6). A top-level key, not inside `rules`, so
   * the stamp keeps its two keys.
   */
  readonly scoring?: { readonly failedScramble: "SACK" };
}

/**
 * PLAY_START payload for a designed run. Same open slot as `PassPlayStartPayload`
 * and the same reason it is worth filling: `RUN_RESOLUTION` states the gap the
 * ball ACTUALLY went through, and "did the back find the cutback?" is only
 * answerable if the gap it was DRAWN to is also in the stream. `snap` as on
 * `PassPlayStartPayload`: contracts' (ADR-090 S2), the last key.
 */
export interface RunPlayStartPayload extends PlayStartSnap {
  readonly kind: "RUN_PLAY_V1";
  readonly offense: {
    readonly team: TeamId;
    readonly call: string;
    readonly formation: string;
    readonly scheme: RunScheme;
    readonly carrier: PlayerId;
    readonly designedGap: string;
    readonly blocking: readonly RunBlockAssignment[];
    readonly perimeter: readonly SpaceBlockAssignment[];
  };
  readonly defense: {
    readonly team: TeamId;
    /** The call's concept (ADR-071), as on `PassPlayStartPayload`. */
    readonly call: string;
    /** ADR-071 — as on `PassPlayStartPayload`. */
    readonly personnel: string;
    readonly front: string;
    readonly coverage: CoverageShell;
    readonly assignments: readonly CoverageAssignment[];
    /**
     * ADR-067 §B — the shown state, as on `PassPlayStartPayload`. Carried on a
     * run too so the stream has one shape for the defence and the diff is
     * computable on every snap, not only on dropbacks. Nothing in the run sim
     * reads it.
     */
    readonly shownAssignments: readonly CoverageAssignment[];
    /** ADR-071 — as on `PassPlayStartPayload`. */
    readonly tags: readonly DefensiveTag[];
    readonly rush: readonly ResolvedRushAssignment[];
    /**
     * ADR-073 — as on `PassPlayStartPayload`. Carried on a run so the stream has
     * one shape for the defence. Nothing in the run sim reads it.
     */
    readonly shownRush: readonly ResolvedShownRusher[];
  };
  readonly situation: {
    readonly down: number;
    readonly distance: number;
    readonly ballOn: number;
    readonly clockSeconds: number;
    /**
     * ADR-089 step 8a: the two-minute flag the play callers were given for this snap. Written only when
     * the tunables carry `game.situationFixes` and the state carries the flag; the last key, and absent
     * otherwise.
     */
    readonly twoMinute?: boolean;
  };
}

export interface SimulationResult {
  readonly events: readonly MatchEventEnvelope[];
  readonly newState: MatchGameState;
}
