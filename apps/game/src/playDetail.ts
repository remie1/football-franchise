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
 * with the dice, its second-arrival die so marked.
 */
import type { MatchEvent, RollDetail } from "@ff/contracts";
import { nameOf, type GameFile } from "./gameFile.js";
import { readSnapPicture, type SnapDiagram } from "./snapPicture.js";
import { gapWords, seconds, sentenceCase } from "./words.js";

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

function timelineText(file: GameFile, e: Ev, late: LateBlocks, caught: ReadonlySet<Ev>): string | undefined {
  const who = (id: string) => nameOf(file, id);
  switch (e.type) {
    case "POCKET_STATUS":
      return `Pocket: ${e.payload.status.toLowerCase()}`;
    case "RUSH_THREAT": {
      const p = e.payload;
      // A label this viewer has no words for (a newer file's) is shown in its own name, lower-cased.
      const approach = p.approach === undefined ? "" : `; ${APPROACH_WORDS[p.approach] ?? sentenceCase(p.approach).toLowerCase()}`;
      // ADR-089 step 3: a pickup or stunt threat whose rusher has a late block naming the same
      // CHECK is that block beaten, on its tick (a free runner's comes at the snap, and has none).
      const toucher = p.state === "TRAVELLING" && p.origin !== "WON_REP" ? late.toucher.get(lateKey(p.rusher, p.rollRef)) : undefined;
      const beaten = toucher === undefined ? "" : `beats ${who(toucher)}'s late block, `;
      return `${who(p.rusher)} (${p.alignment.toLowerCase()}): ${beaten}${p.state.toLowerCase()}${p.state === "TRAVELLING" ? `, due tick ${p.etaTick}` : ""} [${sentenceCase(p.origin).toLowerCase()}${approach}]`;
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
    case "THROWAWAY":
      // ADR-089 P9: after an escape he is outside the tackle box (P10 says so too).
      return e.payload.cause === "OUT_OF_POCKET" || e.payload.outsideTackleBox === true
        ? "Throws it away outside the pocket"
        : `Throws it away (${sentenceCase(e.payload.cause).toLowerCase()})`;
    case "CATCH_RESOLUTION":
      return `${who(e.payload.receiver)}: ${e.payload.caught ? "caught" : "not caught"} (${e.payload.catchType.toLowerCase()})`;
    case "TIPPED_BALL":
      return `Tipped by ${who(e.payload.deflector)}${e.payload.recoveredBy === undefined ? ", falls incomplete" : `, caught by ${who(e.payload.recoveredBy)}`}`;
    case "RUN_RESOLUTION":
      return `${who(e.payload.carrier)} carries: ${e.payload.yardsBeforeContact} before contact, ${e.payload.yards} in all`;
    case "PENALTY":
      return `Penalty: ${sentenceCase(e.payload.kind)} on ${who(e.payload.player)}`;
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
  let tick = "snap";
  // The engine restates the pocket every tick; the timeline shows it only when it changes.
  let pocket: string | undefined;

  for (const e of events) {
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
        // ADR-089 step 3: a late block's beat and ticks keep their kind and are marked as its.
        // ADR-089 P6: the second-arrival die of an arrival_contest is marked as such.
        kind: `${checkKind === "scramble_drill" ? "Scramble drill rep" : sentenceCase(p.checkKind)}${isLateBlockCheck(late, p) ? " (late block)" : isSecondArrival(p) ? " (second arrival)" : ""}`,
        who: p.actors.map((a) => nameOf(file, a)).join(" vs "),
        roll: p.roll === undefined ? missing : sayRoll(p.roll),
        // An opposed roll with no modifiers (a tick's bare d100s) adds nothing to the hover.
        modifiers: [p.roll === undefined ? "" : sayModifiers(p.roll), p.opposedRoll === undefined || p.opposedRoll.modifiers.length === 0 ? "" : `against: ${sayModifiers(p.opposedRoll)}`].filter((m) => m !== "").join("; "),
        against: p.opposedRoll !== undefined ? `vs ${sayRoll(p.opposedRoll)}` : p.target !== undefined ? `needs ${p.target}` : "",
        margin: p.margin,
        tier: sentenceCase(p.tier),
        band: p.band === undefined ? "" : sentenceCase(p.band),
      });
      continue;
    }
    if (e.type === "POCKET_STATUS") {
      if (e.payload.status === pocket) continue;
      pocket = e.payload.status;
    }
    const text = timelineText(file, e, late, caught);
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
