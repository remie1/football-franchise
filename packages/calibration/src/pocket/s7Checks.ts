/**
 * ADR-089 step 7: THE STEP-7 FOLDS AND THEIR FOLD-TIME PROOFS (step-7 plan §3.2 K2, §6.6, §8.2 R-3;
 * AM-4's roll audit, AM-20 and AM-21 as drafted in `filing.md`).
 *
 * One fold a league, fed every game an arm plays, read with the arm's own tunables (K14), and plain
 * data, so an arm's record carries it:
 *
 *  - step 6's folds (`s6Checks.ts`: the rows, S-11 to S-20, the counts), run on every step-7 arm;
 *  - step 7's rows (`s7Rows.ts`: the new count, the flushed row, each new read's own output;
 *    `s7RowsFeel.ts`: AM-21's rows), M4's and M6's step-7 folds, M7 by looks (a summary, at the look
 *    target the arm's overlay files), M5's games on the arms `s6.mirror` and `s7.mirror` read, and X3
 *    on J0's own streams (`s7X3.ts`);
 *  - **the proofs** S-21 to S-27 and S-32, each a fold-time check on every play stamped
 *    `pocket-1.s7` (`readS7Play`), bound to the arms that carry the part it tests (`s7ProofBinds`);
 *    a proof records the plays it read (`checked`) and its faults (`faults`, the count and the first
 *    three); a fault is a build fault, never waived;
 *  - **S-33**: step 6's S-11, S-15 and S-20 restated under `pocket-1.s7` for the arms that carry the
 *    hemmed-in pick (`S33_REPLACES`): on those arms the step-6 fold's own reading of the three is set
 *    aside and the restated ones (`S-33.11`, `S-33.15`, `S-33.20`; and `S-33.17` for S-17 on the arms with the slide, ruling R6) stand in their place, since the
 *    hemmed-in pick's second escape, its wrong throwaway and its spent case are what the originals
 *    forbid; on every other step-7 arm the three run as built;
 *  - **S-25** (`s7.stepUpSack`) counts the plays that end in a sack after a step-up, split by the
 *    horizon and the clock, on every arm (H0 included, as the base's own count), and is graded by
 *    AM-20's answer on how it is read (`s7Grade.ts`; task 423);
 *  - **the equality arms' digests** (S-31): J0's per-event hashes, JFE's per-game digests and JFT's
 *    prefix up to each game's first hemmed-in tick.
 *
 * Nothing here draws a die or grades. The fold plays no arm: before the lift no stream carries a step-7
 * play, so every proof reads nothing on a real stream, and the unit tests read constructed ones
 * (`test/pocketS7Checks.test.ts`, `test/s7Fixtures.ts`).
 */
import { getAttr } from "@ff/contracts";
import type { MatchEventEnvelope, PlayerState } from "@ff/contracts";
import type { GameSnapshot, Tunables } from "@ff/engine";
import { buildLeague } from "@ff/franchise";
import { buildTeamSnapshot, fullStrength, indexLeague } from "../league/snapshot.js";
import type { SimAccumulator } from "../metrics/collect.js";
import { positionsFromSnapshot } from "../knownTruth/pocketChannelShares.js";
import { buildGeneratedLeague } from "../season/generatedLeague.js";
import { CORPORA, type SeedSet } from "./corpus.js";
import { registryAttr } from "./freeRun.js";
import { GOLDEN_STRIP, gameDigest, type StripEntry } from "./golden.js";
import { emptyM4Step7Fold, foldM4Step7Game, m4Step7Summary, type M4Step7Fold } from "./m4AlarmMix.js";
import { m5GameOf, type M5Game } from "./m5Mirror.js";
import { emptyM6Step7Fold, foldM6Step7Game, m6Step7Summary, type M6Step7Fold, type RatingThirdOf } from "./m6Contact.js";
import { emptyM7LooksFold, foldM7LooksGame, m7LooksSummary, type M7LooksFold } from "./m7Sight.js";
import { emptyS7RowsFold, foldS7RowsGame, s7Rows, type S7RowsFold, type SpeedThirdOf } from "./s7Rows.js";
import { emptyS7FeelFold, foldS7FeelGame, hemmedBranchOf, hemmedOptionFaultsOf, hemmedRatingsOf, feltAt, s7FeelRows, GROUNDING_KIND, type S7FeelFold } from "./s7RowsFeel.js";
import { bailsOf } from "./s7Rows.js";
import { emptyX3Fold, foldX3Game, type X3Arm, type X3Fold } from "./s7X3.js";
import { escapeBandOutcomeOf, escapeRollSpendsS6, outsOf } from "./s6Stream.js";
import { emptyStep6LeagueFolds, finishStep6League, foldStep6Game, indexed, startingQuarterbacks, thirdsByMobility, type FaultList, type Step6FoldOptions, type Step6Game, type Step6LeagueFolds } from "./s6Checks.js";
import type { S5Dropback } from "./s5Stream.js";
import { feelOf, gradeAt, pushWindowTickOf, readS7Play, registeredAt, retiredAtCreation, registrationKindOf, registeredBy, registrationOf, type S7Play } from "./s7Stream.js";
import { guessWithinOf } from "./s7Restated.js";
import { playsOf, readDropback, type Dropback, type ThrowClassifier } from "./throwClass.js";

const TOL = 1e-9;
const same = (a: number, b: number): boolean => Math.abs(a - b) < 1e-6;

// --- the proofs and the arms that bind them (R-3) ---------------------------------------------------------------

/** What each fold-time proof of step 7 holds, the filed clause it answers where one is filed (plan §8.2 R-3). */
export const S7_PROOFS = Object.freeze({
  "S-21": { clause: undefined, what: "AM-4's roll audit, items 1 to 6: one pocket_sense CHECK a look; at most one look a rusher a tick; no :sense for a registered man except after a :return; none on or after his arrival and none while he scrambles; none for a BLOCKED man; a PUSH with no die" },
  "S-23": { clause: "s7.oneSlide", what: "one slide a play in all (proof:one-slide); none on an arm without the slide" },
  "S-24": { clause: "s7.sidestepEligibility", what: "SIDESTEP once a play, against a registered EARLY FREE, ARC or THROUGH man within 1.0 s (in the second half, his guess g10 at most 10); none on an arm without the part (proof:sidestep-eligibility)" },
  "S-25": { clause: "s7.stepUpSack", what: "sacks that follow a step-up, on the horizon and on the clock, counted on every arm and graded by AM-20's answer on how the base's own are read (task 423; proof:no-sack-after-step-up)" },
  "S-26": { clause: "s7.alarmMix", what: "M4: no :alarm on must act's tick (D36); one alarm a rusher a play; none after a return" },
  "S-27": { clause: "s7.contactBranches", what: "M6: no :contact for a NEVER man; every FIGHT followed by a QB_HIT; every THROWAWAY at contact allowed by the in-pocket rule; no throw among the contact choice's options" },
  "S-32": { clause: undefined, what: "AM-21's structural list: one :feel a registered man a play naming his registering look, none at the truth; one :box and one :hemmed a play at most, no :box without a :hemmed, the :hemmed naming its tick's :box and none otherwise, none while he scrambles or after a won escape; the recomputed hemmed-in option equals the stream's; no :drill outside a won escape or a DRILL pick; no grounding at the truth or on a pick felt INSIDE; under CALL every FOUL, official_sees and flag names its :hemmed CHECK, under COUNT no FOUL" },
  "S-33.11": { clause: undefined, what: "S-11 restated under pocket-1.s7: at most two escapes a play, two only after a LANE or FORCE pick (arms with the hemmed-in pick)" },
  "S-33.15": { clause: undefined, what: "S-15 restated under pocket-1.s7: the hemmed-in throwaway writes POCKET_DURESS naming its :hemmed CHECK with outsideTackleBox false, and no :hemmed follows a won escape (arms with the hemmed-in pick)" },
  "S-33.17": { clause: undefined, what: "S-17 restated under pocket-1.s7 (Orchestrator ruling 2026-12-16, R6): a side-naming decision is an escape roll's first decision (ESCAPED a SCRAMBLE, CONTAINED a HOLD, as step 6 reads it) or a SLIDE_POCKET whose direction is LEFT or RIGHT; a slide with no side, or any other side-naming choice, is a fault (arms with the slide)" },
  "S-33.20": { clause: undefined, what: "S-20 restated under pocket-1.s7: a spent-case clean expiry takes the hemmed-in pick, never a bare HOLD (arms with the hemmed-in pick)" },
} as const satisfies Readonly<Record<string, { readonly clause: string | undefined; readonly what: string }>>);
export type S7ProofId = keyof typeof S7_PROOFS;
export const S7_PROOF_IDS = Object.keys(S7_PROOFS) as readonly S7ProofId[];

/** Step 6's proofs that S-33 restates, and the restated proof that replaces each on an arm with the hemmed-in pick. */
export const S33_REPLACES = Object.freeze({ "S-11": "S-33.11", "S-11c": "S-33.11", "S-15": "S-33.15", "S-17": "S-33.17", "S-20": "S-33.20" } as const);

/** The sight parts each proof binds (an arm with the part is read for the part's rule, one without for the absence of its records). */
export const S7_PROOF_PARTS = Object.freeze({
  "S-21": ["registration"],
  "S-23": ["slide"],
  "S-24": ["sidestep"],
  "S-26": ["alarm"],
  "S-27": ["contactChoice"],
} as const);

/** What a proof binds, read from an arm's tunables (K14). */
export function s7ProofBinds(tunables: Tunables): Readonly<Record<S7ProofId, boolean>> {
  const sight = tunables.pocket.sight;
  const feel = tunables.pocket.feel;
  const hemmed = feel?.hemmed !== undefined;
  return {
    "S-21": sight?.registration !== undefined,
    "S-23": sight?.slide !== undefined,
    "S-24": sight?.sidestep !== undefined,
    "S-25": true,
    "S-26": sight?.alarm !== undefined,
    "S-27": sight?.contactChoice !== undefined,
    "S-32": feel !== undefined,
    "S-33.11": hemmed,
    "S-33.15": hemmed,
    "S-33.17": sight?.slide !== undefined,
    "S-33.20": hemmed,
  };
}

// --- the fold ---------------------------------------------------------------------------------------------

/** Step 7's S-25 tallies on one league: plays with a step-up, those that end in a sack, and those sacks by where they fall. */
export interface StepUpTally {
  plays: number;
  stepUps: number;
  sackedAfter: number;
  /** Sacks after a step-up on the clock's last tick (`clock.maxTick`) and on the horizon (the tick of the last status), counted apart. */
  onClock: number;
  onHorizon: number;
}

/** What one arm's equality digests hold (S-31). */
export interface EqualityFold {
  /** Each game's digest with `S7_EQUALITY_STRIP` (J0, JFE, JFT). */
  games: string[];
  /** J0: each game's per-event hashes, 4 hex digits an event, concatenated (`eventHashesOf`). */
  eventHashes: string[] | null;
  /** JFT: each game's first hemmed-in event, the hashes of the events before it and the plays and dropbacks they hold. */
  prefix: { at: number | null; hashes: string; plays: number; dropbacks: number }[] | null;
  /** JFT: FOUL events written (none may be). */
  fouls: number;
}

export interface Step7LeagueFolds {
  /** Step 6's folds on the arm's streams (S-11 to S-20, the rows, the counts, M5's games when asked). */
  readonly s6: Step6LeagueFolds;
  readonly rows: S7RowsFold;
  readonly feel: S7FeelFold;
  readonly m4: M4Step7Fold;
  readonly m6: M6Step7Fold;
  /** M7 by looks as a summary at the arm's target (set at the league's end). */
  m7: Readonly<Record<string, unknown>> | null;
  /** X3 on J0's own streams. */
  x3: X3Fold | null;
  /** M5's games (J0, J0M, JF, JFM). */
  m5: M5Game[] | null;
  readonly checked: Record<string, number>;
  readonly faults: Record<string, FaultList>;
  readonly counts: Record<string, number>;
  readonly stepUp: StepUpTally;
  equality: EqualityFold | null;
  /** The thirds the rows were cut by (printed). */
  thirds: Readonly<Record<string, number>> | null;
}

export function emptyStep7LeagueFolds(): Step7LeagueFolds {
  return {
    s6: emptyStep6LeagueFolds(),
    rows: emptyS7RowsFold(),
    feel: emptyS7FeelFold(),
    m4: emptyM4Step7Fold(),
    m6: emptyM6Step7Fold(),
    m7: null,
    x3: null,
    m5: null,
    checked: Object.fromEntries(S7_PROOF_IDS.map((p) => [p, 0])),
    faults: Object.fromEntries(S7_PROOF_IDS.map((p) => [p, { n: 0, first: [] }])),
    counts: {},
    stepUp: { plays: 0, stepUps: 0, sackedAfter: 0, onClock: 0, onHorizon: 0 },
    equality: null,
    thirds: null,
  };
}

/** The live state a league's games are folded into that a record does not carry: M7's histograms. */
export interface Step7LiveState {
  readonly m7: M7LooksFold | null;
}

/** The thirds the second half's and the first half's rows read, cut from the seed set's rosters before any arm plays. */
export interface Step7Thirds {
  readonly pocketFeel?: RatingThirdOf;
  readonly strength?: RatingThirdOf;
  readonly agility?: RatingThirdOf;
  readonly speed?: SpeedThirdOf;
}

/** What one league's games are folded with, beside the arm's tunables. */
export interface Step7FoldOptions extends Pick<Step6FoldOptions, "agree" | "crossCheck" | "classify" | "players" | "digests" | "thirdOf"> {
  /** Step 6's own M5 games kept in `s6.m5` (H0, which must equal step 6's record; J0M's pairing reads `m5`). */
  readonly s6M5?: boolean;
  /** M5's games kept (J0, J0M, JF, JFM). */
  readonly m5?: boolean;
  /** M7 by looks kept (J0, J1, J2 and the rest with a registration by looks); `m7Target` is the look target the summary is read at. */
  readonly m7?: boolean;
  /** X3 on this arm (J0): the arm's graded clauses carry `s7.x3`. */
  readonly x3?: X3Arm;
  /** The equality digests: J0's event hashes, JFE's games, JFT's prefix. */
  readonly equality?: "J0" | "JFE" | "JFT";
  readonly thirds?: Step7Thirds;
  /** The ratings of the quarterbacks as played, by id (the hemmed-in option's recomputation). */
  readonly ratingsOf?: (quarterback: string) => ReturnType<typeof hemmedRatingsOf> | undefined;
}

const bump = (counts: Record<string, number>, key: string, by = 1): void => {
  counts[key] = (counts[key] ?? 0) + by;
};

function fault(L: Step7LeagueFolds, proof: S7ProofId, where: string): void {
  const f = (L.faults[proof] ??= { n: 0, first: [] });
  f.n += 1;
  if (f.first.length < 3) f.first.push(where);
}

function read(L: Step7LeagueFolds, proof: S7ProofId): void {
  L.checked[proof] = (L.checked[proof] ?? 0) + 1;
}

/** The equality strip (S-31): the golden strip and the rules stamp on PLAY_START, the one field J0 and JFE differ in. */
export const S7_EQUALITY_STRIP: readonly StripEntry[] = Object.freeze([...GOLDEN_STRIP, { adr: "ADR-089", path: "PLAY_START.payload.rules" }]);

/** J0's per-event record: 4 hex digits of each event's digest with the equality strip applied, concatenated. */
export function eventHashesOf(events: readonly MatchEventEnvelope[]): string {
  return events.map((e) => gameDigest([e], S7_EQUALITY_STRIP).slice(-4)).join("");
}

// --- the audit of one play --------------------------------------------------------------------------------

/** The latest publication of `rusher` before event `index`. */
function threatBefore(s7: S7Play, rusher: string, index: number): S7Play["threats"][number] | undefined {
  let found: S7Play["threats"][number] | undefined;
  for (const t of s7.threats) {
    if (t.index >= index) break;
    if (t.rusher === rusher) found = t;
  }
  return found;
}

/** The quarterback's moves inside a pick that publish again, after the tick's list was built, the threats they change. */
const PICK_MOVES: ReadonlySet<string> = new Set(["STEP_UP", "SLIDE_POCKET", "GIVE_GROUND"]);

/**
 * `rusher`'s record on the list the pick before event `index` of tick `tick` read, which is what S-24's 1.0 s is measured
 * on (the engine reads SIDESTEP's window on the pick's list: `sim/sight.ts` `sidestepOpen`, `sim/passPlay.ts`
 * `sidestepTarget`). That list is built at the top of the tick (match-engine 7.2: every input is last tick's), so a
 * publication the tick's own line battle wrote is not on it, although the stream carries it before the pick. What does
 * move it: a pick's own move on this tick (`PICK_MOVES`: the men it publishes after its `QB_DECISION` take their new
 * record), and a shed on this tick (`QB_HIT` SHED: the list is rebuilt from the threats as they then stand). Undefined
 * when he is not on it (no threat before the tick, or retired or reset).
 */
export function threatOnPickList(s7: Pick<S7Play, "threats" | "decisions" | "hits">, rusher: string, index: number, tick: number): S7Play["threats"][number] | undefined {
  const rebuilt = s7.hits.some((h) => h.phase === "SHED" && h.index < index && same(h.tick, tick));
  const moved = s7.decisions.find((x) => x.index < index && same(x.tick, tick) && PICK_MOVES.has(x.choice))?.index;
  let found: S7Play["threats"][number] | undefined;
  for (const t of s7.threats) {
    if (t.index >= index) break;
    if (t.rusher !== rusher) continue;
    if (rebuilt || t.tick < tick - TOL || (moved !== undefined && t.index > moved)) found = t;
  }
  return found?.state === "RESET" ? undefined : found;
}

/**
 * AM-4's roll audit (S-21), all six items, on one play.
 *
 * Orchestrator ruling 2026-12-16 (R1), a CHOSEN reading of a structural check and not a game rule: a look
 * on a PUSH man is not a fault when his push window reports no tick, because plan §2.1 CHOSEN says "a
 * PUSH man whose window reports no tick is looked for at his creation like any other man". The engine's
 * rule (`resolve/beatClock.ts` `pushWindowTicks`, `sim/sight.ts` `pushRegistrationTick`) is restated by
 * `pushWindowTickOf` (`s7Stream.ts`): the window's gaining and beaten ticks (the beat tick less the
 * window's length, and less one step) each dropped before the play's first tick, so a beat tick below 1.0
 * (the first tick being 0.5) reports none. With `tunables` absent the window is not read and every look
 * on a PUSH man is a fault, as before.
 */
export function rollAuditProblems(s7: S7Play, tunables?: Tunables): readonly string[] {
  const out: string[] = [];
  const labels = new Set<string>();
  const perTick = new Set<string>();
  const returned = new Set<string>();
  const oneRoll = tunables !== undefined && registrationKindOf(tunables) === "ONE_ROLL";
  for (const look of s7.looks) {
    const where = `${s7.playId} ${look.rusher} t${look.tick.toFixed(1)}`;
    if (labels.has(look.rngLabel)) out.push(`${where}: two pocket_sense CHECKs on ${look.rngLabel}`);
    labels.add(look.rngLabel);
    // Orchestrator ruling 2026-12-16 (J2), a CHOSEN reading of a structural check and not a game rule: on a
    // ONE_ROLL tree (J10) a `:return` look is allowed on the same tick as that man's `:sense` look. Grounds:
    // routed 2026-12-02 for workflow 2's briefs (wfb-brief-items item 12: "J10's audit allows `:return` on
    // his `:sense` tick"); plan §2.1's "unless he already had a look on that tick" governs LOOKS
    // registration, not this audit. The exemption is ONE_ROLL only: under LOOKS (and with no tunables read)
    // the key is the man and the tick alone, and two looks a tick stay a fault.
    // Distance build (P28b): a `:felt` look is drawn at a man still in his block, on its own die and its own
    // guard, so it may share its tick with his `:sense` look; no threat rule below reads it.
    if (look.label === "felt") {
      const felt = `${look.rusher}@${look.tick.toFixed(1)}:felt`;
      if (perTick.has(felt)) out.push(`${where}: two felt looks a tick`);
      perTick.add(felt);
      if (tunables !== undefined && tunables.pocket.places?.pressure === undefined) out.push(`${where}: a felt look on an arm without pressure by distance`);
      if (registeredAt(s7, look.rusher, look.index - 0.75)) out.push(`${where}: a felt look for a man already registered`);
      if (s7.pursuitIndex !== undefined && look.index > s7.pursuitIndex) out.push(`${where}: a look while he scrambles`);
      continue;
    }
    const key = oneRoll ? `${look.rusher}@${look.tick.toFixed(1)}:${look.label}` : `${look.rusher}@${look.tick.toFixed(1)}`;
    if (perTick.has(key)) out.push(`${where}: two looks a tick`);
    perTick.add(key);
    if (look.label === "return") returned.add(look.rusher);
    else if (!returned.has(look.rusher) && registeredAt(s7, look.rusher, look.index - 0.75)) out.push(`${where}: a :sense for a man already registered, with no :return before it`);
    const t = threatBefore(s7, look.rusher, look.index);
    if (t !== undefined && (t.state === "ARRIVED" || look.tick >= t.etaTick - TOL) && t.state !== "DELAYED" && look.tick >= t.etaTick - TOL) out.push(`${where}: a look on or after his arrival (eta ${t.etaTick.toFixed(1)})`);
    if (s7.pursuitIndex !== undefined && look.index > s7.pursuitIndex) out.push(`${where}: a look while he scrambles`);
    if (t?.approach === "BLOCKED") out.push(`${where}: a look for a BLOCKED man`);
    if (t?.approach === "PUSH" && tunables?.passRush.repClock !== undefined) {
      // Shape L (owner ruling of 2026-12-18 12:40:33Z): a PUSH man is looked for like any rusher, so a :sense look on him is ordinary.
    } else if (t?.approach === "PUSH") {
      const first = s7.threats.find((x) => x.rusher === look.rusher);
      const reportsNoTick = tunables !== undefined && first !== undefined && pushWindowTickOf(first, tunables) === undefined;
      if (!reportsNoTick) out.push(`${where}: a die for a PUSH man`);
    }
  }
  if (tunables?.passRush.repClock !== undefined) out.push(...pushOnLProblems(s7));
  return out;
}

/**
 * Shape L's two faults of the owner's ruling of 2026-12-18 12:40:33Z (a bull rusher gets no early registration there; the
 * engine owes no slide delay at a creation on L), read with the stream alone:
 *  - a PUSH man registered on L with no look or roll of his own: a registration step whose cause is PUSH or PUSH_SENSE, or a
 *    PUSH threat created standing (arrival ahead, not retired at once) for a man not registered, with no look of his on its
 *    tick (a look or the one roll is owed there as for any rusher);
 *  - a slide-owed DELAYED served at a creation: his threat's DELAYED published at once after the TRAVELLING that created him.
 */
export function pushOnLProblems(s7: S7Play): readonly string[] {
  const out: string[] = [];
  const registers = s7.registration === "LOOKS" || s7.registration === "ONE_ROLL";
  const seen = new Set<string>();
  s7.threats.forEach((t, at) => {
    const where = `${s7.playId} ${t.rusher} t${t.tick.toFixed(1)}`;
    const prev = s7.threats[at - 1];
    if (t.state === "DELAYED" && prev !== undefined && prev.rusher === t.rusher && prev.state === "TRAVELLING" && prev.index === t.index - 1 && !seen.has(`${t.rusher}:delayed:${String(t.index)}`)) {
      seen.add(`${t.rusher}:delayed:${String(t.index)}`);
      out.push(`${where}: a slide-owed DELAYED served at a creation on shape L (no slide delay is owed there)`);
    }
    if (!registers || t.state !== "TRAVELLING" || t.approach !== "PUSH" || seen.has(t.rusher)) return;
    seen.add(t.rusher);
    if (s7.threats.slice(0, at).some((x) => x.rusher === t.rusher)) return;
    if (retiredAtCreation(s7, t.index) || t.etaTick <= t.tick + 1e-9) return;
    const withLook = s7.looks.some((l) => l.rusher === t.rusher && Math.abs(l.tick - t.tick) < 1e-9);
    if (!withLook && !registeredAt(s7, t.rusher, t.index)) out.push(`${where}: a PUSH man not registered at his creation on shape L, with no look or roll of his own on its tick`);
  });
  for (const [rusher, steps] of s7.steps) {
    for (const st of steps) if (st.registered && (st.cause === "PUSH" || st.cause === "PUSH_SENSE")) out.push(`${s7.playId} ${rusher} t${st.tick.toFixed(1)}: a PUSH man registered on shape L with no look or roll of his own`);
  }
  return out;
}

/** The one-slide, sidestep, step-up and M4/M6 checks that read a play's decisions. */
function checkFirstHalf(L: Step7LeagueFolds, tunables: Tunables, d: Dropback, s7: S7Play, bound: Readonly<Record<S7ProofId, boolean>>, floorSeconds: number): void {
  const where = (extra: string): string => `${s7.playId}: ${extra}`;
  if (bound["S-21"]) {
    read(L, "S-21");
    for (const p of rollAuditProblems(s7, tunables)) fault(L, "S-21", p);
  } else if (s7.looks.length > 0) {
    read(L, "S-21");
    fault(L, "S-21", where("a pocket_sense CHECK on an arm with no registration"));
  }
  const slides = s7.decisions.filter((x) => x.choice === "SLIDE_POCKET").length;
  read(L, "S-23");
  if (bound["S-23"] ? slides > 1 : slides > 0) fault(L, "S-23", where(bound["S-23"] ? `${String(slides)} slides` : `${String(slides)} slide(s) on an arm without the slide`));
  read(L, "S-24");
  if (!bound["S-24"]) {
    if (s7.dodges.length > 0) fault(L, "S-24", where("a dodge on an arm without SIDESTEP"));
  } else {
    const sidesteps = s7.decisions.filter((x) => x.choice === "SIDESTEP").length;
    if (sidesteps > 1 || s7.dodges.length > 1) fault(L, "S-24", where(`${String(Math.max(sidesteps, s7.dodges.length))} SIDESTEPs`));
    for (const dodge of s7.dodges) {
      const t = threatBefore(s7, dodge.rusher, dodge.index);
      if (t === undefined) {
        fault(L, "S-24", where(`${dodge.rusher}: a dodge with no threat before it`));
        continue;
      }
      if (t.approach !== "FREE" && t.approach !== "ARC" && t.approach !== "THROUGH") fault(L, "S-24", where(`${dodge.rusher}: a dodge against a ${String(t.approach)} man`));
      if (!registeredAt(s7, dodge.rusher, dodge.index)) fault(L, "S-24", where(`${dodge.rusher}: a dodge against a man not registered`));
      const grade = gradeAt(s7, dodge.rusher, dodge.index);
      if (grade !== undefined && grade !== "EARLY") fault(L, "S-24", where(`${dodge.rusher}: a dodge against a ${grade} man`));
      const listed = threatOnPickList(s7, dodge.rusher, dodge.index, dodge.tick);
      if (listed === undefined) {
        fault(L, "S-24", where(`${dodge.rusher}: a dodge against a man not on the pick's list`));
        continue;
      }
      const t10 = Math.round((listed.etaTick - dodge.tick) * 10);
      const f = feelOf(s7, dodge.rusher);
      const reading = tunables.pocket.feel?.guessTick ?? "TO_THE_TENTH";
      const within = f !== undefined && tunables.pocket.feel?.guess === "POCKET_FEEL" ? guessWithinOf(reading, t10, f.miss, 10) : t10 <= 10;
      if (!within) fault(L, "S-24", where(`${dodge.rusher}: a dodge with ${(t10 / 10).toFixed(1)} s left, beyond 1.0 s`));
    }
  }
  // S-25: the step-up's sacks, counted.
  const stepUps = d.decisions.filter((x) => x.choice === "STEP_UP").length;
  read(L, "S-25");
  L.stepUp.plays += 1;
  L.stepUp.stepUps += stepUps;
  if (stepUps > 0 && d.sacked) {
    L.stepUp.sackedAfter += 1;
    if (same(d.endTick, tunables.clock.maxTick)) L.stepUp.onClock += 1;
    else if (d.endTick >= (s7.statuses.at(-1)?.tick ?? Infinity) - TOL) L.stepUp.onHorizon += 1;
  }
  // S-26: M4's own rules.
  if (bound["S-26"]) {
    read(L, "S-26");
    const mustActTicks = new Set(s7.movements.filter((m) => m.rngLabel.endsWith(":movement")).map((m) => m.tick.toFixed(1)));
    const perRusher = new Set<string>();
    for (const p of s7.picks) {
      if (p.kind !== "alarm") continue;
      if (mustActTicks.has(p.tick.toFixed(1))) fault(L, "S-26", where(`${p.rusher}: an :alarm on must act's tick ${p.tick.toFixed(1)}`));
      if (perRusher.has(p.rusher)) fault(L, "S-26", where(`${p.rusher}: two alarms`));
      perRusher.add(p.rusher);
      if (s7.looks.some((l) => l.rusher === p.rusher && l.label === "return" && l.index < p.index)) fault(L, "S-26", where(`${p.rusher}: an alarm after a return`));
    }
  }
  // S-27: M6's own rules.
  if (bound["S-27"]) {
    read(L, "S-27");
    for (const p of s7.picks) {
      if (p.kind !== "contact") continue;
      if (gradeAt(s7, p.rusher, p.index) === "NEVER") fault(L, "S-27", where(`${p.rusher}: a :contact pick for a NEVER man`));
      if (p.choice === "HOLD" && !s7.hits.some((h) => h.rusher === p.rusher && h.index > p.index && same(h.tick, p.tick))) fault(L, "S-27", where(`${p.rusher}: a FIGHT with no QB_HIT after it`));
      if (p.choice === "THROWAWAY") {
        const facts = { routes: [] as { tick: number; receiver: string; phase: string }[], checks: [] as { tick: number; checkKind: string }[] };
        void facts;
        if (d.throwawayTick !== undefined && same(d.throwawayTick, p.tick) && p.tick < floorSeconds - TOL) fault(L, "S-27", where(`${p.rusher}: a THROWAWAY at contact before the drop floor`));
      }
      if (p.choice === "THROW") fault(L, "S-27", where(`${p.rusher}: a throw among the contact choice's options`));
    }
  } else if (s7.picks.some((p) => p.kind === "contact")) {
    read(L, "S-27");
    fault(L, "S-27", where("a :contact pick on an arm without the contact choice"));
  }
}

/** The AM-21 structural list (S-32) and S-33's restated proofs, on one play. */
function checkSecondHalf(L: Step7LeagueFolds, tunables: Tunables, s7: S7Play, bound: Readonly<Record<S7ProofId, boolean>>, quarterback: ReturnType<typeof hemmedRatingsOf> | undefined, x5: S5Dropback | undefined): void {
  const where = (extra: string): string => `${s7.playId}: ${extra}`;
  const feelBlock = tunables.pocket.feel;
  const atTruth = feelBlock === undefined || feelBlock.guess === "TRUTH";
  // S-33.17 (Orchestrator ruling 2026-12-16, R6; plan §2.5, P11, P14): on an arm with the slide, a side-naming decision is
  // either an escape roll's first decision (as step 6's S-17 reads it, the escape's own SCRAMBLE or HOLD) or a QB_DECISION
  // SLIDE_POCKET whose direction is LEFT or RIGHT; a slide with no side is a fault, and any other side-naming choice is a fault.
  if (bound["S-33.17"]) {
    read(L, "S-33.17");
    const firsts = new Set<number>();
    for (const e of s7.escapes) {
      const first = s7.decisions.find((x) => x.index > e.index && same(x.tick, e.tick));
      if (first !== undefined) firsts.add(first.index);
    }
    for (const x of s7.decisions) {
      const sided = x.direction !== undefined;
      const at = `${s7.playId} t${String(x.tick)}`;
      if (x.choice === "SLIDE_POCKET") {
        if (x.direction !== "LEFT" && x.direction !== "RIGHT") fault(L, "S-33.17", `${at}: a SLIDE_POCKET with side ${String(x.direction)}, not LEFT or RIGHT`);
      } else if (sided && !firsts.has(x.index)) fault(L, "S-33.17", `${at}: a ${x.choice} decision names a side, and it is neither a roll's first decision nor a slide`);
    }
  }
  read(L, "S-32");
  if (!bound["S-32"]) {
    if (s7.feels.length + s7.boxes.length + s7.hemmed.length + s7.fouls.length > 0) fault(L, "S-32", where("a second-half record on an arm without the feel block"));
    return;
  }
  // One :feel a registered man, naming his registering look, none at the truth.
  const seen = new Set<string>();
  for (const f of s7.feels) {
    if (atTruth) fault(L, "S-32", where(`${f.rusher}: a :feel at the truth`));
    if (seen.has(f.rusher)) fault(L, "S-32", where(`${f.rusher}: two :feel CHECKs`));
    seen.add(f.rusher);
    if (!registeredAt(s7, f.rusher, f.index)) fault(L, "S-32", where(`${f.rusher}: a :feel for a man not registered`));
    const by = registeredBy(s7, f.rusher, f.index);
    if (by?.cause === "PUSH") {
      if (f.rollRef !== undefined) fault(L, "S-32", where(`${f.rusher}: a PUSH man's :feel names ${f.rollRef}`));
    } else if (by?.look !== undefined && f.rollRef !== by.look.rngLabel) fault(L, "S-32", where(`${f.rusher}: his :feel names ${String(f.rollRef)}, his registering look is ${by.look.rngLabel}`));
  }
  if (s7.boxes.length > 1) fault(L, "S-32", where(`${String(s7.boxes.length)} :box CHECKs`));
  if (s7.hemmed.length > 1) fault(L, "S-32", where(`${String(s7.hemmed.length)} :hemmed CHECKs`));
  for (const b of s7.boxes) if (!s7.hemmed.some((h) => same(h.tick, b.tick))) fault(L, "S-32", where("a :box with no :hemmed on its tick"));
  for (const h of s7.hemmed) {
    const box = s7.boxes.find((b) => same(b.tick, h.tick));
    if (box !== undefined && h.rollRef !== box.rngLabel) fault(L, "S-32", where(`the :hemmed names ${String(h.rollRef)}, its tick's :box is ${box.rngLabel}`));
    if (box === undefined && h.rollRef !== undefined) fault(L, "S-32", where(`the :hemmed names ${h.rollRef} with no :box drawn`));
    if (s7.pursuitIndex !== undefined && s7.pursuitIndex < h.index) fault(L, "S-32", where("a :hemmed while he scrambles"));
    const won = s7.escapes.some((e) => e.index < h.index && escapeBandOutcomeOf(tunables, e.band) === "ESCAPED");
    if (bound["S-33.15"]) {
      read(L, "S-33.15");
      if (won) fault(L, "S-33.15", where("a :hemmed after a won escape"));
    }
    if (quarterback !== undefined) for (const p of hemmedOptionFaultsOf({ ...s7, hemmed: [h] }, quarterback)) fault(L, "S-32", where(p));
  }
  // No :drill outside a won escape or a DRILL pick.
  for (const dr of s7.drills) {
    const h = s7.hemmed.find((x) => x.rngLabel === dr.rollRef);
    if (h !== undefined) {
      if (h.told !== "DRILL") fault(L, "S-32", where("a :drill naming a :hemmed pick that is not a DRILL"));
      continue;
    }
    if (!s7.escapes.some((e) => e.index < dr.index && same(e.tick, dr.tick) && escapeBandOutcomeOf(tunables, e.band) === "ESCAPED")) fault(L, "S-32", where(`a :drill for ${String(dr.receiver)} outside a won escape and a DRILL pick`));
  }
  // The grounding call.
  const grounding = feelBlock?.grounding;
  for (const f of s7.fouls) {
    if (f.kind !== GROUNDING_KIND) continue;
    const h = s7.hemmed.find((x) => x.rngLabel === f.rollRef);
    if (grounding !== "CALL") fault(L, "S-32", where("a FOUL under COUNT or with no call"));
    if (h === undefined) fault(L, "S-32", where("a FOUL that names no :hemmed CHECK"));
    else if (atTruth || feltAt(h) !== "OUTSIDE") fault(L, "S-32", where(`a grounding on a pick he made feeling ${feltAt(h)}`));
  }
  if (grounding === "CALL") {
    for (const o of s7.officialSees) if (!s7.hemmed.some((h) => h.rngLabel === o.rollRef)) fault(L, "S-32", where("an official_sees naming no :hemmed CHECK"));
    for (const p of s7.penalties) if (p.kind === GROUNDING_KIND && !s7.fouls.some((f) => f.rollRef === p.rollRef)) fault(L, "S-32", where("a PENALTY naming no FOUL's :hemmed CHECK"));
  } else if (s7.penalties.some((p) => p.kind === GROUNDING_KIND) || s7.officialSees.length > 0) fault(L, "S-32", where("an official's roll or a PENALTY under COUNT"));
  // S-33.11: at most two escapes a play, two only after a LANE or FORCE pick.
  if (bound["S-33.11"]) {
    read(L, "S-33.11");
    const outs = outsOf(tunables);
    const spending = s7.escapes.filter((e) => e.band !== undefined && escapeRollSpendsS6(outs, e.band));
    if (spending.length > 2) fault(L, "S-33.11", where(`${String(spending.length)} escapes`));
    else if (spending.length === 2) {
      const h = s7.hemmed.find((x) => x.index < spending[1]!.index);
      const branch = h === undefined ? undefined : hemmedBranchOf(h, quarterback);
      if (h === undefined || branch === "THROWAWAY" || branch === "DRILL") fault(L, "S-33.11", where(`a second escape after ${h === undefined ? "no hemmed-in pick" : `a ${String(branch)} pick`}`));
    }
  }
  // S-33.15: the hemmed-in throwaway's flag.
  if (bound["S-33.15"]) {
    for (const h of s7.hemmed) {
      if (h.told !== "THROWAWAY") continue;
      if (s7.throwaway === undefined || s7.throwaway.rollRef !== h.rngLabel) fault(L, "S-33.15", where("a hemmed-in THROWAWAY whose throwaway does not name the :hemmed CHECK"));
    }
  }
  // S-33.20: the spent case takes the hemmed-in pick.
  if (bound["S-33.20"] && x5 !== undefined) {
    read(L, "S-33.20");
    // Orchestrator ruling 2026-12-16 (R5): a tick that carries an `:alarm` pick is skipped (plan §2 item 6, tick order: the alarm picks come before the clean pick and an alarm HOLD, move or throwaway ends the tick; plan §2.3 expects free runners' alarms on CLEAN ticks).
    // Ruling R10: the old S-20's `spentBefore` test comes back (the spent case is a clean expiry reached with his escapes spent, `cap.maxPerPlay` or more
    // before its tick), and a tick that carries must act's own `:movement` pick is no clean expiry (a bail, which the guess-aware reader of must act's threat
    // part already reads, `s7ThreatPartsAt`; the `:movement` CHECK is all the stream shows of it).
    const alarmTicks = new Set(s7.picks.filter((p) => p.kind === "alarm").map((p) => p.tick.toFixed(1)));
    const movementTicks = new Set(s7.movements.filter((m) => m.rngLabel.endsWith(":movement")).map((m) => m.tick.toFixed(1)));
    const outs = outsOf(tunables);
    const cap = outs?.escapeCap;
    const spentBefore = (tick: number): number => {
      const at = s7.tickEvents.find((x) => same(x.tick, tick))?.index ?? s7.ticks.length;
      return s7.escapes.filter((e) => e.index < at && e.band !== undefined && escapeRollSpendsS6(outs, e.band)).length;
    };
    if (cap !== undefined && x5.cleanExpiries.some((c) => c.outcome === "HOLD" && !alarmTicks.has(c.tick.toFixed(1)) && !movementTicks.has(c.tick.toFixed(1)) && spentBefore(c.tick) >= cap.maxPerPlay) && s7.hemmed.length === 0 && s7.escapes.length > 0) fault(L, "S-33.20", where("a spent-case clean expiry that ran a bare HOLD, with no hemmed-in pick on the play"));
  }
}

/** One step-7 play into the proofs: the first half's (S-21 to S-27, S-25's tally) and the second half's (S-32, S-33). `x5` is its step-5 reading (the drop floor, the clean expiries). */
export function checkStep7Play(L: Step7LeagueFolds, tunables: Tunables, d: Dropback, s7: S7Play, o: { readonly ratings?: ReturnType<typeof hemmedRatingsOf> | undefined; readonly x5?: S5Dropback }): void {
  const bound = s7ProofBinds(tunables);
  checkFirstHalf(L, tunables, d, s7, bound, o.x5?.floorSeconds ?? 0);
  checkSecondHalf(L, tunables, s7, bound, o.ratings, o.x5);
}

/**
 * On an arm with the hemmed-in pick S-11, S-11c, S-15 and S-20 are read as S-33 restates them, and S-17 on an
 * arm with the slide: step 6's own reading of each is set aside (Orchestrator ruling 2026-12-16, R3: S-33.11
 * replaces S-11c as well as S-11, because on the hemmed-in arms a LANE or FORCE escape is his second of the
 * play, plan §2.14; R6: S-33.17 replaces S-17 on the arms with the slide, plan §2.5, P11, P14).
 */
export function applyS33Replacements(L: Step7LeagueFolds, bound: Readonly<Record<S7ProofId, boolean>>): void {
  for (const [old, restated] of Object.entries(S33_REPLACES)) {
    if (bound[restated as S7ProofId]) L.s6.faults[old] = { n: 0, first: [] };
  }
}

/**
 * The index of a game's first hemmed-in pick: the first CHECK whose roll's `rngLabel` (the field is
 * `roll.rngLabel`, not `roll.label`: Orchestrator ruling 2026-12-16, R2) ends `:hemmed`, or `null` when none.
 */
export function firstHemmedIndexOf(events: readonly MatchEventEnvelope[]): number | null {
  const i = events.findIndex((e) => e.event.type === "CHECK" && String(((e.event as { payload?: { roll?: { rngLabel?: unknown } } }).payload?.roll?.rngLabel) ?? "").endsWith(":hemmed"));
  return i < 0 ? null : i;
}

/**
 * One game into a league's step-7 folds: step 6's folds (S-11 to S-20, replaced by S-33 on the arms
 * with the hemmed-in pick), step 7's rows and readers, the proofs and the equality digests.
 */
export function foldStep7Game(L: Step7LeagueFolds, live: Step7LiveState, game: Step6Game, snapshot: GameSnapshot, tunables: Tunables, opts: Step7FoldOptions, x5s: readonly S5Dropback[]): void {
  const bound = s7ProofBinds(tunables);
  const thirds = opts.thirds ?? {};
  foldStep6Game(L.s6, game, snapshot, tunables, { ...(opts.agree === undefined ? {} : { agree: opts.agree }), ...(opts.s6M5 === true ? { m5: true } : {}), ...(opts.digests === undefined ? {} : { digests: opts.digests }), ...(opts.crossCheck === undefined ? {} : { crossCheck: opts.crossCheck }), ...(opts.thirdOf === undefined ? {} : { thirdOf: opts.thirdOf }), classify: opts.classify, ...(opts.players === undefined ? {} : { players: opts.players }) }, x5s);
  foldS7RowsGame(L.rows, game.events, tunables, thirds.speed);
  foldS7FeelGame(
    L.feel,
    game.events,
    tunables,
    { ...(thirds.pocketFeel === undefined ? {} : { pocketFeelThirdOf: thirds.pocketFeel }), ...(opts.ratingsOf === undefined ? {} : { ratingsOf: opts.ratingsOf }) },
    (play) => bailsOf(play, tunables).size,
  );
  foldM4Step7Game(L.m4, game.events, tunables);
  foldM6Step7Game(L.m6, game.events, tunables, { ...(thirds.strength === undefined ? {} : { strength: thirds.strength }), ...(thirds.agility === undefined ? {} : { agility: thirds.agility }) });
  if (opts.m7 === true && live.m7 !== null) foldM7LooksGame(live.m7, game.events, snapshot, tunables);
  if (opts.x3 !== undefined) {
    L.x3 ??= emptyX3Fold(opts.x3, tunables);
    foldX3Game(L.x3, game.events, playersOf(snapshot), tunables);
  }
  if (opts.m5 === true) (L.m5 ??= []).push((({ freeRun: _drop, ...rest }) => (void _drop, rest))(m5GameOf(game.events, tunables)));
  const byPlay = new Map(x5s.map((x) => [x.playId, x]));
  const players = opts.players;
  for (const play of playsOf(game.events)) {
    const d = readDropback(play);
    if (d === undefined) continue;
    const s7 = readS7Play(play.events, tunables);
    if (s7 === undefined) continue;
    bump(L.counts, "s7Dropbacks");
    const qb = players?.get(s7.quarterback);
    const ratings = qb === undefined ? opts.ratingsOf?.(s7.quarterback) : hemmedRatingsOf(qb);
    checkStep7Play(L, tunables, d, s7, { ratings, ...(byPlay.get(d.playId) === undefined ? {} : { x5: byPlay.get(d.playId)! }) });
    for (const [name, n] of [["looks", s7.looks.length], ["feels", s7.feels.length], ["boxes", s7.boxes.length], ["hemmed", s7.hemmed.length], ["fouls", s7.fouls.length], ["dodges", s7.dodges.length], ["slides", s7.decisions.filter((x) => x.choice === "SLIDE_POCKET").length]] as const) bump(L.counts, name, n);
  }
  applyS33Replacements(L, bound);
  // The equality digests.
  if (opts.equality !== undefined) {
    const eq = (L.equality ??= { games: [], eventHashes: null, prefix: null, fouls: 0 });
    eq.games.push(gameDigest(game.events, S7_EQUALITY_STRIP));
    if (opts.equality === "J0") (eq.eventHashes ??= []).push(eventHashesOf(game.events));
    if (opts.equality === "JFT") {
      const at = firstHemmedIndexOf(game.events);
      const upTo = at === null ? game.events : game.events.slice(0, at);
      const slices = playsOf(upTo);
      eq.fouls += game.events.filter((e) => e.event.type === "FOUL").length;
      (eq.prefix ??= []).push({ at, hashes: at === null ? "" : eventHashesOf(upTo), plays: slices.length, dropbacks: slices.filter((s) => readDropback(s) !== undefined).length });
    }
  }
}

function playersOf(snapshot: GameSnapshot): ReadonlyMap<string, PlayerState> {
  const m = new Map<string, PlayerState>();
  for (const team of [snapshot.home, snapshot.away]) for (const p of Object.values(team.players)) m.set(String(p.bio.id), p);
  return m;
}

/** A league's end: step 6's totals and M7's summary at `target` (the arm's own look target), when M7 was read. */
export function finishStep7League(L: Step7LeagueFolds, live: Step7LiveState, accumulator: SimAccumulator, m7Target?: number): void {
  finishStep6League(L.s6, accumulator);
  if (live.m7 !== null && live.m7.dropbacks > 0) L.m7 = m7LooksSummary(live.m7, m7Target);
}

export function newStep7LiveState(withM7: boolean): Step7LiveState {
  return { m7: withM7 ? emptyM7LooksFold() : null };
}

/** The rows an arm's record prints from its folds: step 7's rows, the second half's, M4, M6 and M7. */
export function step7RowsOf(L: Step7LeagueFolds): Readonly<Record<string, unknown>> {
  return { ...s7Rows(L.rows), feel: s7FeelRows(L.feel), m4: m4Step7Summary(L.m4), m6: m6Step7Summary(L.m6), m7: L.m7 };
}

// --- the thirds ---------------------------------------------------------------------------------------------

/**
 * The thirds step 7's rows read, from a seed set's generated-league rosters before any arm plays
 * (AM-20 `probes`, AM-21 `rows`, plan §6.2; M10): each team's starting quarterback by his own Pocket
 * Feel, Strength and Agility (terciles, the remainder in the top third; a rating that takes one value
 * is one group, the rows' direction not read), and the rushers' Speed among the defensive front's men
 * (DE, DT, NT, OLB, MLB, ILB). Any other passer is in no third and is counted apart.
 */
export function step7ThirdsOf(seedSet: SeedSet): Step7Thirds & { readonly sizes: Readonly<Record<string, number>> } {
  const def = CORPORA.genSeason;
  const index = indexLeague(buildGeneratedLeague(buildLeague(def.seasonSeed[seedSet]), { season: def.season }));
  const starters = [...startingQuarterbacks(index, def.season).values()];
  const cut = (attr: string, ids: readonly string[]): ReadonlyMap<string, string> => {
    const id = registryAttr(attr);
    const men = ids.map((m) => ({ id: m, mobility: getAttr(index.players.get(m)!.attributes.values, id) }));
    if (new Set(men.map((m) => m.mobility)).size <= 1) return new Map(men.map((m) => [m.id, "ALL"]));
    return thirdsByMobility(men);
  };
  const feel = cut("pocketFeel", starters);
  const strength = cut("strength", starters);
  const agility = cut("agility", starters);
  const front = [...index.players.values()].filter((p) => ["DE", "DT", "NT", "OLB", "MLB", "ILB"].includes(String(p.bio.position))).map((p) => String(p.bio.id));
  const speed = cut("speed", front);
  void buildTeamSnapshot;
  void fullStrength;
  void positionsFromSnapshot;
  return { pocketFeel: (q) => feel.get(q), strength: (q) => strength.get(q), agility: (q) => agility.get(q), speed: (r) => speed.get(r), sizes: { starters: starters.length, front: front.length } };
}

export type { ThrowClassifier };
export { indexed, registrationOf };
