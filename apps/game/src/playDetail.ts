/**
 * PLAY DETAIL — what happened under the hood on one snap: where every man stood at the snap, the
 * two calls as called, what the defence showed against what it played, the pre-snap reads, the
 * pocket tick by tick, and every roll of the dice.
 *
 * A renderer like the play log: every fact is an event's, read and worded. PLAY_START is
 * `unknown` in contracts, so the calls are read defensively and a field the stream lacks is left
 * out, never guessed. The one comparison made here — which defenders' shown assignment differs
 * from the one they played — is a display of two fields the call already carries side by side.
 * The two cross-references are each how the stream itself says a thing: which CHECK a beat, a tick
 * or a threat names by its `rollRef`, for a late block (ADR-089 step 3, `lateBlocksOf` below), and
 * which `scramble` CHECK caught the quarterback at a hit's stated time, for a caught escape (ADR-089
 * P20, `caughtEscapeHitsOf` below); nothing is timed or decided here. From ADR-089 step 4 a
 * quarterback hit (`QB_HIT`, P7) has its own timeline line at the seconds it states, a THROW says
 * when the ball left his hand (`releaseSeconds`, P8), and an `arrival_contest` CHECK (P6) is listed
 * with the dice, its second-arrival die so marked. From ADR-089 step 7 his looks, his guesses, his
 * feel for the tackle box, the three picks, the dodge and the grounding call are worded from their
 * own events and what the stream writes after them (`step7Line` below), a TRAVELLING the slide or
 * the step-up publishes again is worded as theirs (`retimedThreats`), and a FOUL's or a PENALTY's
 * `rollRef` is looked up among the play's CHECKs whatever their kind (`namedCheckWords`).
 */
import type { MatchEvent, RollDetail } from "@ff/contracts";
import { nameOf, type GameFile } from "./gameFile.js";
import { readSnapPicture, type SnapDiagram } from "./snapPicture.js";
import { flagRuling, gapWords, seconds, sentenceCase, spot } from "./words.js";

export interface DetailFact {
  readonly label: string;
  readonly value: string;
}

export interface DisguiseRow {
  readonly defender: string;
  readonly showed: string;
  readonly played: string;
}

export interface ReadRow {
  readonly who: string;
  readonly read: string;
  readonly roll: string;
  readonly modifiers: string;
  readonly result: string;
}

export interface TimelineRow {
  /** The tick the moment happened on, or "snap" before the first TICK. */
  readonly tick: string;
  readonly text: string;
}

export interface DiceRow {
  readonly kind: string;
  readonly who: string;
  readonly roll: string;
  /** Where the roll's total came from, for a hover: "DT Pass Rush +12, ...". */
  readonly modifiers: string;
  /** "vs 78" (opposed) or "needs 60" (a target), or "" when the check states neither. */
  readonly against: string;
  readonly margin: number;
  readonly tier: string;
  readonly band: string;
}

export interface PlayDetail {
  /** Where every man stood at the snap (ADR-090 step 1). Absent in a file made before it. */
  readonly snap?: SnapDiagram;
  readonly offense: readonly DetailFact[];
  readonly defense: readonly DetailFact[];
  /** Defenders who showed one job and played another. Empty when the look was honest. */
  readonly disguise: readonly DisguiseRow[];
  readonly reads: readonly ReadRow[];
  readonly timeline: readonly TimelineRow[];
  readonly dice: readonly DiceRow[];
}

// --- defensive reading of PLAY_START ----------------------------------------------------------

type Obj = Readonly<Record<string, unknown>>;
const obj = (v: unknown): Obj | undefined => (typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Obj) : undefined);
const arr = (v: unknown): readonly unknown[] => (Array.isArray(v) ? v : []);
const str = (v: unknown): string | undefined => (typeof v === "string" ? v : typeof v === "number" ? String(v) : undefined);

function fact(facts: DetailFact[], label: string, value: string | undefined): void {
  if (value !== undefined && value.length > 0) facts.push({ label, value });
}

const HORIZONTAL: Readonly<Record<string, string>> = {
  LW: "left wide",
  LH: "left half",
  C: "middle",
  RH: "right half",
  RW: "right wide",
};

/** One assignment as a coach says it: "man on Wes Reed (press)", "deep middle zone". */
export function sayAssignment(file: GameFile, a: unknown): string {
  const o = obj(a);
  if (o === undefined) return "?";
  if (o.kind === "MAN") {
    const covers = str(o.covers);
    const technique = str(o.technique);
    return `man on ${covers === undefined ? "?" : nameOf(file, covers)}${technique === undefined ? "" : ` (${technique.toLowerCase()})`}`;
  }
  if (o.kind === "ZONE") {
    const zone = obj(o.zone);
    const v = str(zone?.vertical)?.toLowerCase() ?? "";
    const h = HORIZONTAL[str(zone?.horizontal) ?? ""] ?? str(zone?.horizontal)?.toLowerCase() ?? "";
    return `${v} ${h} zone`.trim();
  }
  return sentenceCase(str(o.kind) ?? "?").toLowerCase();
}

function namesOf(file: GameFile, ids: readonly unknown[]): string {
  return ids
    .map(str)
    .filter((id): id is string => id !== undefined)
    .map((id) => nameOf(file, id))
    .join(", ");
}

function offenseFacts(file: GameFile, kind: string, offense: Obj | undefined): DetailFact[] {
  const facts: DetailFact[] = [];
  if (offense === undefined) return facts;
  fact(facts, "Call", str(offense.call));
  fact(facts, "Formation", str(offense.formation));
  if (kind === "RUN_PLAY_V1") {
    fact(facts, "Scheme", str(offense.scheme) === undefined ? undefined : sentenceCase(str(offense.scheme)!));
    const carrier = str(offense.carrier);
    fact(facts, "Ball carrier", carrier === undefined ? undefined : nameOf(file, carrier));
    const gap = str(offense.designedGap);
    fact(facts, "Designed hole", gap === undefined ? undefined : gapWords(gap));
    return facts;
  }
  fact(facts, "Reads", str(offense.readSystem) === undefined ? undefined : sentenceCase(str(offense.readSystem)!));
  fact(facts, "Read order", namesOf(file, arr(offense.readOrder)) || undefined);
  const routes = arr(offense.routes)
    .map(obj)
    .filter((r): r is Obj => r !== undefined)
    .map((r) => `${nameOf(file, str(r.receiver) ?? "?")} ${str(r.routeName) ?? ""}`.trim());
  fact(facts, "Routes", routes.join(", ") || undefined);
  const scheme = obj(offense.protectionScheme);
  if (scheme !== undefined) {
    const kindWord = str(scheme.kind) ?? "?";
    const slide = str(scheme.slideSide);
    const pickup = namesOf(file, arr(scheme.available));
    fact(
      facts,
      "Protection",
      `${kindWord === "SLIDE" && slide !== undefined ? `slide ${slide.toLowerCase()}` : kindWord.toLowerCase()}${pickup === "" ? "" : `, pickup ${pickup}`}${scheme.slideCheck === true ? ", slide check on" : ""}`,
    );
  }
  fact(facts, "Coach's leash", str(offense.leash));
  return facts;
}

const DISGUISE_WORDS: Readonly<Record<string, string>> = {
  BASIC: "none (shows what it plays)",
  ROTATED: "rotated at the snap",
  LATE_ROTATION: "late rotation",
  STANDARD: "none",
  ZONE_BLITZ: "zone blitz",
  DELAYED: "delayed",
  ZERO: "zero (all-out)",
};

function defenseFacts(file: GameFile, defense: Obj | undefined): DetailFact[] {
  const facts: DetailFact[] = [];
  if (defense === undefined) return facts;
  fact(facts, "Call", str(defense.call));
  fact(facts, "Personnel", str(defense.personnel));
  fact(facts, "Front", str(defense.front));
  fact(facts, "Coverage", str(defense.coverage) === undefined ? undefined : sentenceCase(str(defense.coverage)!));
  const tags = arr(defense.tags).map(obj).filter((t): t is Obj => t !== undefined);
  for (const [kind, label] of [
    ["LOOK", "Looks (disguises)"],
    ["PRESSURE", "Pressures"],
    ["FRONT", "Front tags"],
  ] as const) {
    fact(facts, label, tags.filter((t) => t.kind === kind).map((t) => str(t.name) ?? "?").join(", ") || undefined);
  }
  const cd = str(defense.coverageDisguise);
  fact(facts, "Coverage disguise", cd === undefined ? undefined : (DISGUISE_WORDS[cd] ?? sentenceCase(cd)));
  const bd = str(defense.blitzDisguise);
  fact(facts, "Blitz disguise", bd === undefined ? undefined : (DISGUISE_WORDS[bd] ?? sentenceCase(bd)));
  const rush = arr(defense.rush)
    .map(obj)
    .filter((r): r is Obj => r !== undefined)
    .map((r) => {
      const move = str(r.move);
      return `${nameOf(file, str(r.rusher) ?? "?")}${move === undefined ? "" : ` (${move.toLowerCase()})`}`;
    });
  fact(facts, "Rushers", rush.join(", ") || undefined);
  const stunts = arr(defense.stunts);
  fact(facts, "Stunts", stunts.length === 0 ? undefined : String(stunts.length));
  return facts;
}

function disguiseRows(file: GameFile, defense: Obj | undefined): DisguiseRow[] {
  if (defense === undefined) return [];
  const shown = new Map(
    arr(defense.shownAssignments)
      .map(obj)
      .filter((a): a is Obj => a !== undefined)
      .map((a) => [str(a.defender), a] as const),
  );
  const rows: DisguiseRow[] = [];
  for (const a of arr(defense.assignments).map(obj)) {
    if (a === undefined) continue;
    const id = str(a.defender);
    const s = shown.get(id);
    if (id === undefined || s === undefined) continue;
    const showed = sayAssignment(file, s);
    const played = sayAssignment(file, a);
    if (showed !== played) rows.push({ defender: nameOf(file, id), showed, played });
  }
  return rows;
}

// --- the stream's own events for the snap ------------------------------------------------------

/**
 * "42 → 66": the die as it landed, then the total the roll states. Nothing is added up here.
 *
 * A uniform (ADR-089 P2: the breaking-time draw on a `pass_rush_beat`, shape S of the block clock)
 * is a number in (0, 1], not a face, so it is named and given to three places: "uniform 0.734".
 */
export function sayRoll(roll: RollDetail): string {
  if (roll.die === "uniform") {
    const raw = `uniform ${roll.raw.toFixed(3)}`;
    return roll.raw === roll.total ? raw : `${raw} → ${roll.total.toFixed(3)}`;
  }
  return roll.raw === roll.total ? `${roll.raw}` : `${roll.raw} → ${roll.total}`;
}

/** The roll's modifiers as listed: "QB Awareness +12, C Awareness +12". */
export function sayModifiers(roll: RollDetail): string {
  return roll.modifiers.map((m) => `${m.source} ${m.value < 0 ? "−" : "+"}${Math.abs(m.value)}`).join(", ");
}

const READ_WORDS: Readonly<Record<string, string>> = {
  coverage_read: "Coverage read",
  blitz_recognition: "Blitz read",
  leash_discipline: "Leash discipline",
};

type Ev = MatchEvent;

/** A threat's approach (ADR-089 P4; absent under `legacy`), in the words of ADR-089 §4.0's card. */
type ThreatApproach = NonNullable<Extract<Ev, { type: "RUSH_THREAT" }>["payload"]["approach"]>;
const APPROACH_WORDS: Readonly<Record<ThreatApproach, string>> = {
  FREE: "free",
  ARC: "round the corner",
  THROUGH: "straight through",
  PUSH: "bull rush, still engaged",
};

/** ADR-089 P7: where a rusher reached the quarterback from. */
const FROM_WORDS: Readonly<Record<string, string>> = {
  FRONT: "from the front",
  SIDE: "from the side",
  BEHIND: "from behind",
};

/**
 * ADR-089 P7: a quarterback hit's line, by phase; a phase this viewer has no words for is shown in
 * its own name. ADR-089 P20: a caught escape's hit (`caughtEscapeHitsOf`) is at the time the escape
 * caught him, and its line says so, a live catcher's as a blocked one's.
 */
function hitText(who: (id: string) => string, p: Extract<Ev, { type: "QB_HIT" }>["payload"], caughtEscape: boolean): string {
  const phase: string = p.phase;
  const rusher = who(p.rusher);
  const qb = who(p.qb);
  const what =
    phase === "ARRIVAL"
      ? `${rusher} gets to ${qb}`
      : phase === "THROWING"
        ? `${rusher} hits ${qb} as he throws`
        : phase === "SHED"
          ? `${qb} sheds ${rusher}`
          : phase === "SACK"
            ? `${rusher} sacks ${qb}`
            : `${rusher} reaches ${qb} (${sentenceCase(phase).toLowerCase()})`;
  const from = p.from === undefined ? "" : `, ${FROM_WORDS[p.from] ?? sentenceCase(p.from).toLowerCase()}`;
  const unseen = p.seen === false ? ", unseen" : "";
  const approachWords: Readonly<Record<string, string>> = APPROACH_WORDS;
  const approach = p.approach === undefined ? "" : ` [${approachWords[p.approach] ?? sentenceCase(p.approach).toLowerCase()}]`;
  const when = caughtEscape ? "caught on his escape at" : "at";
  return `${what} ${when} ${seconds(p.contactSeconds)}${from}${unseen}${approach}`;
}

// --- ADR-089 step 6: the caught escape, read by its escape's CHECK ------------------------------

/** The `scramble` CHECK's band for an escape the rush caught (the engine's §8.8 table). */
const CAUGHT_ESCAPE_BAND = "CAUGHT_FROM_BEHIND";

/**
 * The play's quarterback hits that are a caught escape's contact (ADR-089 step 6, P20), as the
 * stream says so:
 *  - a hit whose approach is BLOCKED is one by contracts: BLOCKED is on a caught escape's hit only,
 *    a blocked catcher's (a `RUSH_THREAT` never carries it);
 *  - a live catcher's hit carries his threat's own approach, so it is told by its escape: a
 *    `scramble` CHECK banded CAUGHT_FROM_BEHIND earlier in the play and on the hit's own tick,
 *    whose tick is the hit's `contactSeconds` (P20: the time the escape's CHECK caught him) and
 *    whose actors name the hit's rusher. The engine writes that CHECK, the catcher's ARRIVED, his
 *    `arrival_contest` and then the hit, all on one tick (`caughtContact` in
 *    `packages/engine/src/sim/passPlay.ts`), so a hit on that tick before the CHECK (a contact he
 *    shed on the escape's own tick) is not one.
 * Times and names the stream states are matched; nothing is timed or decided here. A CHECK or a hit
 * with no tick names no caught escape.
 */
function caughtEscapeHitsOf(events: readonly Ev[]): ReadonlySet<Ev> {
  const hits = new Set<Ev>();
  const caught: { readonly tick: number; readonly actors: readonly string[] }[] = [];
  for (const e of events) {
    if (e.type === "CHECK") {
      const kind: string = e.payload.checkKind;
      if (kind === "scramble" && e.payload.band === CAUGHT_ESCAPE_BAND && e.tick !== undefined) {
        caught.push({ tick: e.tick, actors: e.payload.actors.map(String) });
      }
    } else if (e.type === "QB_HIT") {
      const p = e.payload;
      const byEscape = caught.some((c) => c.tick === e.tick && c.tick === p.contactSeconds && c.actors.includes(String(p.rusher)));
      if (p.approach === "BLOCKED" || byEscape) hits.add(e);
    }
  }
  return hits;
}

/** ADR-089 P6: an `arrival_contest` CHECK's second-arrival die (`.../<rusher>:contest2`, a bare d100 against 15). */
function isSecondArrival(p: CheckPayload): boolean {
  const kind: string = p.checkKind;
  return kind === "arrival_contest" && p.roll?.rngLabel.endsWith(":contest2") === true;
}

// --- ADR-089 step 3: the late block, read by reference ----------------------------------------

/**
 * Which of a play's CHECKs and threats belong to a late block (ADR-089 §4.4.2, step 3, under
 * `pocket-1.s3`). A rusher somebody got a hand on before the snap (one who ran through the back in
 * a `blitz_pickup`, or a looper whose blocker took the exchange late in a `stunt_communication`) is
 * blocked late and weakly by that man, and the stream says so by reference, never by a label's
 * spelling:
 *  - shape S: his `pass_rush_beat` names that touching CHECK by `rollRef`, and each of his dieless
 *    `pass_rush_tick`s names the beat;
 *  - shape L: each of his rolled `pass_rush_tick`s names the touching CHECK itself;
 *  - beaten: his `RUSH_THREAT` keeps his own origin (`PICKUP_LOST` or `STUNT_LOOPER`) and names the
 *    touching CHECK, as a free runner's would; it is his because a late beat or late tick of the
 *    same rusher names the same CHECK.
 * A beat or tick is `[rusher, toucher]`; the rusher may be the man who carried the record in a
 * passed-off twist. Under `legacy`, `pocket-1.s1` and `pocket-1.s2` no beat or tick names a pickup
 * or stunt CHECK, so `beats` and `toucher` are empty and the play detail reads as it always has,
 * apart from the bare `against:` hover fix (build-v.md): an opposed roll with no modifiers no longer
 * prints an empty "against: " in its dice hover, legacy jitter ticks included (review NPC-N1).
 */
interface LateBlocks {
  /** `rngLabel`s of the play's `blitz_pickup` and `stunt_communication` rolls. */
  readonly touching: ReadonlySet<string>;
  /** `rngLabel`s of the late beats (shape S). */
  readonly beats: ReadonlySet<string>;
  /** The toucher of each late block, keyed by `lateKey(rusher, the touching CHECK's label)`. */
  readonly toucher: ReadonlyMap<string, string>;
}

const lateKey = (rusher: string, touchingLabel: string): string => `${rusher}\u0000${touchingLabel}`;

type CheckPayload = Extract<Ev, { type: "CHECK" }>["payload"];

function lateBlocksOf(events: readonly Ev[]): LateBlocks {
  const touching = new Set<string>();
  for (const e of events) {
    if (e.type !== "CHECK") continue;
    const kind: string = e.payload.checkKind;
    if ((kind === "blitz_pickup" || kind === "stunt_communication") && e.payload.roll !== undefined) touching.add(e.payload.roll.rngLabel);
  }
  const beats = new Set<string>();
  const toucher = new Map<string, string>();
  for (const e of events) {
    if (e.type !== "CHECK") continue;
    const p = e.payload;
    const kind: string = p.checkKind;
    // A late beat (shape S) or a rolled late tick (shape L): each names the touching CHECK itself.
    // A dieless tick names its beat, so it says nothing here that its beat has not.
    if ((kind !== "pass_rush_beat" && kind !== "pass_rush_tick") || p.roll === undefined || p.rollRef === undefined || !touching.has(p.rollRef)) continue;
    if (kind === "pass_rush_beat") beats.add(p.roll.rngLabel);
    const [rusher, blocker] = arr(p.actors).map(str);
    if (rusher !== undefined && blocker !== undefined) toucher.set(lateKey(rusher, p.rollRef), blocker);
  }
  return { touching, beats, toucher };
}

/** A late beat, or a late tick of either shape (see `LateBlocks`). */
function isLateBlockCheck(late: LateBlocks, p: CheckPayload): boolean {
  const kind: string = p.checkKind;
  if (p.rollRef === undefined) return false;
  if (kind === "pass_rush_beat") return p.roll !== undefined && late.touching.has(p.rollRef);
  if (kind === "pass_rush_tick") return p.roll === undefined ? late.beats.has(p.rollRef) : late.touching.has(p.rollRef);
  return false;
}

// --- ADR-089 step 7: the looks, the guesses, the box, the picks, the dodge and the grounding call --

/**
 * What ADR-089 step 7 adds to a play (P13, P15, P22, P23, P24), each read from the stream as it
 * says it:
 *  - a look (`pocket_sense`, P13): the quarterback, then the rusher; `band` EARLY or LATE when it
 *    registered him and MISSED when it did not; a look on `:return` is for a man who came round
 *    behind him;
 *  - his guess of a registered rusher's time (`pocket_feel`, P22): the quarterback, then the rusher;
 *    `margin` is his miss as a percentage and `band` LONG (he thinks he has more time than he has),
 *    SHORT or EXACT; its `tier` carries no meaning, so the dice row leaves it out;
 *  - his feel for the tackle box (`box_feel`, P22), drawn only on the hemmed-in pick's tick, where
 *    he is inside: OUTSIDE is a wrong feel, INSIDE a right one;
 *  - three `pocket_movement` picks, told apart by label as the engine's own printout tells them: the
 *    alarm's (`:alarm`), the contact choice (`:contact`) and the hemmed-in pick (`:hemmed`). What
 *    each chose is told by what follows it on its tick (contracts' P13 and P24 notes): the first
 *    `QB_DECISION`, or the escape's `scramble` CHECK; the contact choice's FIGHT is published as
 *    HOLD; the hemmed-in pick's option is a THROWAWAY naming it, the drill's reps naming it and then
 *    HOLD (DRILL), HOLD with no rep (LANE, or a DRILL with nobody to rep, which the stream does not
 *    tell apart), or the escape's CHECK (FORCE);
 *  - the dodge (`arrival_contest` on `:dodge`, P15): the rusher, then the quarterback, banded
 *    QB_DODGES or RUSHER_CONNECTS; a DELAYED threat that names it is the dodge's;
 *  - the slide (SLIDE_POCKET, P14) and the step-up: a TRAVELLING either publishes again right after
 *    its decision is that decision's doing, not a won rep or a beaten late block (`retimedThreats`);
 *  - the grounding call (P23): its FOUL and its PENALTY name the CHECK they rest on by `rollRef`, and
 *    each is looked up among the play's CHECKs whatever its kind (a `penalty_check`, a hemmed-in pick
 *    or any other), as contracts-guardian's note on P23 asks; the officials' `official_sees` CHECK
 *    is listed with the dice.
 * Nothing is timed or decided here: every word is an event's field, a label's ending, or what the
 * stream writes after it.
 */

/** Every CHECK of the play by its roll's label, whatever its kind (ADR-059: a `rollRef` names a roll of the same play); the first wins. */
function checksByLabel(events: readonly Ev[]): ReadonlyMap<string, CheckPayload> {
  const checks = new Map<string, CheckPayload>();
  for (const e of events) {
    if (e.type !== "CHECK" || e.payload.roll === undefined || checks.has(e.payload.roll.rngLabel)) continue;
    checks.set(e.payload.roll.rngLabel, e.payload);
  }
  return checks;
}

/** ADR-089 step 7's three `pocket_movement` picks (P13, P24). */
type Step7Pick = "alarm" | "contact" | "hemmed";

/** The step-7 pick a CHECK is, by its label's ending as the engine draws it; undefined for any other CHECK. */
function pickOf(p: CheckPayload | undefined): Step7Pick | undefined {
  const kind: string | undefined = p?.checkKind;
  const label = p?.roll?.rngLabel;
  if (kind !== "pocket_movement" || label === undefined) return undefined;
  return label.endsWith(":alarm") ? "alarm" : label.endsWith(":contact") ? "contact" : label.endsWith(":hemmed") ? "hemmed" : undefined;
}

/** Each pick's words: its mark on its dice row, its line's head, the CHECK a flag names, and a throwaway it chose. */
const PICK_WORDS: Readonly<Record<Step7Pick, { readonly dice: string; readonly line: string; readonly named: string; readonly throwaway: string }>> = {
  alarm: { dice: "alarm", line: "The alarm", named: "the alarm's pick", throwaway: "at the alarm" },
  contact: { dice: "contact", line: "At contact", named: "the contact pick", throwaway: "with a hand on him" },
  hemmed: { dice: "hemmed in", line: "Hemmed in", named: "the hemmed-in pick", throwaway: "hemmed in" },
};

/** ADR-089 P15: a SIDESTEP's dodge, an `arrival_contest` CHECK on its own `:dodge` label. */
function isDodge(p: CheckPayload | undefined): boolean {
  const kind: string | undefined = p?.checkKind;
  return kind === "arrival_contest" && p?.roll?.rngLabel.endsWith(":dodge") === true;
}

/**
 * ADR-093 F2 and F3, ADR-089 P23: the CHECK a FOUL's or a PENALTY's `rollRef` names, looked up among
 * the play's CHECKs whatever its kind and worded: a step-7 pick by its name ("the hemmed-in pick"),
 * any other kind by its own ("the penalty check"). "" when no CHECK of the play has that label.
 */
function namedCheckWords(checks: ReadonlyMap<string, CheckPayload>, rollRef: string): string {
  const p = checks.get(rollRef);
  if (p === undefined) return "";
  const pick = pickOf(p);
  return pick !== undefined ? PICK_WORDS[pick].named : `the ${sentenceCase(p.checkKind).toLowerCase()}`;
}

/** The dice row's name for a kind that has one; any other kind is its own name. */
const DICE_KIND_WORDS: Readonly<Record<string, string>> = {
  scramble_drill: "Scramble drill rep",
  pocket_sense: "Look",
  pocket_feel: "Guess at his arrival",
  box_feel: "Feel for the box",
  official_sees: "Officials' look",
};

/** A dice row's kind: the CHECK's kind in words, marked where the stream says more about it. */
function diceKind(p: CheckPayload, late: LateBlocks, checks: ReadonlyMap<string, CheckPayload>): string {
  const kind: string = p.checkKind;
  const pick = pickOf(p);
  // ADR-089 step 3: a late block's beat and ticks keep their kind and are marked as its.
  // ADR-089 P6: the second-arrival die of an arrival_contest is marked as such.
  // ADR-089 step 7: the dodge, a look for a man who came round behind him, a pick, and a drill rep
  // at the hemmed-in pick's DRILL (its `rollRef` names that pick) are marked so.
  const mark = isLateBlockCheck(late, p)
    ? " (late block)"
    : isSecondArrival(p)
      ? " (second arrival)"
      : isDodge(p)
        ? " (sidestep)"
        : kind === "pocket_sense" && p.roll?.rngLabel.endsWith(":return") === true
          ? " (came round behind)"
          : pick !== undefined
            ? ` (${PICK_WORDS[pick].dice})`
            : kind === "scramble_drill" && p.rollRef !== undefined && pickOf(checks.get(p.rollRef)) === "hemmed"
              ? " (hemmed in)"
              : "";
  return `${DICE_KIND_WORDS[kind] ?? sentenceCase(kind)}${mark}`;
}

type Decision = Extract<Ev, { type: "QB_DECISION" }>["payload"];

/** What a pick's answer does, in a line's words. */
const CHOICE_WORDS: Readonly<Record<Decision["choice"], string>> = {
  THROW: "throws",
  HOLD: "holds",
  STEP_UP: "steps up",
  SCRAMBLE: "scrambles",
  THROWAWAY: "throws it away",
  CHECKDOWN: "checks down",
  SLIDE_POCKET: "slides the pocket",
  SIDESTEP: "sidesteps",
  GIVE_GROUND: "gives ground",
};

/** A look's band in words (P13). */
const LOOK_WORDS: Readonly<Record<string, string>> = {
  EARLY: "sees him early",
  LATE: "sees him late",
  MISSED: "does not see him",
};

/** The events after the one at `i` on its tick: up to the next TICK or the play's result. */
function restOfTick(events: readonly Ev[], i: number): Ev[] {
  const rest: Ev[] = [];
  for (const e of events.slice(i + 1)) {
    if (e.type === "TICK" || e.type === "PLAY_RESULT") break;
    rest.push(e);
  }
  return rest;
}

/** A pick's answer (contracts' P13 note): the first `QB_DECISION`, or the escape's `scramble` CHECK, after it on its tick. */
function answerOf(rest: readonly Ev[]): Decision | "ESCAPE" | undefined {
  for (const e of rest) {
    if (e.type === "QB_DECISION") return e.payload;
    if (e.type === "CHECK" && e.payload.checkKind === "scramble") return "ESCAPE";
  }
  return undefined;
}

/** The alarm's or the contact choice's answer in words; at contact a HOLD is the published FIGHT (contracts' P13 note). */
function answerWords(answer: Decision | "ESCAPE" | undefined, pick: Step7Pick): string {
  if (answer === undefined) return "";
  if (answer === "ESCAPE") return ": tries to escape";
  if (pick === "contact" && answer.choice === "HOLD") return ": fights through it";
  const words: Readonly<Record<string, string>> = CHOICE_WORDS;
  const choice: string = answer.choice;
  return `: ${words[choice] ?? sentenceCase(choice).toLowerCase()}${answer.direction === undefined ? "" : ` ${answer.direction.toLowerCase()}`}`;
}

/** The hemmed-in pick's option, told by what follows it (contracts' P24 note). */
function hemmedWords(rest: readonly Ev[], label: string): string {
  if (rest.some((e) => e.type === "THROWAWAY" && e.payload.rollRef === label)) return ": throws it away";
  const reps = rest.filter((e) => e.type === "CHECK" && e.payload.checkKind === "scramble_drill" && e.payload.rollRef === label).length;
  if (reps > 0) return `: runs the scramble drill (${reps} ${reps === 1 ? "rep" : "reps"})`;
  const answer = answerOf(rest);
  if (answer === "ESCAPE") return ": tries to force his way out";
  if (answer?.choice === "HOLD") return ": holds (for a lane, or a drill with nobody to rep)";
  return "";
}

/** The two decisions whose effect is a TRAVELLING published again (ADR-089 step 7). */
type Retiming = "SLIDE_POCKET" | "STEP_UP";

const RETIMING_WORDS: Readonly<Record<Retiming, string>> = {
  SLIDE_POCKET: "the slide",
  STEP_UP: "the step-up",
};

/**
 * ADR-089 step 7 (P14; the step-up's sizing): each TRAVELLING the slide or the step-up publishes again, with the
 * decision it follows. The slide and the step-up bring a man he has not registered on one tick sooner and publish him
 * TRAVELLING again with his threat's own origin and `rollRef`, so neither says that this publication is no won rep
 * and no beaten late block. The stream says it by the publication's place: right after its decision, on its tick,
 * with no CHECK between them, where the line battle publishes a won rep or a beaten late block before the tick's
 * reads and decision, and a free runner before the snap. The engine's own printout reads it the same way
 * (`debug/renderPlay.ts`). No stream before step 7 has one: a step-up before step 7 publishes no TRAVELLING, and
 * SLIDE_POCKET is new at step 7.
 */
function retimedThreats(events: readonly Ev[]): ReadonlyMap<Ev, Retiming> {
  const out = new Map<Ev, Retiming>();
  let last: { readonly choice: Retiming; readonly tick: number | undefined } | undefined;
  for (const e of events) {
    if (e.type === "QB_DECISION") {
      const choice = e.payload.choice;
      last = choice === "SLIDE_POCKET" || choice === "STEP_UP" ? { choice, tick: e.tick } : undefined;
    } else if (e.type === "CHECK") {
      last = undefined;
    } else if (e.type === "RUSH_THREAT" && e.payload.state === "TRAVELLING" && last !== undefined && e.tick === last.tick) {
      out.set(e, last.choice);
    }
  }
  return out;
}

/** What the timeline reads of ADR-089 step 7 across the play: its CHECKs by label, and the TRAVELLINGs the slide or the step-up published again. */
interface Step7Reads {
  readonly checks: ReadonlyMap<string, CheckPayload>;
  readonly retimed: ReadonlyMap<Ev, Retiming>;
}

/** The timeline's line for a step-7 CHECK at `i` (see above); undefined for any other CHECK. */
function step7Line(file: GameFile, events: readonly Ev[], i: number): string | undefined {
  const e = events[i];
  if (e?.type !== "CHECK") return undefined;
  const p = e.payload;
  const who = (id: string | undefined) => (id === undefined ? "?" : nameOf(file, id));
  const kind: string = p.checkKind;
  const band = p.band;
  const own = (b: string) => sentenceCase(b).toLowerCase();
  if (kind === "pocket_sense") {
    const rusher = who(p.actors[1]);
    const head = p.roll?.rngLabel.endsWith(":return") === true ? `Looks again at ${rusher}, who came round behind him` : `Looks at ${rusher}`;
    return `${head}${band === undefined ? "" : `: ${LOOK_WORDS[band] ?? own(band)}`}`;
  }
  if (kind === "pocket_feel") {
    const miss = Math.abs(p.margin);
    const guess = band === "LONG" ? `${miss}% too long` : band === "SHORT" ? `${miss}% too short` : band === "EXACT" ? "exactly" : band === undefined ? undefined : own(band);
    return `Guesses ${who(p.actors[1])}'s time to reach him${guess === undefined ? "" : `: ${guess}`}`;
  }
  if (kind === "box_feel") {
    if (band === "OUTSIDE") return "Feels he is outside the tackle box (he is inside it)";
    if (band === "INSIDE") return "Feels he is inside the tackle box";
    return `Feels for the tackle box${band === undefined ? "" : `: ${own(band)}`}`;
  }
  if (isDodge(p)) {
    const rusher = who(p.actors[0]);
    const result = band === "QB_DODGES" ? " misses him" : band === "RUSHER_CONNECTS" ? " connects" : band === undefined ? "" : ` (${own(band)})`;
    return `Sidestep: ${rusher}${result}`;
  }
  const pick = pickOf(p);
  if (pick === undefined || p.roll === undefined) return undefined;
  const rest = restOfTick(events, i);
  const answer = pick === "hemmed" ? hemmedWords(rest, p.roll.rngLabel) : answerWords(answerOf(rest), pick);
  return `${PICK_WORDS[pick].line}${answer}`;
}

function timelineText(file: GameFile, e: Ev, late: LateBlocks, caught: ReadonlySet<Ev>, s7: Step7Reads): string | undefined {
  const who = (id: string) => nameOf(file, id);
  const checks = s7.checks;
  switch (e.type) {
    case "POCKET_STATUS":
      return `Pocket: ${e.payload.status.toLowerCase()}`;
    case "RUSH_THREAT": {
      const p = e.payload;
      // A label this viewer has no words for (a newer file's) is shown in its own name, lower-cased.
      const approachWords = p.approach === undefined ? "" : (APPROACH_WORDS[p.approach] ?? sentenceCase(p.approach).toLowerCase());
      const approach = approachWords === "" ? "" : `; ${approachWords}`;
      // ADR-089 step 7: a TRAVELLING the slide or the step-up published again is that decision's doing, and its
      // origin, the threat's own, says nothing about it (`retimedThreats`).
      const retimed = s7.retimed.get(e);
      if (retimed !== undefined) {
        return `${who(p.rusher)} (${p.alignment.toLowerCase()}): comes sooner after ${RETIMING_WORDS[retimed]}, due tick ${p.etaTick}${approachWords === "" ? "" : ` [${approachWords}]`}`;
      }
      // ADR-089 step 3: a pickup or stunt threat whose rusher has a late block naming the same
      // CHECK is that block beaten, on its tick (a free runner's comes at the snap, and has none).
      const toucher = p.state === "TRAVELLING" && p.origin !== "WON_REP" ? late.toucher.get(lateKey(p.rusher, p.rollRef)) : undefined;
      const beaten = toucher === undefined ? "" : `beats ${who(toucher)}'s late block, `;
      // ADR-089 P15: the DELAYED publication after a won SIDESTEP names the `:dodge` CHECK.
      const dodged = p.state === "DELAYED" && isDodge(checks.get(p.rollRef)) ? " by the sidestep" : "";
      return `${who(p.rusher)} (${p.alignment.toLowerCase()}): ${beaten}${p.state.toLowerCase()}${dodged}${p.state === "TRAVELLING" ? `, due tick ${p.etaTick}` : ""} [${sentenceCase(p.origin).toLowerCase()}${approach}]`;
    }
    case "QB_READ":
      return `Reads ${who(e.payload.target)}: sees ${e.payload.perceivedOpenness} open (really ${e.payload.actualOpenness})`;
    case "QB_DECISION":
      // ADR-089 P11: the way he went, in the offense's own frame, when the decision states it.
      return `Decides: ${e.payload.choice.toLowerCase().replace("_", " ")}${e.payload.target === undefined ? "" : ` to ${who(e.payload.target)}`}${e.payload.direction === undefined ? "" : `, ${e.payload.direction.toLowerCase()}`}`;
    case "QB_PURSUIT":
      return `Out of the pocket; pursuit due by tick ${e.payload.deadlineTick}`;
    case "THROW": {
      // ADR-089 P8: when the ball left his hand, on a THROW that states it.
      const released = e.payload.releaseSeconds === undefined ? "" : `; ball out at ${seconds(e.payload.releaseSeconds)}`;
      return `Throws to ${who(e.payload.target)} (${e.payload.throwType.toLowerCase().replace("_", " ")}, ${sentenceCase(e.payload.accuracyTier).toLowerCase()})${released}`;
    }
    case "QB_HIT":
      return hitText(who, e.payload, caught.has(e));
    case "THROWAWAY": {
      // ADR-089 P9: after an escape he is outside the tackle box (P10 says so too).
      if (e.payload.cause === "OUT_OF_POCKET" || e.payload.outsideTackleBox === true) return "Throws it away outside the pocket";
      // ADR-089 step 7: a throwaway the alarm, the contact choice or the hemmed-in pick chose names that pick's CHECK.
      const pick = e.payload.rollRef === undefined ? undefined : pickOf(checks.get(e.payload.rollRef));
      return `Throws it away (${sentenceCase(e.payload.cause).toLowerCase()}${pick === undefined ? "" : `, ${PICK_WORDS[pick].throwaway}`})`;
    }
    case "CATCH_RESOLUTION":
      return `${who(e.payload.receiver)}: ${e.payload.caught ? "caught" : "not caught"} (${e.payload.catchType.toLowerCase()})`;
    case "TIPPED_BALL":
      return `Tipped by ${who(e.payload.deflector)}${e.payload.recoveredBy === undefined ? ", falls incomplete" : `, caught by ${who(e.payload.recoveredBy)}`}`;
    case "RUN_RESOLUTION":
      return `${who(e.payload.carrier)} carries: ${e.payload.yardsBeforeContact} before contact, ${e.payload.yards} in all`;
    case "FOUL": {
      // ADR-093 F2 (ADR-089 P23 for intentional grounding): a foul, flagged or not, where it happened on
      // the offense's scale (below 0 its end zone, above 100 the other), and the CHECK it names.
      const f = e.payload;
      const named = namedCheckWords(checks, f.rollRef);
      const where = f.yardLine < 0 ? "in the offense's end zone" : f.yardLine > 100 ? "in the defense's end zone" : `at ${spot(f.yardLine)}`;
      return `Foul: ${sentenceCase(f.kind)} by ${who(f.player)} ${where}${named === "" ? "" : ` (${named})`}: ${f.flagged ? "flagged" : "no flag"}`;
    }
    case "PENALTY": {
      // ADR-093 F3: the flag, the CHECK it names, and what became of it.
      const named = namedCheckWords(checks, e.payload.rollRef);
      return `Penalty: ${sentenceCase(e.payload.kind)} on ${who(e.payload.player)}${named === "" ? "" : ` (${named})`}: ${flagRuling(e.payload)}`;
    }
    case "PLAY_RESULT":
      return `Result: ${e.payload.yards} yards${e.payload.turnover ? ", turnover" : ""}${e.payload.score === undefined ? "" : `, ${e.payload.score} points`}`;
    default:
      return undefined;
  }
}

/** Every event of one play, in stream order. */
export function eventsOfPlay(file: GameFile, playId: string): Ev[] {
  return file.events.map((e) => e.event).filter((e) => "playId" in e && e.playId === playId);
}

export function buildPlayDetail(file: GameFile, playId: string): PlayDetail {
  const events = eventsOfPlay(file, playId);
  const start = events.find((e) => e.type === "PLAY_START");
  const payload = obj(start?.payload);
  const kind = str(payload?.kind) ?? "UNKNOWN";
  const offense = obj(payload?.offense);
  const defense = obj(payload?.defense);

  const reads: ReadRow[] = [];
  const timeline: TimelineRow[] = [];
  const dice: DiceRow[] = [];
  const late = lateBlocksOf(events);
  const caught = caughtEscapeHitsOf(events);
  const checks = checksByLabel(events);
  const s7: Step7Reads = { checks, retimed: retimedThreats(events) };
  let tick = "snap";
  // The engine restates the pocket every tick; the timeline shows it only when it changes.
  let pocket: string | undefined;

  for (const [i, e] of events.entries()) {
    if (e.type === "TICK") {
      tick = String(e.payload.tick);
      continue;
    }
    if (e.type === "PRESNAP_READ") {
      const p = e.payload;
      reads.push({
        who: nameOf(file, p.actor),
        read: READ_WORDS[p.kind] ?? sentenceCase(p.kind),
        roll: `${sayRoll(p.roll)} vs ${p.target}`,
        modifiers: sayModifiers(p.roll),
        result: sentenceCase(p.band ?? p.tier),
      });
      continue;
    }
    if (e.type === "CHECK") {
      const p = e.payload;
      // ADR-089 P3: only a `pass_rush_tick` may lack a roll (shape S's tick, which draws no die);
      // any other kind without one is shown as a missing roll. The viewer renders what it meets.
      const checkKind: string = p.checkKind;
      const missing = checkKind === "pass_rush_tick" ? "no die" : "missing roll";
      dice.push({
        kind: diceKind(p, late, checks),
        who: p.actors.map((a) => nameOf(file, a)).join(" vs "),
        roll: p.roll === undefined ? missing : sayRoll(p.roll),
        // An opposed roll with no modifiers (a tick's bare d100s) adds nothing to the hover.
        modifiers: [p.roll === undefined ? "" : sayModifiers(p.roll), p.opposedRoll === undefined || p.opposedRoll.modifiers.length === 0 ? "" : `against: ${sayModifiers(p.opposedRoll)}`].filter((m) => m !== "").join("; "),
        against: p.opposedRoll !== undefined ? `vs ${sayRoll(p.opposedRoll)}` : p.target !== undefined ? `needs ${p.target}` : "",
        margin: p.margin,
        // ADR-089 P22: a `pocket_feel` CHECK's tier carries no meaning; its band decides.
        tier: checkKind === "pocket_feel" ? "" : sentenceCase(p.tier),
        band: p.band === undefined ? "" : sentenceCase(p.band),
      });
      // ADR-089 step 7: a look, a guess, the feel for the box, the dodge and a pick each have a line too.
      const line = step7Line(file, events, i);
      if (line !== undefined) timeline.push({ tick, text: line });
      continue;
    }
    if (e.type === "POCKET_STATUS") {
      if (e.payload.status === pocket) continue;
      pocket = e.payload.status;
    }
    const text = timelineText(file, e, late, caught, s7);
    if (text !== undefined) timeline.push({ tick, text });
  }

  const snap = readSnapPicture(file, payload?.snap);
  return {
    ...(snap === undefined ? {} : { snap }),
    offense: offenseFacts(file, kind, offense),
    defense: defenseFacts(file, defense),
    disguise: disguiseRows(file, defense),
    reads,
    timeline,
    dice,
  };
}
