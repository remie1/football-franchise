/**
 * THE PLAY LOG — every snap and kick of a saved game, drive by drive, in plain words.
 *
 * A renderer over the stream (Iron Rule 3), like the engine's own debug printout: it reads what
 * the events say and words it. Where the stream has no event for a fact, the reading below is
 * the same one the engine's stat counter makes (`packages/engine/src/stats/statline.ts`), so
 * the log and the box score never disagree about what happened:
 *
 *  - a SACK is a dropback with no throw, no throwaway and no carry that lost ground, or (ADR-089
 *    step 6) a SCRAMBLE carry at or below 0 yards on a play whose `PLAY_START.scoring` says
 *    `failedScramble: "SACK"`, read after the THROW and THROWAWAY branches and before the scramble
 *    and sack branches (no play has both a scramble carry and a throw or a throwaway, so it reads
 *    each play as the statline does, which applies the rule before every branch); its sacker is the
 *    defender in the last tackle contest the carrier lost, and a game without the marker reads a
 *    scramble as it always did;
 *  - the sacker is the rusher of the play's `QB_HIT` of phase SACK when it has one (ADR-089 P7, the
 *    man its `arrival_contest` credits), else the last rusher the stream published as ARRIVED (a
 *    coverage sack has none);
 *  - a quarterback hit (ADR-089 P7) is worded from its `QB_HIT`: hit as he threw (THROWING), a
 *    rusher shed (SHED), a rusher who got to him (ARRIVAL, when that rusher has no other hit);
 *  - the moment the ball left his hand is THROW's `releaseSeconds` (ADR-089 P8), when it has one;
 *  - a throwaway after an escape (ADR-089 P9, cause OUT_OF_POCKET) is worded as thrown away outside
 *    the pocket;
 *  - an INTERCEPTION is a pass play that ended in a turnover; the man who made it is the defender
 *    in the contested catch banded INTERCEPTION, or whoever came up with a tipped ball;
 *  - from ADR-089 step 7: the slide (P14) is worded from its SLIDE_POCKET decision, with its
 *    direction when it has one; the sidestep (P15) from its dodge, the `arrival_contest` CHECK on its
 *    own `:dodge` label, whose first actor is the rusher (QB_DODGES: he made the rusher miss;
 *    RUSHER_CONNECTS: he tried to sidestep him); a throwaway the hemmed-in pick chose (P24, its
 *    `rollRef` naming that pick's `pocket_movement` CHECK) is thrown away hemmed in; and the grounding
 *    flag (P23) is worded as every flag is, its ruling from its own fields (`flagRuling`: its yards,
 *    the spot, half the distance, the down). A foul the officials did not flag, the offended team's
 *    PENALTY_OPTION and the hemmed-in pick's other options (DRILL, LANE, FORCE) are not worded; the
 *    looks, his guesses, his feel for the box, each pick's own roll and the officials' look are the
 *    play detail's (`playDetail.ts`).
 *
 * Built to outlive the front work: an event kind it does not know is skipped, and anything it
 * reads off PLAY_START (which contracts type as `unknown`) is read defensively.
 */
import type { MatchEvent, PocketStatus } from "@ff/contracts";
import { nameOf, teamName, type GameFile } from "./gameFile.js";
import { clock, downAndDistance, flagRuling, gain, gapWords, kickSpot, quarter, seconds, sentenceCase, spot } from "./words.js";

export type LineTag = "score" | "turnover" | "sack" | "pressure" | "penalty" | "big";

export interface LogLine {
  /** The play's id, when the line is a snap or a kick (the play-detail view will key on it). */
  readonly playId?: string;
  /** "Q1 14:53". Absent on kicks, which the stream does not clock. */
  readonly when?: string;
  /** "3rd & 7 at opp 32". Snaps only. */
  readonly situation?: string;
  /** What happened, as a sentence. */
  readonly text: string;
  /** The two calls, when the snap carries them: "Spot Option vs Cover 1 (Smoke)". */
  readonly calls?: string;
  readonly tags: readonly LineTag[];
  /**
   * Who the line charged with a sack, by id: the quarterback the snap names (when it names one),
   * the man the log credits (none for a coverage sack or a blocked catcher with no contact) and the
   * yards. Present on a sack line only. The text says it in names; this is the same fact in ids.
   */
  readonly sack?: { readonly passer: string | undefined; readonly sacker: string | undefined; readonly yards: number };
  /** The man the line charged with a rush (a run, or a scramble that stayed a run) and its yards, by id. */
  readonly carry?: { readonly carrier: string; readonly yards: number };
}

export interface LoggedDrive {
  readonly number: number;
  readonly offense: string;
  readonly offenseName: string;
  /** "Drive 3 · City 01 Team 01 · from own 30 after a kickoff". */
  readonly heading: string;
  /** "3 plays, 70 yards, 1:19 · Touchdown". Absent if the stream never closed the drive. */
  readonly summary?: string;
  readonly lines: readonly LogLine[];
}

export interface PlayLog {
  /** Before the first drive: the coin toss and the opening kickoff. */
  readonly opening: readonly LogLine[];
  readonly drives: readonly LoggedDrive[];
}

// --- PLAY_START is `unknown` in contracts; read it defensively -----------------------------

interface SnapView {
  readonly kind: string;
  readonly down: number | undefined;
  readonly distance: number | undefined;
  readonly ballOn: number | undefined;
  readonly clockSeconds: number | undefined;
  readonly offenseCall: string | undefined;
  readonly defenseCall: string | undefined;
  readonly defenseTags: readonly string[];
  readonly quarterback: string | undefined;
  /** ADR-089 step 6: `PLAY_START.scoring.failedScramble` is "SACK" (absent on every earlier game). */
  readonly failedScrambleSack: boolean;
}

function field(value: unknown, key: string): unknown {
  return typeof value === "object" && value !== null ? (value as Record<string, unknown>)[key] : undefined;
}
const num = (v: unknown): number | undefined => (typeof v === "number" ? v : undefined);
const str = (v: unknown): string | undefined => (typeof v === "string" ? v : undefined);

export function readSnap(payload: unknown): SnapView {
  const situation = field(payload, "situation");
  const offense = field(payload, "offense");
  const defense = field(payload, "defense");
  const tags = field(defense, "tags");
  return {
    kind: str(field(payload, "kind")) ?? "UNKNOWN",
    down: num(field(situation, "down")),
    distance: num(field(situation, "distance")),
    ballOn: num(field(situation, "ballOn")),
    clockSeconds: num(field(situation, "clockSeconds")),
    offenseCall: str(field(offense, "call")),
    defenseCall: str(field(defense, "call")),
    defenseTags: Array.isArray(tags) ? tags.map((t) => str(field(t, "name"))).filter((t): t is string => t !== undefined) : [],
    quarterback: str(field(offense, "quarterback")),
    failedScrambleSack: str(field(field(payload, "scoring"), "failedScramble")) === "SACK",
  };
}

// --- one snap ---------------------------------------------------------------------------------

type Ev = MatchEvent;
type Of<T extends Ev["type"]> = Extract<Ev, { type: T }>;

const POCKET_ORDER: readonly PocketStatus[] = ["CLEAN", "PRESSURE", "COLLAPSING", "IMMEDIATE"];
const POCKET_WORDS: Readonly<Record<PocketStatus, string | undefined>> = {
  CLEAN: undefined,
  PRESSURE: "under pressure",
  COLLAPSING: "pocket collapsing",
  IMMEDIATE: "immediate pressure",
};

/** Yards at or past which a snap is flagged as a big play. Display only. */
export const BIG_PLAY_YARDS = 20;

/** The checks whose loser is tackled, as the engine's stat counter reads them (`statline.ts`, ADR-010). */
const TACKLE_KINDS: ReadonlySet<string> = new Set(["tackle", "yac_tackle", "break_tackle"]);

function first<T extends Ev["type"]>(events: readonly Ev[], type: T): Of<T> | undefined {
  return events.find((e): e is Of<T> => e.type === type);
}
function all<T extends Ev["type"]>(events: readonly Ev[], type: T): Of<T>[] {
  return events.filter((e): e is Of<T> => e.type === type);
}

/**
 * ADR-089 P7: a play's quarterback hits in words, in stream order. The SACK is the line's own
 * sentence; an ARRIVAL is worded only for a rusher with no other hit on the play who is not the
 * sacker. A phase this viewer has no words for (a newer file's) is shown in its own name,
 * lower-cased.
 */
function hitWords(hits: readonly Of<"QB_HIT">[], who: (id: string) => string, sacker: string | undefined): string[] {
  const words: string[] = [];
  for (const h of hits) {
    const p = h.payload;
    const phase: string = p.phase;
    if (phase === "SACK") continue;
    if (phase === "ARRIVAL") {
      if (p.rusher === sacker || hits.some((o) => o !== h && o.payload.rusher === p.rusher)) continue;
      words.push(`${who(p.rusher)} got to him`);
    } else if (phase === "THROWING") words.push(`hit as he threw by ${who(p.rusher)}`);
    else if (phase === "SHED") words.push(`shed ${who(p.rusher)}`);
    else words.push(`${who(p.rusher)}: ${sentenceCase(phase).toLowerCase()}`);
  }
  return words;
}

/**
 * ADR-089 step 7: what he did in the pocket, in stream order: a slide (SLIDE_POCKET, P14), with its
 * direction when the decision has one, and a sidestep (P15), told by its dodge, the
 * `arrival_contest` CHECK on its own `:dodge` label, whose first actor is the rusher: QB_DODGES made
 * the rusher miss, RUSHER_CONNECTS was a sidestep tried. A band this viewer has no words for (a
 * newer file's) is shown in its own name, lower-cased.
 */
function pocketMoves(events: readonly Ev[], who: (id: string) => string): string[] {
  const words: string[] = [];
  for (const e of events) {
    if (e.type === "QB_DECISION" && e.payload.choice === "SLIDE_POCKET") {
      const direction = e.payload.direction;
      words.push(`slid the pocket${direction === undefined ? "" : ` ${direction.toLowerCase()}`}`);
      continue;
    }
    if (e.type !== "CHECK") continue;
    const kind: string = e.payload.checkKind;
    const rusher = e.payload.actors[0];
    if (kind !== "arrival_contest" || e.payload.roll?.rngLabel.endsWith(":dodge") !== true || rusher === undefined) continue;
    const band = e.payload.band;
    if (band === "QB_DODGES") words.push(`made ${who(rusher)} miss`);
    else words.push(`tried to sidestep ${who(rusher)}${band === undefined || band === "RUSHER_CONNECTS" ? "" : ` (${sentenceCase(band).toLowerCase()})`}`);
  }
  return words;
}

/** ADR-089 step 7 (P24): the label is the hemmed-in pick's, a `pocket_movement` CHECK of the play on `:hemmed`. */
function isHemmedPick(events: readonly Ev[], label: string | undefined): boolean {
  if (label?.endsWith(":hemmed") !== true) return false;
  return events.some((e) => e.type === "CHECK" && e.payload.roll?.rngLabel === label && (e.payload.checkKind as string) === "pocket_movement");
}

interface Described {
  text: string;
  tags: LineTag[];
  sack?: NonNullable<LogLine["sack"]>;
  carry?: NonNullable<LogLine["carry"]>;
}

function describeSnap(file: GameFile, snap: SnapView, events: readonly Ev[]): Described {
  const who = (id: string) => nameOf(file, id);
  const result = first(events, "PLAY_RESULT");
  const yards = result?.payload.yards ?? 0;
  const turnover = result?.payload.turnover ?? false;
  const scored = result?.payload.score !== undefined;
  const tags: LineTag[] = [];
  const parts: string[] = [];

  const run = first(events, "RUN_RESOLUTION");
  const throwEvent = first(events, "THROW");
  const throwaway = first(events, "THROWAWAY");
  const passer = snap.quarterback === undefined ? "The quarterback" : who(snap.quarterback);
  let sack: Described["sack"];
  let carry: Described["carry"];

  if (snap.kind === "PASS_PLAY_V1") {
    let sacker: string | undefined;
    if (throwEvent !== undefined) {
      const target = throwEvent.payload.target;
      const tip = first(events, "TIPPED_BALL");
      const caught = all(events, "CATCH_RESOLUTION").find((c) => c.payload.caught);
      if (turnover) {
        const contested = all(events, "CHECK").find((c) => c.payload.checkKind === "contested_catch" && c.payload.band === "INTERCEPTION");
        const thief = contested?.payload.actors[1] ?? tip?.payload.recoveredBy;
        parts.push(`${passer} intercepted${thief === undefined ? "" : ` by ${who(thief)}`}, intended for ${who(target)}`);
      } else if (caught !== undefined || (tip?.payload.recoveredBy !== undefined && file.players[tip.payload.recoveredBy]?.team === file.players[target]?.team)) {
        const receiver = caught?.payload.receiver ?? tip!.payload.recoveredBy!;
        parts.push(`${passer} complete to ${who(receiver)} ${gain(yards)}`);
      } else {
        const dropped = all(events, "CHECK").some((c) => c.payload.checkKind === "catch" && c.payload.band?.startsWith("DROPPED") === true);
        parts.push(`${passer} incomplete, intended for ${who(target)}${dropped ? " (dropped)" : tip !== undefined ? " (tipped)" : ""}`);
      }
    } else if (throwaway !== undefined) {
      const cause: string = throwaway.payload.cause;
      // ADR-089 P9: a throwaway after an escape is thrown away outside the pocket. ADR-089 step 7
      // (P24): one the hemmed-in pick chose names that pick by its `rollRef`.
      const hemmed = cause === "POCKET_DURESS" && isHemmedPick(events, throwaway.payload.rollRef);
      parts.push(
        `${passer} throws it away${cause === "CLOCK_EXPIRED" ? " (nobody open)" : cause === "OUT_OF_POCKET" ? " outside the pocket" : hemmed ? " hemmed in" : ""}`,
      );
    } else if (run !== undefined && snap.failedScrambleSack && run.payload.carryType === "SCRAMBLE" && run.payload.yards <= 0) {
      // ADR-089 step 6 (plan 2.12): the marker, carry type SCRAMBLE, yards at or below 0: a sack by
      // the run's tackler (the defender in the last tackle contest the carrier lost; none if none).
      const tackle = all(events, "CHECK").filter((c) => TACKLE_KINDS.has(c.payload.checkKind) && c.payload.margin < 0 && c.payload.actors[1] !== undefined);
      sacker = tackle.at(-1)?.payload.actors[1];
      parts.push(`${passer} sacked${sacker === undefined ? "" : ` by ${who(sacker)}`} ${gain(yards)}`);
      tags.push("sack");
      sack = { passer: snap.quarterback, sacker, yards };
    } else if (run !== undefined) {
      parts.push(`${who(run.payload.carrier)} scrambles ${gain(yards)}`);
      carry = { carrier: String(run.payload.carrier), yards };
    } else if (yards < 0) {
      // ADR-089 P7: the SACK hit names the man its arrival_contest credits, as the box score does.
      const sackHit = all(events, "QB_HIT").find((h) => h.payload.phase === "SACK");
      sacker = sackHit?.payload.rusher ?? all(events, "RUSH_THREAT").filter((t) => t.payload.state === "ARRIVED").at(-1)?.payload.rusher;
      parts.push(`${passer} sacked${sacker === undefined ? "" : ` by ${who(sacker)}`} ${gain(yards)}`);
      tags.push("sack");
      sack = { passer: snap.quarterback, sacker, yards };
    } else {
      parts.push(`Pass play ${gain(yards)}`);
    }
    // ADR-089 P8: when the ball left his hand, on a THROW that states it.
    const released = throwEvent?.payload.releaseSeconds;
    if (released !== undefined) parts[0] += `, ball out at ${seconds(released)}`;
    // ADR-089 step 7: the slide and the sidestep, before the hits.
    const moves = pocketMoves(events, who);
    if (moves.length > 0) parts[0] += `, ${moves.join(", ")}`;
    const hits = hitWords(all(events, "QB_HIT"), who, sacker);
    if (hits.length > 0) parts[0] += `, ${hits.join(", ")}`;
    const worst = all(events, "POCKET_STATUS").reduce<PocketStatus>(
      (w, p) => (POCKET_ORDER.indexOf(p.payload.status) > POCKET_ORDER.indexOf(w) ? p.payload.status : w),
      "CLEAN",
    );
    const pressure = POCKET_WORDS[worst];
    if (pressure !== undefined && !tags.includes("sack")) {
      parts[0] += `, ${pressure}`;
      tags.push("pressure");
    }
  } else if (run !== undefined) {
    const gap = run.payload.gap === undefined ? "" : ` ${gapWords(run.payload.gap)}`;
    parts.push(`${who(run.payload.carrier)} runs${gap} ${gain(yards)}${turnover ? ", fumbles, lost" : ""}`);
    carry = { carrier: String(run.payload.carrier), yards };
  } else {
    parts.push(`${sentenceCase(snap.kind)} ${gain(yards)}`);
  }

  for (const p of all(events, "PENALTY")) {
    const flag = p.payload;
    // ADR-093 F3, ADR-089 P23: the ruling from the flag's own fields (`flagRuling`); an outcome, a
    // spot or a down this viewer has no words for (a newer file's) is shown in its own name.
    parts.push(`Penalty on ${who(flag.player)}: ${sentenceCase(flag.kind)}, ${flagRuling(flag)}`);
    if (!tags.includes("penalty")) tags.push("penalty");
  }
  if (scored) {
    parts.push("Touchdown!");
    tags.push("score");
  }
  if (turnover) tags.push("turnover");
  if (yards >= BIG_PLAY_YARDS) tags.push("big");
  return {
    text: parts.join(". ") + (scored ? "" : "."),
    tags,
    ...(sack === undefined ? {} : { sack }),
    ...(carry === undefined ? {} : { carry }),
  };
}

function describeKick(file: GameFile, e: Of<"KICKOFF"> | Of<"PUNT"> | Of<"PLACEKICK">): { text: string; tags: LineTag[] } {
  const who = (id: string) => nameOf(file, id);
  switch (e.type) {
    case "KICKOFF": {
      const p = e.payload;
      if (p.touchback) return { text: `${who(p.kicker)} kicks off. Touchback.`, tags: [] };
      const ret = p.returner === undefined ? "" : `, ${who(p.returner)} returns ${p.returnYards} yards`;
      return { text: `${who(p.kicker)} kicks off${ret} to ${kickSpot(p.resultYardLine)}.`, tags: [] };
    }
    case "PUNT": {
      const p = e.payload;
      const head = `${who(p.punter)} punts ${p.grossYards} yards`;
      if (p.touchback) return { text: `${head}. Touchback.`, tags: [] };
      if (p.downed) return { text: `${head}, downed at ${kickSpot(p.resultYardLine)}.`, tags: [] };
      const ret = p.returner === undefined ? "" : `, ${who(p.returner)} returns ${p.returnYards} yards`;
      return { text: `${head}${ret} to ${kickSpot(p.resultYardLine)}.`, tags: [] };
    }
    case "PLACEKICK": {
      const p = e.payload;
      if (p.kind === "EXTRA_POINT") return { text: `${who(p.kicker)}'s extra point is ${p.made ? "good" : "no good"}.`, tags: p.made ? ["score"] : [] };
      return {
        text: `${who(p.kicker)}'s ${p.distanceYards}-yard field goal is ${p.made ? "good" : "no good"}.`,
        tags: p.made ? ["score"] : [],
      };
    }
  }
}

// --- the whole game ---------------------------------------------------------------------------

const CAUSE_WORDS: Readonly<Record<string, string>> = {
  OPENING_KICKOFF: "the opening kickoff",
  SECOND_HALF_KICKOFF: "the second-half kickoff",
  OVERTIME_KICKOFF: "the overtime kickoff",
  KICKOFF_AFTER_SCORE: "a kickoff",
  FREE_KICK_AFTER_SAFETY: "a free kick",
  PUNT: "a punt",
  INTERCEPTION: "an interception",
  DOWNS: "a turnover on downs",
  MISSED_FIELD_GOAL: "a missed field goal",
  END_OF_PERIOD: "the end of the period",
};

interface DriveDraft {
  number: number;
  offense: string;
  heading: string;
  summary?: string;
  lines: LogLine[];
}

export function buildPlayLog(file: GameFile): PlayLog {
  const opening: LogLine[] = [];
  const drives: DriveDraft[] = [];
  /** Lines that belong to the next drive's lead-in: a kickoff comes before its drive starts. */
  let leadIn: LogLine[] = [];
  let inDrive = false;
  let period = 1;

  const push = (line: LogLine, beforeNextDrive = false) => {
    if (beforeNextDrive && !inDrive) leadIn.push(line);
    else if (drives.length === 0) opening.push(line);
    else drives[drives.length - 1]!.lines.push(line);
  };

  // A snap's events, gathered until its PLAY_RESULT closes it.
  let snap: { playId: string; view: SnapView; events: Ev[] } | null = null;

  for (const { event } of file.events) {
    if (snap !== null && "playId" in event && event.playId === snap.playId) {
      snap.events.push(event);
      if (event.type === "PLAY_RESULT") {
        const { text, tags, sack, carry } = describeSnap(file, snap.view, snap.events);
        const v = snap.view;
        const calls =
          v.offenseCall === undefined
            ? undefined
            : `${v.offenseCall}${v.defenseCall === undefined ? "" : ` vs ${v.defenseCall}`}${v.defenseTags.length === 0 ? "" : ` (${v.defenseTags.join(", ")})`}`;
        push({
          playId: snap.playId,
          ...(v.clockSeconds === undefined ? {} : { when: `${quarter(period)} ${clock(v.clockSeconds)}` }),
          ...(v.down === undefined || v.distance === undefined || v.ballOn === undefined
            ? {}
            : { situation: downAndDistance(v.down, v.distance, v.ballOn) }),
          text,
          ...(calls === undefined ? {} : { calls }),
          tags,
          ...(sack === undefined ? {} : { sack }),
          ...(carry === undefined ? {} : { carry }),
        });
        snap = null;
      }
      continue;
    }

    switch (event.type) {
      case "PLAY_START":
        snap = { playId: event.playId, view: readSnap(event.payload), events: [event] };
        break;
      case "COIN_TOSS":
        opening.push({
          text: `${teamName(file, event.payload.winner)} win the toss and ${event.payload.choice === "RECEIVE" ? "will receive" : "defer"}.`,
          tags: [],
        });
        break;
      case "PERIOD_START":
        period = event.payload.period;
        break;
      case "KICKOFF":
        push({ playId: event.playId, ...describeKick(file, event) }, true);
        break;
      case "PUNT":
      case "PLACEKICK":
        push({ playId: event.playId, ...describeKick(file, event) });
        break;
      case "COACH_DECISION":
        if (event.payload.kind === "FOURTH_DOWN" && event.payload.choice === "GO_FOR_IT") push({ text: "Going for it on fourth down.", tags: [] });
        break;
      case "DRIVE_START": {
        const p = event.payload;
        drives.push({
          number: p.driveNumber,
          offense: String(p.offense),
          heading: `${teamName(file, p.offense)} ball at the ${spot(p.startYardLine)}, ${quarter(p.period)} ${clock(p.clockSeconds)}, after ${CAUSE_WORDS[p.cause] ?? sentenceCase(p.cause)}`,
          lines: leadIn,
        });
        leadIn = [];
        inDrive = true;
        break;
      }
      case "DRIVE_END": {
        const p = event.payload;
        const drive = drives[drives.length - 1];
        if (drive !== undefined) {
          drive.summary = `${p.plays} ${p.plays === 1 ? "play" : "plays"}, ${p.yards} yards, ${clock(p.elapsedSeconds)} · ${sentenceCase(p.result)}`;
        }
        inDrive = false;
        break;
      }
      default:
        break;
    }
  }

  // A kickoff with no drive after it (the game ended) stays where it was kicked, not lost.
  if (drives.length > 0) drives[drives.length - 1]!.lines.push(...leadIn);
  return {
    opening: [...opening, ...(drives.length === 0 ? leadIn : [])],
    drives: drives.map((d) => ({
      number: d.number,
      offense: d.offense,
      offenseName: teamName(file, d.offense),
      heading: d.heading,
      ...(d.summary === undefined ? {} : { summary: d.summary }),
      lines: d.lines,
    })),
  };
}
