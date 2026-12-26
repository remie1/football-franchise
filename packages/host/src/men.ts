/**
 * ADR-108: a man as he looks from the stands. The league keeps his height and weight; it does not keep a shirt number
 * yet, and draws no one's `Appearance`, so the host hands both out: by the man and his squad alone, so the same squad
 * always wears the same numbers.
 */
import { createRng, type GameMan, type PlayerId, type PlayerState, type Position, type TeamId } from "@ff/contracts";

const span = (from: number, to: number): number[] => Array.from({ length: to - from + 1 }, (_, i) => from + i);

const BACK = [...span(20, 49), ...span(0, 19)];
const LINE = span(50, 79);
const RUSH = [...span(90, 99), ...LINE];
const BACKER = [...span(0, 59), ...span(90, 99)];

/** The numbers a position usually wears, tried first, and all the NFL's rule allows it (5-1-2). */
const NUMBERS: Readonly<Record<Position, { usual: readonly number[]; allowed: readonly number[] }>> = {
  QB: { usual: span(1, 19), allowed: span(0, 19) },
  K: { usual: span(1, 19), allowed: [...BACK, ...span(90, 99)] },
  P: { usual: span(1, 19), allowed: [...BACK, ...span(90, 99)] },
  RB: { usual: span(20, 39), allowed: [...BACK, ...span(80, 89)] },
  FB: { usual: span(30, 49), allowed: [...BACK, ...span(80, 89)] },
  WR: { usual: [...span(10, 19), ...span(80, 89)], allowed: [...span(0, 49), ...span(80, 89)] },
  TE: { usual: span(80, 89), allowed: [...span(40, 49), ...BACK] },
  LT: { usual: span(70, 79), allowed: LINE },
  LG: { usual: span(60, 79), allowed: LINE },
  C: { usual: span(50, 69), allowed: LINE },
  RG: { usual: span(60, 79), allowed: LINE },
  RT: { usual: span(70, 79), allowed: LINE },
  DE: { usual: span(90, 99), allowed: RUSH },
  DT: { usual: span(90, 99), allowed: RUSH },
  NT: { usual: span(90, 99), allowed: RUSH },
  OLB: { usual: span(50, 59), allowed: BACKER },
  MLB: { usual: span(50, 59), allowed: BACKER },
  ILB: { usual: span(50, 59), allowed: BACKER },
  CB: { usual: span(20, 39), allowed: BACK },
  FS: { usual: span(20, 49), allowed: BACK },
  SS: { usual: span(20, 49), allowed: BACK },
  LS: { usual: span(40, 49), allowed: [...LINE, ...BACK] },
};

/** How many men of a hundred have each of `Appearance.skinTone`'s ten tones, over the league: a guess, the same at every position. */
const TONES = [3, 8, 10, 9, 8, 10, 14, 16, 14, 8];

function skinTone(id: PlayerId): number {
  let left = createRng(String(id), "skin tone").next() * TONES.reduce((a, b) => a + b, 0);
  const tone = TONES.findIndex((n) => (left -= n) < 0);
  return tone < 0 ? TONES.length : tone + 1;
}

/** A team's whole squad that day, each with a number of his own. */
export function menOf(team: TeamId, squad: Readonly<Record<string, PlayerState>>): GameMan[] {
  const taken = new Set<number>();
  const number = (id: PlayerId, position: Position): number => {
    const { usual, allowed } = NUMBERS[position];
    const free = [usual, allowed, span(0, 99)].map((ns) => ns.filter((n) => !taken.has(n))).find((ns) => ns.length > 0);
    if (free === undefined) throw new Error(`${String(team)} has more than a hundred men`);
    const n = createRng(String(id), "number").pick(free);
    taken.add(n);
    return n;
  };
  return Object.values(squad).map(({ bio }) => bio).sort((a, b) => (a.id < b.id ? -1 : 1)).map((bio) => ({
    player: bio.id, team, name: bio.displayName, position: bio.position, number: number(bio.id, bio.position),
    heightIn: bio.heightIn, weightLb: bio.weightLb, skinTone: bio.appearance?.skinTone ?? skinTone(bio.id),
  }));
}
