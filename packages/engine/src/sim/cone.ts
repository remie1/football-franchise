/**
 * ADR-089 distance build, piece C: the quarterback's vision cone (plan 2, "C. The vision cone"; the
 * owner's answers, ADR-089 Appendix M.7). Pure functions, no die and no event of their own: a look's
 * d100 gets one more named flat modifier, "cone (look)", worth minus the penalty, when the man the
 * look is at is outside the cone (`sim/sight.ts`'s `drawLook`).
 *
 * WHERE HIS EYES ARE (the one rule, deterministic). The receiver he is on in the progression: the
 * one at `readOrder[readPointer % readOrder.length]` at the moment the look is drawn. The tick runs
 * (`sim/passPlay.ts`): the snap looks (t0.0), then each tick's top-of-tick looks, then the line
 * battle's beat looks, and only after them the tick's progression read, which takes the receiver at
 * the pointer and moves the pointer on. So a look reads the pointer as the last tick's reads left it:
 * at the snap, and until his first read, `readOrder[0]` (the pointer starts at 0); after a read, the
 * receiver his next read will be on (the same one `progressionStep` is "ON" in its comment there),
 * and a clean-pocket restart that resets the pointer puts his eyes back on `readOrder[0]`. A
 * `:return` look (BEHIND) is never penalized and so never reads his eyes. A play with no read order
 * (every route dropped), or a receiver with no spot in the snap picture, has no read, and so no
 * penalty (nothing is invented).
 *
 * THE READ'S SIDE from that receiver's snap spot (`calls.snap.offense`, frozen at the snap): MIDDLE
 * when |x - ballX| is at most `middleHalfWidthYards`, else LEFT (x below the ball) or RIGHT (above).
 *
 * WHO IS OUTSIDE THE CONE: only a SIDE look at an EDGE man (by the declared alignment and the look's
 * from-class; never a position label). Full penalty when his side is not a LEFT or RIGHT read's side. His
 * side is the threat's `side` when it carries one (a looper's is his partner's), else where he lined up at
 * the snap (`sideOfSpot`, the cone doc's own basis: where every man stood; a man on the ball's x has none); on a MIDDLE read, `Math.round(p / 2)` on each edge.
 * INTERIOR men, FRONT looks and BEHIND looks get none; a man with no side from either source is inside (counted,
 * `ConeTally`, so a test can say how often it happens).
 *
 * THE PENALTY: `max(0, round(base - perPoint x pocketFeel))`, rounding half away from zero. `free` is
 * read for a man not blocked; `blocked` once blocked men get looks (a later piece; read nowhere yet).
 */
import type { PlayerId, PlayerSnapSpot, SnapPicture } from "@ff/contracts";
import type { ConeLine, ConeTunables } from "../tunables.js";
import type { RunSide, RushAlignment } from "../types.js";

/** Which side of the field his eyes are on. */
export type ConeRead = "LEFT" | "RIGHT" | "MIDDLE";

/** Rounds half away from zero (Math.round rounds half up, which differs for negatives). */
function roundHalfAwayFromZero(x: number): number {
  return x < 0 ? -Math.round(-x) : Math.round(x);
}

/** One straight line of the cone's penalty at his pocketFeel: `max(0, round(base - perPoint x pocketFeel))`. */
export function conePenalty(line: ConeLine, pocketFeel: number): number {
  return Math.max(0, roundHalfAwayFromZero(line.base - line.perPoint * pocketFeel));
}

/** A man's penalty when he is outside the cone: the whole of it, or half on a MIDDLE read. */
export function coneShare(read: ConeRead, p: number): number {
  return read === "MIDDLE" ? Math.round(p / 2) : p;
}

/**
 * The side a rusher lined up on, from his snap x and the ball's (negative is the offense's left, so LEFT):
 * `undefined` on the ball's own x, where he has no side and is inside. A spot is where he stood, not a
 * position label.
 */
export function sideOfSpot(x: number, ballX: number): RunSide | undefined {
  const across = x - ballX;
  return across < 0 ? "LEFT" : across > 0 ? "RIGHT" : undefined;
}

/** The read's side from the receiver's snap x and the ball's x (negative is the offense's left). */
export function readSideOf(tunables: ConeTunables, x: number, ballX: number): ConeRead {
  const across = x - ballX;
  if (Math.abs(across) <= tunables.middleHalfWidthYards) return "MIDDLE";
  return across < 0 ? "LEFT" : "RIGHT";
}

/** The read from the snap picture for the receiver he is on, `undefined` when he has no spot there. */
export function readOfReceiver(tunables: ConeTunables, snap: SnapPicture, receiver: PlayerId | undefined): ConeRead | undefined {
  if (receiver === undefined) return undefined;
  const spot: PlayerSnapSpot | undefined = snap.offense.find((s) => String(s.player) === String(receiver));
  return spot === undefined ? undefined : readSideOf(tunables, spot.x, snap.ballX);
}

/** What a look at one man reads from the cone. */
export interface ConeFacts {
  /** The look's from-class, `FRONT`, `SIDE` or `BEHIND`. */
  readonly from: "FRONT" | "SIDE" | "BEHIND";
  readonly alignment: RushAlignment;
  /** His threat's side; `undefined` where the card states none (and a looper's partner has none). */
  readonly side: RunSide | undefined;
}

/** How a look stood against the cone: the penalty it carries, and whether an EDGE SIDE man had no side. */
export interface ConeOutcome {
  readonly penalty: number;
  /** An EDGE man looked at from the SIDE whose threat carries no side (and who got none for it). */
  readonly sideless: boolean;
}

/**
 * The penalty one look carries. `p` is the full penalty for this man (`conePenalty` of the line that
 * applies); `read` is where his eyes are (`undefined` when there is no read: no penalty).
 */
export function coneOutcome(read: ConeRead | undefined, facts: ConeFacts, p: number): ConeOutcome {
  const none: ConeOutcome = { penalty: 0, sideless: false };
  if (read === undefined || facts.from !== "SIDE" || facts.alignment !== "EDGE") return none;
  if (facts.side === undefined) return { penalty: 0, sideless: true };
  if (read === "MIDDLE") return { penalty: coneShare(read, p), sideless: false };
  return { penalty: facts.side === read ? 0 : p, sideless: false };
}

/** How often each case came up on a book's looks (a test reads it; nothing in play does). */
export interface ConeTally {
  /** Looks drawn with the cone on. */
  looks: number;
  /** Looks that carried the modifier. */
  penalized: number;
  /** EDGE SIDE looks at a man whose threat carried no side. */
  sideless: number;
}
