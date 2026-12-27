/**
 * A contract book read by player or by team (ADR-085): where each one's deals sit, in the book's order.
 *
 * The book keeps every deal ever signed, about 3,400 more a season with the practice squads, and the
 * calendar's steps look a man's deal up thousands of times a day, so a full scan at each lookup makes a
 * walk of many seasons slower every year. A book looked up in more than a few times keeps an index here.
 *
 * It is a saving and nothing more: `dealsOf` and `dealsOfTeam` give exactly the places a full scan gives.
 * That holds because a book changes in three ways only: a deal added at its end (`push`), a deal replaced
 * in place by a later form of the same deal, so the same man's with the same team (`book[i] = …`), or the
 * whole book written afresh, which must go through `rewriteBook`.
 */
import type { PlayerContract, PlayerId, TeamId } from "@ff/contracts";

interface BookIndex {
  /** How many of the book's deals the maps hold: the first `size`. */
  size: number;
  readonly byPlayer: Map<string, number[]>;
  readonly byTeam: Map<string, number[]>;
}

/** A book looked up in this many times is indexed: for fewer, the scans cost less than the index. */
const SCANS_FIRST = 4;
const INDEXES = new WeakMap<readonly PlayerContract[], BookIndex | number>();
const NONE: readonly number[] = [];

const add = (map: Map<string, number[]>, key: string, i: number): void => {
  const at = map.get(key);
  if (at === undefined) map.set(key, [i]); else at.push(i);
};

/** The book's index, brought up to its last deal, or undefined while it has been looked up in only a few times. */
function indexOf(book: readonly PlayerContract[]): BookIndex | undefined {
  let index = INDEXES.get(book);
  if (index === undefined || typeof index === "number") {
    const scans = (index ?? 0) + 1;
    if (scans <= SCANS_FIRST) { INDEXES.set(book, scans); return undefined; }
    index = undefined;
  }
  // A book shorter than its index was written afresh without `rewriteBook`: index what it holds now.
  if (index === undefined || index.size > book.length) INDEXES.set(book, index = { size: 0, byPlayer: new Map(), byTeam: new Map() });
  for (; index.size < book.length; index.size++) {
    const c = book[index.size]!;
    add(index.byPlayer, String(c.player), index.size);
    add(index.byTeam, String(c.team), index.size);
  }
  return index;
}

function scan(book: readonly PlayerContract[], is: (c: PlayerContract) => boolean): readonly number[] {
  const at: number[] = [];
  for (let i = 0; i < book.length; i++) if (is(book[i]!)) at.push(i);
  return at;
}

/** The places in the book of a man's deals, every one ever signed, first to last. */
export function dealsOf(book: readonly PlayerContract[], player: PlayerId | string): readonly number[] {
  const id = String(player);
  const index = indexOf(book);
  return index === undefined ? scan(book, (c) => String(c.player) === id) : index.byPlayer.get(id) ?? NONE;
}

/** The places in the book of a team's deals, every one ever signed, first to last. */
export function dealsOfTeam(book: readonly PlayerContract[], team: TeamId | string): readonly number[] {
  const id = String(team);
  const index = indexOf(book);
  return index === undefined ? scan(book, (c) => String(c.team) === id) : index.byTeam.get(id) ?? NONE;
}

/** Empty a book and fill it with these deals, in place (the array others hold stays the one they hold). */
export function rewriteBook(book: PlayerContract[], deals: readonly PlayerContract[]): void {
  const now = [...deals];
  INDEXES.delete(book);
  book.length = 0;
  for (const c of now) book.push(c);
}
